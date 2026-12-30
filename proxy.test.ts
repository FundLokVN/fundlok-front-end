// @vitest-environment node
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { proxy } from "./proxy";
import { middlewareService } from "@/services/middleware.service";
import { BRAND_ACCENT_HEADER } from "@/lib/appearance";
import { NONCE_HEADER } from "@/lib/csp";
import { LOCALE_HEADER } from "@/lib/locale-routing";
import {
  SESSION_USER_HEADER,
  decodeSessionUser,
  encodeSessionUser,
} from "@/lib/session-user";

const VISITOR = "203.0.113.50";
const FORGED = "198.51.100.66";

/**
 * The request headers a rewrite forwards, as Next encodes them on the proxy's
 * response: the list of names that replace the originals, and one
 * x-middleware-request-<name> per value.
 */
function forwardedHeaders(response: Response) {
  const names = (response.headers.get("x-middleware-override-headers") ?? "")
    .split(",")
    .filter(Boolean);
  return {
    names,
    get: (name: string) =>
      response.headers.get(`x-middleware-request-${name.toLowerCase()}`),
  };
}

beforeEach(() => {
  vi.stubEnv("VERCEL", "1");
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("the /api rewrite", () => {
  it("sends the visitor's address to the backend", async () => {
    const response = await proxy(
      new NextRequest("https://www.fundlok.com/api/users/me", {
        headers: { "x-real-ip": VISITOR },
      }),
    );

    expect(response.headers.get("x-middleware-rewrite")).toContain("/users/me");
    expect(forwardedHeaders(response).get("X-Client-IP")).toBe(VISITOR);
  });

  it("replaces an X-Client-IP the browser sent", async () => {
    const response = await proxy(
      new NextRequest("https://www.fundlok.com/api/auth/login", {
        method: "POST",
        headers: { "x-real-ip": VISITOR, "X-Client-IP": FORGED },
      }),
    );

    expect(forwardedHeaders(response).get("X-Client-IP")).toBe(VISITOR);
  });

  it("drops an X-Client-IP the browser sent when the address is unknown", async () => {
    vi.stubEnv("VERCEL", "");
    const response = await proxy(
      new NextRequest("https://www.fundlok.com/api/auth/login", {
        method: "POST",
        headers: { "x-real-ip": VISITOR, "X-Client-IP": FORGED },
      }),
    );

    const forwarded = forwardedHeaders(response);
    // The override list is the complete set the backend receives, so a name
    // missing from it is a header removed from the request.
    expect(forwarded.names.length).toBeGreaterThan(0);
    expect(forwarded.names).not.toContain("x-client-ip");
    expect(forwarded.get("X-Client-IP")).toBeNull();
  });
});

// The /users/me body the proxy routed on is handed to the page render, so the
// page does not fetch it again (lib/session-user.ts).
describe("the session user hand-off", () => {
  const USER = {
    id: "u-1",
    email: "an@example.com",
    full_name: "Nguyễn Văn An",
    role: "INVESTOR",
    email_verified: true,
  };

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("forwards the user the backend returned", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn<typeof fetch>().mockResolvedValue(Response.json(USER)),
    );
    const response = await proxy(
      new NextRequest("https://www.fundlok.com/dashboard", {
        headers: { cookie: "access_token=opaque-token" },
      }),
    );
    expect(response.headers.get("location")).toBeNull();
    expect(
      decodeSessionUser(forwardedHeaders(response).get(SESSION_USER_HEADER)),
    ).toEqual(USER);
  });

  it("serves the form with a refreshed cookie when the user lookup fails", async () => {
    vi.spyOn(middlewareService, "getCurrentUser").mockResolvedValue(null);
    vi.spyOn(middlewareService, "refreshSession").mockResolvedValue([
      "access_token=rotated; Path=/; HttpOnly",
    ]);
    vi.spyOn(middlewareService, "getMaintenance").mockResolvedValue(null);

    const response = await proxy(
      new NextRequest("https://www.fundlok.com/login", {
        headers: { cookie: "access_token=old; refresh_token=present" },
      }),
    );

    expect(response.headers.get("location")).toBeNull();
    expect(response.headers.getSetCookie()).toContain(
      "access_token=rotated; Path=/; HttpOnly",
    );
  });

  it("never passes on a copy the browser sent", async () => {
    const forged = encodeSessionUser({ ...USER, role: "SYSTEM_ADMIN" });
    const response = await proxy(
      // A page rendered per request: the prerendered marketing pages read no
      // request header at all, so there is nothing there to forge.
      new NextRequest("https://www.fundlok.com/forgot-password", {
        headers: { [SESSION_USER_HEADER]: forged ?? "" },
      }),
    );
    const forwarded = forwardedHeaders(response);
    expect(forwarded.names).not.toContain(SESSION_USER_HEADER);
    expect(forwarded.get(SESSION_USER_HEADER)).toBeNull();
  });
});

