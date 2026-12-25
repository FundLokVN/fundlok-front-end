import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import enDictionary from "@/lib/i18n/en.json";
import type { AdminStats, AdminUserRow } from "@/services/admin.service";
import { AdminDirectory } from "./AdminDirectory";

const state = vi.hoisted(() => ({
  params: [] as Array<Record<string, unknown>>,
  stats: null as unknown,
  users: [] as unknown[],
  total: null as number | null,
}));

const t = (key: string) => {
  const value = key
    .split(".")
    .reduce<unknown>(
      (acc, part) =>
        acc && typeof acc === "object"
          ? (acc as Record<string, unknown>)[part]
          : undefined,
      enDictionary,
    );
  return typeof value === "string" ? value : key;
};

vi.mock("@/lib/i18n", () => ({
  useTranslations: () => ({ locale: "en", setLocale: vi.fn(), t }),
}));

// The filters live in the page's URL.
vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(window.location.search),
}));

vi.mock("@/hooks/use-admin", () => ({
  useAdminOverview: (params: Record<string, unknown>) => {
    state.params.push(params);
    return {
      data: {
        mode: "users",
        stats: state.stats,
        table: {
          items: state.users,
          total: state.total ?? state.users.length,
          page: 1,
          page_size: 14,
          total_pages: 1,
        },
      },
      isLoading: false,
      isFetching: false,
      isError: false,
      refetch: vi.fn(),
    };
  },
}));

// Stand-ins that show what they were opened with.
vi.mock("./UserPreviewSheet", () => ({
  UserPreviewSheet: ({ user }: { user: AdminUserRow | null }) =>
    user ? (
      <div data-testid="user-panel">
        {`${user.full_name}|${user.call_count}`}
      </div>
    ) : null,
}));
vi.mock("./ProjectPreviewSheet", () => ({ ProjectPreviewSheet: () => null }));
vi.mock("./bd-calls/LogCallDialog", () => ({
  LogCallDialog: ({
    target,
  }: {
    target: { name: string; phone: string | null; lastOutcome: string | null };
  }) =>
    target ? (
      <div data-testid="log-call-dialog">
        {[target.name, target.phone, target.lastOutcome].join("|")}
      </div>
    ) : null,
}));

// Radix Select uses pointer-capture and scrolling APIs jsdom does not ship.
beforeAll(() => {
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
  Element.prototype.scrollIntoView ??= vi.fn();
  Element.prototype.hasPointerCapture ??= vi.fn(() => false);
  Element.prototype.releasePointerCapture ??= vi.fn();
});

const base = {
  status: "ACTIVE",
  email_verified: true,
  created_at: "2026-11-01T03:00:00Z",
  consent_status: "ACCEPTED" as const,
  phone_verified_at: null,
};

const USERS: AdminUserRow[] = [
  {
    ...base,
    id: "1",
    email: "linh@example.vn",
    full_name: "Nguyen Thuy Linh",
    role: "SME",
    phone: "+84912345678",
    last_call_outcome: "CALL_BACK",
    last_called_at: "2026-12-20T03:00:00Z",
    call_count: 2,
  },
  {
    ...base,
    id: "2",
    email: "an@example.com",
    full_name: "Tran Van An",
    role: "INVESTOR",
    phone: null,
    last_call_outcome: null,
    last_called_at: null,
    call_count: 0,
  },
  {
    ...base,
    id: "3",
    email: "ops@fundlok.com",
    full_name: "Ops Admin",
    role: "ADMIN",
    phone: null,
    consent_status: "NOT_APPLICABLE",
    last_call_outcome: null,
    last_called_at: null,
    call_count: 0,
  },
];

const STATS: AdminStats = {
  total_users: 3,
  total_projects: 0,
  users_by_role: { SME: 1, INVESTOR: 1, ADMIN: 1 },
  users_by_status: { ACTIVE: 3 },
  projects_by_status: {},
  users_by_call_outcome: { CALL_BACK: 1, NOT_CALLED: 1 },
};

function rowOf(name: string): HTMLElement {
  return screen.getByText(name).closest("tr") as HTMLElement;
}

function lastParams() {
  return state.params[state.params.length - 1];
}

