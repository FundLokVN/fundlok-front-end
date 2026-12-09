import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";

import AdminSystemClient from "./client";

// Who sees the Lok Bot model picker. proxy.ts already sends anyone but a
// SYSTEM_ADMIN away from /admin/system; this is the page's own fallback guard.

const mocks = vi.hoisted(() => ({
  role: "SYSTEM_ADMIN" as string,
  replace: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: mocks.replace }),
}));

vi.mock("@/hooks/use-authentication", () => ({
  useRequireAuth: () => ({
    user: { id: "user-1", role: mocks.role },
    isLoading: false,
  }),
}));

vi.mock("@/hooks/use-admin", () => ({
  useMaintenance: () => ({ data: undefined, isLoading: true }),
  useSetMaintenance: () => ({
    mutate: vi.fn(),
    isPending: false,
    isSuccess: false,
    isError: false,
  }),
}));

vi.mock("@/lib/i18n", async () => {
  const { testTranslator } = await import("@/lib/i18n/test-translator");
  return {
    useTranslations: () => ({ t: testTranslator("en"), locale: "en" }),
  };
});

vi.mock("./_components/LokBotModelCard", () => ({
  LokBotModelCard: () => <section>Lok Bot model picker</section>,
}));
vi.mock("./_components/ClaudeUsageCard", () => ({
  ClaudeUsageCard: () => null,
}));
vi.mock("./_components/ReminderSenderCard", () => ({
  ReminderSenderCard: () => null,
}));
vi.mock("./_components/VerificationModeCard", () => ({
  VerificationModeCard: () => null,
}));

describe("System settings: the Lok Bot model picker", () => {
  beforeEach(() => {
    mocks.replace.mockReset();
  });

  it("is shown to a system admin", () => {
    mocks.role = "SYSTEM_ADMIN";
    render(<AdminSystemClient />);
    expect(screen.getByText("Lok Bot model picker")).toBeInTheDocument();
    expect(mocks.replace).not.toHaveBeenCalled();
  });

  it.each(["ADMIN", "SME", "INVESTOR"])(
    "is not shown to %s, who is sent back to /admin",
    (role) => {
      mocks.role = role;
      render(<AdminSystemClient />);
      expect(
        screen.queryByText("Lok Bot model picker"),
      ).not.toBeInTheDocument();
      expect(mocks.replace).toHaveBeenCalledWith("/admin");
    },
  );
});