describe("the session user header", () => {
  it("round-trips non-ASCII names", () => {
    const user = {
      id: "u-2",
      email: "b@example.com",
      full_name: "Trần Thị Bích",
    };
    expect(decodeSessionUser(encodeSessionUser(user))).toEqual(user);
  });

  it("skips a user too large for a request header", () => {
    expect(
      encodeSessionUser({ id: "u-3", email_signature: "x".repeat(20_000) }),
    ).toBeNull();
  });

  it("reads garbage as no user", () => {
    expect(decodeSessionUser("not base64 json")).toBeNull();
  });
});

describe("the KYC handoff bypass", () => {
  const signedOut = (path: string) =>
    proxy(new NextRequest(`https://www.fundlok.com${path}?token=t`));

  it("lets the handoff page through without a session", async () => {
    for (const path of ["/kyc/mobile", "/kyc/mobile/"]) {
      const response = await signedOut(path);
      expect(response.headers.get("location")).toBeNull();
    }
  });

  it("does not extend to routes that merely share the prefix", async () => {
    for (const path of ["/kyc/mobile-review", "/kyc/mobileX"]) {
      const response = await signedOut(path);
      expect(response.headers.get("location")).toContain("/login");
    }
  });
});

// The marketing pages are prerendered once per language under app/[lang]/
// (lib/locale-routing.ts MARKETING_PATHS); the public URLs are rewritten to
// those builds and get the fixed CSP, since a built page cannot carry a nonce.
describe("the prerendered marketing pages", () => {
  const rewrittenTo = (response: Response) => {
    const target = response.headers.get("x-middleware-rewrite");
    return target === null ? null : new URL(target).pathname;
  };

  it("serves an unprefixed page from its Vietnamese build", async () => {
    const response = await proxy(
      new NextRequest("https://www.fundlok.com/rate?for=investor"),
    );
    expect(rewrittenTo(response)).toBe("/vi/rate");
    expect(response.headers.get("x-middleware-rewrite")).toContain(
      "for=investor",
    );
  });

  it("serves the home page from /vi", async () => {
    const response = await proxy(new NextRequest("https://www.fundlok.com/"));
    expect(rewrittenTo(response)).toBe("/vi");
  });

  it("serves an English page at its own URL, which is its build", async () => {
    const response = await proxy(
      new NextRequest("https://www.fundlok.com/en/faq"),
    );
    expect(response.headers.get("location")).toBeNull();
    expect(rewrittenTo(response)).toBeNull();
  });

  it("gives them the fixed policy, with no nonce", async () => {
    const response = await proxy(
      new NextRequest("https://www.fundlok.com/contact"),
    );
    const csp = response.headers.get("Content-Security-Policy") ?? "";
    expect(csp).toContain("'unsafe-inline'");
    expect(csp).not.toContain("'nonce-");
    expect(forwardedHeaders(response).get(NONCE_HEADER)).toBeNull();
  });

  it("sends the internal /vi URL to the public one", async () => {
    for (const [from, to] of [
      ["/vi/rate", "/rate"],
      ["/vi", "/"],
    ]) {
      const response = await proxy(
        new NextRequest(`https://www.fundlok.com${from}`),
      );
      expect(response.status).toBe(308);
      expect(new URL(response.headers.get("location")!).pathname).toBe(to);
    }
  });

  it("keeps /login per request, with its nonce and language", async () => {
    const response = await proxy(
      new NextRequest("https://www.fundlok.com/en/login"),
    );
    expect(rewrittenTo(response)).toBe("/login");
    expect(response.headers.get("Content-Security-Policy")).toContain(
      "'nonce-",
    );
    expect(forwardedHeaders(response).get(LOCALE_HEADER)).toBe("en");
  });

  it("keeps the app per request, with its nonce", async () => {
    const response = await proxy(
      new NextRequest("https://www.fundlok.com/forgot-password"),
    );
    expect(rewrittenTo(response)).toBeNull();
    expect(forwardedHeaders(response).get(NONCE_HEADER)).toBeTruthy();
  });
});

