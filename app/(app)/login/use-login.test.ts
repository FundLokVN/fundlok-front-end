import { afterEach, describe, expect, it, vi } from "vitest";

import { createElement, type ReactNode } from "react";
import { act, renderHook } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  authenticationService,
  type User,
} from "@/services/authentication.service";
import { usersService } from "@/services/users.service";
import { authKeys, useLogout } from "@/hooks/use-authentication";
import { landingRouteFor, signInReturnPath, useLogin } from "./use-login";

const sme = { role: "SME" } as User;
const repayment = "/dashboard/repayments/3f2b8c1e-5a7d-4e9b-9c21-7d4e8a6b1f02";

describe("landingRouteFor", () => {
  it("returns a signed-in user to the page they were sent from", () => {
    expect(landingRouteFor(sme, repayment)).toBe(repayment);
  });

  it("falls back to the dashboard without a usable `from`", () => {
    expect(landingRouteFor(sme)).toBe("/dashboard");
    expect(landingRouteFor(sme, null)).toBe("/dashboard");
    expect(landingRouteFor(sme, "")).toBe("/dashboard");
  });

  it("never follows `from` off the site", () => {
    expect(landingRouteFor(sme, "https://evil.example/phish")).toBe(
      "/dashboard",
    );
    expect(landingRouteFor(sme, "//evil.example")).toBe("/dashboard");
    expect(landingRouteFor(sme, "/.//evil.example")).toBe("/dashboard");
  });

  it("keeps the gates ahead of `from`", () => {
    expect(landingRouteFor({ role: "ADMIN" } as User, repayment)).toBe(
      "/admin",
    );
    expect(landingRouteFor({} as User, repayment)).toBe("/select-role");
  });

  it("carries `from` through the phone gate as ?next=", () => {
    const unverified = {
      role: "SME",
      phone_verification_required: true,
    } as User;
    expect(landingRouteFor(unverified, repayment)).toBe(
      `/verify-phone?next=${encodeURIComponent(repayment)}`,
    );
    expect(landingRouteFor(unverified)).toBe("/verify-phone");
    expect(landingRouteFor(unverified, "//evil.example")).toBe("/verify-phone");
  });
});

describe("signInReturnPath", () => {
  afterEach(() => window.history.replaceState(null, "", "/"));

  it("reads the `from` the proxy put on /login", () => {
    window.history.replaceState(null, "", `/login?from=${repayment}`);
    expect(signInReturnPath()).toBe(repayment);
  });

  it("reads the `next` landingRouteFor put on /verify-phone", () => {
    window.history.replaceState(
      null,
      "",
      `/verify-phone?next=${encodeURIComponent(repayment)}`,
    );
    expect(signInReturnPath()).toBe(repayment);
  });

  it("is null on a plain /login", () => {
    window.history.replaceState(null, "", "/login");
    expect(signInReturnPath()).toBeNull();
  });
});

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("@react-oauth/google", () => ({ useGoogleLogin: () => vi.fn() }));

describe("session cache", () => {
  const privateKeys = [
    ["notifications"],
    ["transactions"],
    ["payment-accounts"],
  ];
  const account = { id: "next-account", role: "INVESTOR" } as User;

  function setup() {
    const client = new QueryClient();
    for (const key of privateKeys)
      client.setQueryData(key, ["previous account"]);
    return {
      client,
      wrapper: ({ children }: { children: ReactNode }) =>
        createElement(QueryClientProvider, { client, children }),
    };
  }

  afterEach(() => vi.restoreAllMocks());

  it("clears account data before the password request and seeds the new profile", async () => {
    const { client, wrapper } = setup();
    vi.spyOn(authenticationService, "login").mockImplementation(async () => {
      for (const key of privateKeys)
        expect(client.getQueryData(key)).toBeUndefined();
      return account;
    });
    vi.spyOn(usersService, "getCurrentUser").mockResolvedValue(account);
    const { result } = renderHook(useLogin, { wrapper });

    await act(async () => {
      await result.current.loginAsync({
        email: "user@example.com",
        password: "test",
      });
    });

    expect(client.getQueryData(authKeys.currentUser())).toEqual(account);
  });

  it("clears all cached account data even if logout fails", async () => {
    const { client, wrapper } = setup();
    client.setQueryData(authKeys.currentUser(), account);
    vi.spyOn(authenticationService, "logout").mockRejectedValue(
      new Error("Network unavailable"),
    );
    const { result } = renderHook(useLogout, { wrapper });

    await act(async () => {
      await expect(result.current.mutateAsync()).rejects.toThrow(
        "Network unavailable",
      );
    });

    expect(client.getQueryCache().getAll()).toHaveLength(0);
  });
});
