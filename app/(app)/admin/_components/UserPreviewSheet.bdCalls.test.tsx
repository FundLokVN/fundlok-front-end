import { beforeAll, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";

import type { AdminUserRow } from "@/services/admin.service";
import { UserPreviewSheet } from "./UserPreviewSheet";

const detail = vi.hoisted(() => ({ role: null as string | null }));

vi.mock("@/lib/i18n", () => ({
  useTranslations: () => ({
    locale: "en",
    setLocale: vi.fn(),
    t: (k: string) => k,
  }),
}));
vi.mock("@/hooks/use-toast", () => ({ useToast: () => ({ toast: vi.fn() }) }));
vi.mock("@/hooks/use-authentication", () => ({
  useCurrentUser: () => ({ data: { id: "admin-1", role: "ADMIN" } }),
}));
vi.mock("@/hooks/use-admin", () => ({
  useAdminUserDetail: () => ({
    data: detail.role
      ? { role: detail.role, projects: [], investments: [] }
      : undefined,
    isLoading: false,
  }),
  useSetUserStatus: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));
// The panel's other sections fetch their own data; this test is about calls.
vi.mock("./UserBankAccounts", () => ({ UserBankAccounts: () => null }));
vi.mock("./UserConsentSection", () => ({ UserConsentSection: () => null }));
vi.mock("./UserRoleSection", () => ({ UserRoleSection: () => null }));
vi.mock("./bd-calls/UserCallHistory", () => ({
  UserCallHistory: ({ callCount }: { callCount: number }) => (
    <div data-testid="call-history">{callCount}</div>
  ),
}));

beforeAll(() => {
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
});

const MEMBER: AdminUserRow = {
  id: "user-1",
  email: "linh@example.vn",
  full_name: "Nguyen Thuy Linh",
  role: "SME",
  status: "ACTIVE",
  email_verified: true,
  created_at: "2026-11-01T03:00:00Z",
  consent_status: "ACCEPTED",
  phone: "+84912345678",
  phone_verified_at: null,
  last_call_outcome: "CALL_BACK",
  last_called_at: "2026-12-20T03:00:00Z",
  call_count: 2,
};

function renderPanel(user: AdminUserRow) {
  render(<UserPreviewSheet user={user} onOpenChange={vi.fn()} />);
}

describe("UserPreviewSheet: BD call history", () => {
  it("shows a member's call history", () => {
    detail.role = null;
    renderPanel(MEMBER);
    expect(screen.getByTestId("call-history")).toHaveTextContent("2");
  });

  it("leaves it out for staff, by the role the detail reports", () => {
    detail.role = "ADMIN";
    renderPanel(MEMBER);
    expect(screen.queryByTestId("call-history")).toBeNull();
  });

  it("leaves it out on a backend without the call log", () => {
    detail.role = null;
    renderPanel({ ...MEMBER, call_count: undefined });
    expect(screen.queryByTestId("call-history")).toBeNull();
  });
});