describe("the blog, at /blog and /en/blog", () => {
  const rewrittenTo = (response: Response) => {
    const target = response.headers.get("x-middleware-rewrite");
    return target === null ? null : new URL(target).pathname;
  };
  const redirectedTo = (response: Response) => {
    const location = response.headers.get("location");
    return location === null ? null : new URL(location).pathname;
  };

  it("serves /blog and its posts from the Vietnamese build", async () => {
    for (const [from, to] of [
      ["/blog", "/vi/blog"],
      ["/blog/lai-suat-vay-von-2026", "/vi/blog/lai-suat-vay-von-2026"],
    ]) {
      const response = await proxy(
        new NextRequest(`https://www.fundlok.com${from}`),
      );
      expect(response.headers.get("location")).toBeNull();
      expect(rewrittenTo(response)).toBe(to);
    }
  });

  it("gives them the fixed policy, with no nonce, like the other marketing pages", async () => {
    const response = await proxy(
      new NextRequest("https://www.fundlok.com/blog/lai-suat"),
    );
    const csp = response.headers.get("Content-Security-Policy") ?? "";
    expect(csp).toContain("'unsafe-inline'");
    expect(csp).not.toContain("'nonce-");
  });

  it("sends the internal /vi URL to the public one", async () => {
    for (const [from, to] of [
      ["/vi/blog", "/blog"],
      ["/vi/blog/lai-suat", "/blog/lai-suat"],
    ]) {
      const response = await proxy(
        new NextRequest(`https://www.fundlok.com${from}`),
      );
      expect(response.status).toBe(308);
      expect(redirectedTo(response)).toBe(to);
    }
  });

  it("serves /en/blog and its posts as English marketing pages", async () => {
    // /en/blog/x is both the public URL and the route: no redirect, no rewrite.
    for (const path of ["/en/blog", "/en/blog/lai-suat"]) {
      const response = await proxy(
        new NextRequest(`https://www.fundlok.com${path}`),
      );
      expect(response.headers.get("location")).toBeNull();
      expect(rewrittenTo(response)).toBeNull();
      expect(response.headers.get("Content-Security-Policy")).toContain(
        "'unsafe-inline'",
      );
    }
  });

  it("sends an English-cookie visitor on a Vietnamese post to its English URL", async () => {
    const response = await proxy(
      new NextRequest("https://www.fundlok.com/blog/lai-suat", {
        headers: { cookie: "NEXT_LOCALE=en" },
      }),
    );
    expect(response.status).toBe(307);
    expect(redirectedTo(response)).toBe("/en/blog/lai-suat");
  });

  it("still sends an English-cookie visitor on other pages to English", async () => {
    const response = await proxy(
      new NextRequest("https://www.fundlok.com/faq", {
        headers: { cookie: "NEXT_LOCALE=en" },
      }),
    );
    expect(response.status).toBe(307);
    expect(redirectedTo(response)).toBe("/en/faq");
  });
});

// The language switcher's links work without its JavaScript: clicked before the
// page hydrates, or opened in a new tab, the browser just follows the href and
// the cookie still names the old language. The redirect to the cookie's
// language used to send that visitor straight back to the page they left.
describe("a language switch the browser made without the switcher's script", () => {
  const visit = (path: string, cookie: string, referer?: string) =>
    proxy(
      new NextRequest(`https://www.fundlok.com${path}`, {
        headers: {
          host: "www.fundlok.com",
          cookie: `NEXT_LOCALE=${cookie}`,
          ...(referer ? { referer } : {}),
        },
      }),
    );

  it.each([
    ["/en", "vi", "https://www.fundlok.com/", "en"],
    ["/", "en", "https://www.fundlok.com/en", "vi"],
    ["/en/rate", "vi", "https://www.fundlok.com/rate?for=investor", "en"],
    ["/login", "en", "https://www.fundlok.com/en/login", "vi"],
  ])(
    "serves %s to a %s-cookie visitor coming from %s, and remembers %s",
    async (path, cookie, referer, chosen) => {
      const response = await visit(path, cookie, referer);
      expect(response.headers.get("location")).toBeNull();
      expect(response.headers.get("set-cookie")).toMatch(
        new RegExp(`^NEXT_LOCALE=${chosen};`),
      );
    },
  );

  it.each([
    ["no referer", undefined],
    ["another page", "https://www.fundlok.com/faq"],
    ["the same page in the same language", "https://www.fundlok.com/en"],
    ["another site", "https://example.com/"],
    ["an unreadable referer", "not a url"],
  ])("still follows the cookie with %s", async (_, referer) => {
    const response = await visit("/en", "vi", referer);
    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe("https://www.fundlok.com/");
    expect(response.headers.get("set-cookie")).toBeNull();
  });
});

