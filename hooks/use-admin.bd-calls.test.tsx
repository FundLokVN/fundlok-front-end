import { describe, expect, it, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { adminKeys, useLogUserCall } from "./use-admin";

const logUserCall = vi.hoisted(() => vi.fn());

vi.mock("@/services/admin.service", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@/services/admin.service")>();
  return {
    ...actual,
    adminService: { ...actual.adminService, logUserCall },
  };
});

describe("useLogUserCall", () => {
  it("refreshes the users list (stats included) and that member's history", async () => {
    logUserCall.mockResolvedValue({ id: "call-1" });
    const queryClient = new QueryClient();
    const invalidate = vi.spyOn(queryClient, "invalidateQueries");
    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    );
    const { result } = renderHook(() => useLogUserCall(), { wrapper });

    await act(async () => {
      await result.current.mutateAsync({
        userId: "user-1",
        body: { outcome: "INTERESTED", note: null },
      });
    });

    // Not from an Ask FundLok card, so no card id.
    expect(logUserCall).toHaveBeenCalledWith(
      "user-1",
      { outcome: "INTERESTED", note: null },
      undefined,
    );
    expect(invalidate).toHaveBeenCalledWith({
      queryKey: adminKeys.overviewAll(),
    });
    expect(invalidate).toHaveBeenCalledWith({
      queryKey: adminKeys.userCalls("user-1"),
    });
    // Another member's history is left alone.
    expect(invalidate).not.toHaveBeenCalledWith({
      queryKey: adminKeys.userCalls("user-2"),
    });
  });
});
