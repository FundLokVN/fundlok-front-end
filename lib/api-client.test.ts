import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { AxiosError, type InternalAxiosRequestConfig } from "axios";
import ApiClient, { filenameFromDisposition } from "./api-client";

const MFA_DETAIL =
  "Admin accounts must sign in with a second factor. Set up an authenticator app or a passkey, then sign in again with it.";

// An adapter that answers like the backend refusing the call, so the request
// runs through the real response interceptor without any network.
function refuse(status: number, code?: string) {
  return async (config: InternalAxiosRequestConfig) => {
    throw new AxiosError(
      "Request failed",
      AxiosError.ERR_BAD_REQUEST,
      config,
      null,
      {
        data: { detail: MFA_DETAIL },
        status,
        statusText: "Forbidden",
        headers: code ? { "x-error-code": code } : {},
        config,
      },
    );
  };
}

// Whether a promise has settled shortly after the call.
async function outcome(promise: Promise<unknown>) {
  return Promise.race([
    promise.then(
      () => "resolved",
      () => "rejected",
    ),
    new Promise((resolve) => setTimeout(() => resolve("pending"), 20)),
  ]);
}

let replace: ReturnType<typeof vi.fn>;

function visit(pathname: string) {
  replace = vi.fn();
  vi.stubGlobal("location", { pathname, replace });
}

describe("ApiClient, admin second factor", () => {
  let client: ApiClient;

  beforeEach(() => {
    client = new ApiClient();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("sends an admin on a password-only session to set one up", async () => {
    visit("/admin/users");

    const call = client.get("/admin/users", {
      adapter: refuse(403, "MFA_REQUIRED"),
    });

    // Left pending, so the page being replaced shows no error state on the
    // way out.
    expect(await outcome(call)).toBe("pending");
    expect(replace).toHaveBeenCalledWith("/admin/security");
  });

  it("navigates once for a page's burst of refused queries", async () => {
    visit("/admin");

    const calls = ["/admin/overview", "/rate-inquiries", "/investor-leads"].map(
      (url) => client.get(url, { adapter: refuse(403, "MFA_REQUIRED") }),
    );
    await Promise.all(calls.map(outcome));

    expect(replace).toHaveBeenCalledTimes(1);
  });

  it("lets the security page see the refusal instead of reloading itself", async () => {
    visit("/admin/security");

    await expect(
      client.get("/auth/sessions", { adapter: refuse(403, "MFA_REQUIRED") }),
    ).rejects.toEqual({
      message: MFA_DETAIL,
      details: undefined,
      status: 403,
      code: "MFA_REQUIRED",
    });
    expect(replace).not.toHaveBeenCalled();
  });

  it("leaves other refusals alone", async () => {
    visit("/admin/users");

    await expect(
      client.get("/admin/users", { adapter: refuse(403) }),
    ).rejects.toMatchObject({ status: 403, code: undefined });
    expect(replace).not.toHaveBeenCalled();
  });
});

describe("filenameFromDisposition", () => {
  it("reads the name the API gives a file", () => {
    expect(
      filenameFromDisposition(
        'attachment; filename="FundLok-hop-dong-dich-vu-0319900123-sme-agreement-v0.3.pdf"',
      ),
    ).toBe("FundLok-hop-dong-dich-vu-0319900123-sme-agreement-v0.3.pdf");
    expect(filenameFromDisposition("inline; filename=a.pdf")).toBe("a.pdf");
  });

  it("prefers the UTF-8 name when both are given", () => {
    expect(
      filenameFromDisposition(
        "attachment; filename=\"hop-dong.pdf\"; filename*=UTF-8''h%E1%BB%A3p-%C4%91%E1%BB%93ng.pdf",
      ),
    ).toBe("hợp-đồng.pdf");
  });

  it("has no name when none is given", () => {
    expect(filenameFromDisposition("inline")).toBeNull();
  });
});

describe("ApiClient, Lok Bot conversation id", () => {
  it("carries X-Conversation-Id from a failed message onto the error", async () => {
    visit("/dashboard");
    const client = new ApiClient();
    const call = client.post(
      "/client/assistant/messages",
      {},
      {
        adapter: async (config: InternalAxiosRequestConfig) => {
          throw new AxiosError(
            "Request failed",
            AxiosError.ERR_BAD_RESPONSE,
            config,
            null,
            {
              data: { detail: "The answer could not be used. Try again." },
              status: 502,
              statusText: "Bad Gateway",
              headers: {
                "x-error-code": "CLIENT_ASSISTANT_FAILED",
                "x-conversation-id": "conversation-1",
              },
              config,
            },
          );
        },
      },
    );
    await expect(call).rejects.toMatchObject({
      status: 502,
      code: "CLIENT_ASSISTANT_FAILED",
      conversationId: "conversation-1",
    });
    vi.unstubAllGlobals();
  });
});