describe("the brand-accent header", () => {
  it("marks the signed-out entry pages, in either language", async () => {
    for (const path of ["/login", "/en/login", "/forgot-password"]) {
      const response = await proxy(
        new NextRequest(`https://www.fundlok.com${path}`),
      );
      expect(forwardedHeaders(response).get(BRAND_ACCENT_HEADER), path).toBe(
        "1",
      );
    }
  });

  it("drops one the browser sent on any other page", async () => {
    const response = await proxy(
      new NextRequest("https://www.fundlok.com/no-such-page", {
        headers: { [BRAND_ACCENT_HEADER]: "1" },
      }),
    );
    const forwarded = forwardedHeaders(response);
    expect(forwarded.names).not.toContain(BRAND_ACCENT_HEADER);
    expect(forwarded.get(BRAND_ACCENT_HEADER)).toBeNull();
  });
});

describe("the consent gate", () => {
  // Contract 1: an SME or investor accepts the Terms & Services and data
  // consent at /consent before anything else on the platform.
  const signedIn = (path: string, user: Record<string, unknown>) => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn<typeof fetch>()
        .mockImplementation(() => Promise.resolve(Response.json(user))),
    );
    return proxy(
      new NextRequest(`https://www.fundlok.com${path}`, {
        headers: { cookie: "access_token=opaque-token" },
      }),
    );
  };
  const investor = {
    id: "u-1",
    email: "an@example.com",
    full_name: "An",
    role: "INVESTOR",
    email_verified: true,
  };

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("sends a user who has not accepted to /consent, remembering the page", async () => {
    const response = await signedIn("/dashboard/portfolio?tab=active", {
      ...investor,
      consent_required: true,
    });
    const location = new URL(response.headers.get("location") ?? "");
    expect(location.pathname).toBe("/consent");
    expect(location.searchParams.get("next")).toBe(
      "/dashboard/portfolio?tab=active",
    );
  });

  it("comes before choosing a role", async () => {
    const response = await signedIn("/select-role", {
      ...investor,
      role: null,
      consent_required: true,
    });
    expect(new URL(response.headers.get("location") ?? "").pathname).toBe(
      "/consent",
    );
  });

  it("lets the user stay on /consent while they still have to accept", async () => {
    const response = await signedIn("/consent", {
      ...investor,
      consent_required: true,
    });
    expect(response.headers.get("location")).toBeNull();
  });

  it("keeps a new account with no role on /consent, not bounced to /select-role", async () => {
    const response = await signedIn("/consent", {
      ...investor,
      role: null,
      consent_required: true,
    });
    expect(response.headers.get("location")).toBeNull();
  });

  it("sends a user who has accepted on to where they were going", async () => {
    const response = await signedIn("/consent?next=/dashboard/portfolio", {
      ...investor,
      consent_required: false,
    });
    expect(new URL(response.headers.get("location") ?? "").pathname).toBe(
      "/dashboard/portfolio",
    );
  });

  it("never asks an admin", async () => {
    const response = await signedIn("/admin", {
      ...investor,
      role: "ADMIN",
      consent_required: true,
    });
    expect(response.headers.get("location")).toBeNull();
  });

  it("lets everyone through when the backend predates consent", async () => {
    const response = await signedIn("/dashboard/portfolio", investor);
    expect(response.headers.get("location")).toBeNull();
  });
});