describe("AdminDirectory users table: BD calls", () => {
  beforeEach(() => {
    window.history.replaceState(null, "", "/admin/users");
    state.params = [];
    state.stats = STATS;
    state.users = USERS;
    state.total = null;
  });

  it("shows each member's latest call, how many and when, and a dash for staff", () => {
    render(<AdminDirectory mode="users" />);

    expect(
      screen.getByRole("columnheader", { name: /BD call/ }),
    ).toBeInTheDocument();

    const linh = within(rowOf("Nguyen Thuy Linh"));
    expect(linh.getByText("Call back later")).toBeInTheDocument();
    expect(linh.getByText("2× · 12/20/2026")).toBeInTheDocument();
    expect(
      linh.getByRole("button", { name: "Log a call with Nguyen Thuy Linh" }),
    ).toBeInTheDocument();

    const an = within(rowOf("Tran Van An"));
    expect(an.getByText("Not called")).toBeInTheDocument();

    // Staff are never called: no badge and no button.
    const ops = within(rowOf("Ops Admin"));
    expect(ops.queryByText("Not called")).toBeNull();
    expect(ops.queryByRole("button", { name: /Log a call/ })).toBeNull();
  });

  it("hides the call column and controls on a backend without the call log", () => {
    state.stats = { ...STATS, users_by_call_outcome: undefined };
    state.users = USERS.map((user) => ({
      ...user,
      last_call_outcome: undefined,
      last_called_at: undefined,
      call_count: undefined,
    }));

    render(<AdminDirectory mode="users" />);

    expect(screen.queryByRole("columnheader", { name: /BD call/ })).toBeNull();
    expect(
      screen.queryByRole("combobox", { name: "Filter by BD call" }),
    ).toBeNull();
    expect(lastParams()).toMatchObject({
      call_outcome: undefined,
      sort: undefined,
    });
  });

  it("filters on the server by call outcome, with each option's count", async () => {
    const user = userEvent.setup();
    render(<AdminDirectory mode="users" />);

    await user.click(
      screen.getByRole("combobox", { name: "Filter by BD call" }),
    );
    expect(
      await screen.findByRole("option", { name: "Not called (1)" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("option", { name: "Call back later (1)" }),
    ).toBeInTheDocument();
    // A bucket with no members is absent from the stats: it reads 0.
    expect(
      screen.getByRole("option", { name: "Interested / will join (0)" }),
    ).toBeInTheDocument();
  });

  it("asks the server for members not called yet, from page one", async () => {
    const user = userEvent.setup();
    render(<AdminDirectory mode="users" />);

    await user.click(
      screen.getByRole("combobox", { name: "Filter by BD call" }),
    );
    const options = await screen.findAllByRole("option");
    // "Any call status", then "Not called", then the outcomes in picker order.
    expect(options).toHaveLength(9);
    await user.click(options[1]);

    expect(lastParams()).toMatchObject({ call_outcome: "NOT_CALLED", page: 1 });
  });

  it("asks the server for the next-to-call order", async () => {
    const user = userEvent.setup();
    render(<AdminDirectory mode="users" />);

    await user.click(screen.getByRole("combobox", { name: "Sort" }));
    await user.click(
      await screen.findByRole("option", { name: "Next to call" }),
    );

    expect(lastParams()).toMatchObject({ sort: "next_to_call", page: 1 });
  });

  it("opens the log dialog from the row's button without opening the user panel", async () => {
    const user = userEvent.setup();
    render(<AdminDirectory mode="users" />);

    await user.click(
      within(rowOf("Nguyen Thuy Linh")).getByRole("button", {
        name: "Log a call with Nguyen Thuy Linh",
      }),
    );

    expect(screen.getByTestId("log-call-dialog")).toHaveTextContent(
      "Nguyen Thuy Linh|+84912345678|CALL_BACK",
    );
    expect(screen.queryByTestId("user-panel")).toBeNull();

    // The row itself still opens the panel.
    await user.click(screen.getByText("Tran Van An"));
    expect(screen.getByTestId("user-panel")).toHaveTextContent("Tran Van An");
  });

  it("keeps the call button its own control: the row is not a button, the name is", async () => {
    const user = userEvent.setup();
    render(<AdminDirectory mode="users" />);

    // A button inside role="button" is flattened by screen readers.
    const linhRow = rowOf("Nguyen Thuy Linh");
    expect(linhRow).not.toHaveAttribute("role");
    expect(linhRow).not.toHaveAttribute("tabindex");

    // Enter on the call button logs a call and leaves the panel shut.
    within(linhRow)
      .getByRole("button", { name: "Log a call with Nguyen Thuy Linh" })
      .focus();
    await user.keyboard("{Enter}");
    expect(screen.getByTestId("log-call-dialog")).toBeInTheDocument();
    expect(screen.queryByTestId("user-panel")).toBeNull();

    // The name is the keyboard way into the panel.
    within(rowOf("Tran Van An"))
      .getByRole("button", { name: "Open Tran Van An" })
      .focus();
    await user.keyboard("{Enter}");
    expect(screen.getByTestId("user-panel")).toHaveTextContent("Tran Van An");
  });

  it("keeps the open panel on the live row, and on its last copy once the row leaves the page", async () => {
    const user = userEvent.setup();
    const { rerender } = render(<AdminDirectory mode="users" />);

    await user.click(screen.getByText("Nguyen Thuy Linh"));
    expect(screen.getByTestId("user-panel")).toHaveTextContent(
      "Nguyen Thuy Linh|2",
    );

    // A call is logged: the list refetches with the new count.
    state.users = USERS.map((row) =>
      row.id === "1" ? { ...row, call_count: 3 } : row,
    );
    rerender(<AdminDirectory mode="users" />);
    expect(screen.getByTestId("user-panel")).toHaveTextContent(
      "Nguyen Thuy Linh|3",
    );

    // The row drops out of the filtered list; the panel stays open.
    state.users = USERS.filter((row) => row.id !== "1");
    rerender(<AdminDirectory mode="users" />);
    expect(screen.getByTestId("user-panel")).toHaveTextContent(
      "Nguyen Thuy Linh|3",
    );
  });

  it("steps back to the last page when logging calls empties the current one", async () => {
    const user = userEvent.setup();
    state.total = 20;
    const { rerender } = render(<AdminDirectory mode="users" />);

    await user.click(screen.getByRole("button", { name: /Next/ }));
    expect(lastParams()).toMatchObject({ page: 2 });

    // The last row on page 2 was called and left the "Not called" filter.
    state.users = [];
    state.total = 14;
    rerender(<AdminDirectory mode="users" />);

    expect(lastParams()).toMatchObject({ page: 1 });
  });
});