describe("the phone gate", () => {
  // A new account after its email link (or a Google sign-up): no role yet,
  // and the backend says it must prove a phone number first.
  const NEW_ACCOUNT = {
    id: "u-2",
    email: "new@example.com",
    full_name: "Trần Thị Bình",
    role: null,
    email_verified: true,
    phone_verification_required: true,
  };

  const signedInAs = async (user: object, path: string) => {
    vi.stubGlobal(
      "fetch",
      vi.fn<typeof fetch>().mockResolvedValue(Response.json(user)),
    );
    return proxy(
      new NextRequest(`https://www.fundlok.com${path}`, {
        headers: { cookie: "access_token=opaque-token" },
      }),
    );
  };

  const redirectedTo = (response: Response) => {
    const location = response.headers.get("location");
    return location ? new URL(location).pathname : null;
  };

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("sends a gated account to /verify-phone from anywhere", async () => {
    for (const path of ["/dashboard", "/select-role", "/login", "/"]) {
      expect(redirectedTo(await signedInAs(NEW_ACCOUNT, path)), path).toBe(
        "/verify-phone",
      );
    }
  });

  it("remembers where a gated account was headed", async () => {
    const existing = { ...NEW_ACCOUNT, role: "SME" };
    const link = "/dashboard/repayments/3f2b8c1e-5a7d-4e9b-9c21-7d4e8a6b1f02";
    const response = await signedInAs(existing, link);
    const location = new URL(response.headers.get("location") ?? "");
    expect(location.pathname).toBe("/verify-phone");
    expect(location.searchParams.get("next")).toBe(link);
    // The entry pages are not a destination worth returning to.
    for (const path of ["/login", "/"]) {
      const entry = await signedInAs(existing, path);
      expect(
        new URL(entry.headers.get("location") ?? "").searchParams.has("next"),
        path,
      ).toBe(false);
    }
  });

  it("lets a gated account stay on /verify-phone", async () => {
    expect(
      redirectedTo(await signedInAs(NEW_ACCOUNT, "/verify-phone")),
    ).toBeNull();
  });

  it("keeps the email gate first", async () => {
    const unverified = { ...NEW_ACCOUNT, email_verified: false };
    expect(redirectedTo(await signedInAs(unverified, "/verify-phone"))).toBe(
      "/verify-email",
    );
  });

  it("comes right after the email, before the consent", async () => {
    const both = { ...NEW_ACCOUNT, consent_required: true };
    for (const path of ["/consent", "/select-role", "/dashboard"]) {
      expect(redirectedTo(await signedInAs(both, path)), path).toBe(
        "/verify-phone",
      );
    }
    // And stays there: the consent gate does not pull them away.
    expect(redirectedTo(await signedInAs(both, "/verify-phone"))).toBeNull();
  });

  it("then hands a verified account to the consent", async () => {
    const verified = {
      ...NEW_ACCOUNT,
      phone_verification_required: false,
      consent_required: true,
    };
    // Off /verify-phone towards the role, which the consent gate stops.
    expect(redirectedTo(await signedInAs(verified, "/verify-phone"))).toBe(
      "/select-role",
    );
    const atRole = await signedInAs(verified, "/select-role");
    const location = new URL(atRole.headers.get("location") ?? "");
    expect(location.pathname).toBe("/consent");
    expect(location.searchParams.get("next")).toBe("/select-role");
    expect(redirectedTo(await signedInAs(verified, "/consent"))).toBeNull();
  });

  it("moves a verified account on to choosing a role", async () => {
    const verified = { ...NEW_ACCOUNT, phone_verification_required: false };
    expect(redirectedTo(await signedInAs(verified, "/verify-phone"))).toBe(
      "/select-role",
    );
    expect(redirectedTo(await signedInAs(verified, "/dashboard"))).toBe(
      "/select-role",
    );
  });

  it("gates an existing account that has a role but no verified phone", async () => {
    const existing = { ...NEW_ACCOUNT, role: "SME" };
    for (const path of ["/dashboard", "/dashboard/settings/profile", "/"]) {
      expect(redirectedTo(await signedInAs(existing, path)), path).toBe(
        "/verify-phone",
      );
    }
    expect(
      redirectedTo(await signedInAs(existing, "/verify-phone")),
    ).toBeNull();
  });

  it("sends an account with a role back to its dashboard once verified", async () => {
    const investor = {
      ...NEW_ACCOUNT,
      role: "INVESTOR",
      phone_verification_required: false,
    };
    expect(redirectedTo(await signedInAs(investor, "/dashboard"))).toBeNull();
    expect(redirectedTo(await signedInAs(investor, "/verify-phone"))).toBe(
      "/dashboard",
    );
  });

  it("gates nobody when the backend does not send the flag", async () => {
    const older: Partial<typeof NEW_ACCOUNT> = { ...NEW_ACCOUNT };
    delete older.phone_verification_required;
    expect(redirectedTo(await signedInAs(older, "/dashboard"))).toBe(
      "/select-role",
    );
  });

  it("sends a signed-out visitor to sign in", async () => {
    const response = await proxy(
      new NextRequest("https://www.fundlok.com/verify-phone"),
    );
    expect(redirectedTo(response)).toBe("/login");
  });
});

describe("maintenance entry routes", () => {
  afterEach(() => vi.restoreAllMocks());

  it("keeps sign-in open and redirects registration to maintenance", async () => {
    vi.spyOn(middlewareService, "getMaintenance").mockResolvedValue({
      enabled: true,
    });

    const login = await proxy(new NextRequest("https://www.fundlok.com/login"));
    expect(login.headers.get("location")).toBeNull();

    const signup = await proxy(
      new NextRequest("https://www.fundlok.com/login?mode=register"),
    );
    expect(signup.headers.get("location")).toBe(
      "https://www.fundlok.com/maintenance",
    );
  });
});
