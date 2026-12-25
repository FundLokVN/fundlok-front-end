import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import enDictionary from "@/lib/i18n/en.json";
import {
  NAME_CHECK_FILTERS,
  type AdminStats,
  type AdminUserRow,
} from "@/services/admin.service";
import { AdminDirectory } from "./AdminDirectory";

const state = vi.hoisted(() => ({
  params: [] as Array<Record<string, unknown>>,
  stats: null as unknown,
  users: [] as unknown[],
  total: 0,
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
          total: state.total,
          page: 1,
          page_size: 14,
        },
      },
      isLoading: false,
      isFetching: false,
      isError: false,
      refetch: vi.fn(),
    };
  },
}));

vi.mock("./UserPreviewSheet", () => ({ UserPreviewSheet: () => null }));
vi.mock("./ProjectPreviewSheet", () => ({ ProjectPreviewSheet: () => null }));
vi.mock("./bd-calls/LogCallDialog", () => ({ LogCallDialog: () => null }));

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
  created_at: "2026-11-01T03:00:00Z",
  call_count: 0,
};

const USERS: AdminUserRow[] = [
  {
    ...base,
    id: "1",
    email: "phuc@example.vn",
    full_name: "Nguyễn Văn Phúc",
    role: "INVESTOR",
    name_check_reasons: [],
  },
  {
    ...base,
    id: "2",
    email: "two@example.vn",
    full_name: "test 0900000000",
    role: "SME",
    name_check_reasons: ["TEST_WORD", "NUMBER_OR_CONTACT", "NEW_REASON"],
  },
];

const STATS: AdminStats = {
  total_users: 2,
  total_projects: 0,
  users_by_role: { SME: 1, INVESTOR: 1 },
  users_by_status: { ACTIVE: 2 },
  projects_by_status: {},
  users_by_call_outcome: { NOT_CALLED: 2 },
  name_check_filters: [...NAME_CHECK_FILTERS],
};

const lastParams = () => state.params[state.params.length - 1];
const nameFilter = () =>
  screen.queryByRole("combobox", { name: "Filter by name" });

/** What Next does for a link clicked while the page is open. */
function follow(rerender: (ui: React.ReactElement) => void, href: string) {
  window.history.pushState(null, "", href);
  rerender(<AdminDirectory mode="users" />);
}

beforeEach(() => {
  window.history.replaceState(null, "", "/admin/users");
  state.params = [];
  state.stats = STATS;
  state.users = USERS;
  state.total = USERS.length;
});

describe("AdminDirectory users table: names to check", () => {
  it("shows the reasons under a flagged name only, in words", () => {
    render(<AdminDirectory mode="users" />);

    const flagged = screen.getByText("test 0900000000").closest("tr")!;
    expect(within(flagged).getByText("Test word")).toBeInTheDocument();
    expect(
      within(flagged).getByText("Number, link or email"),
    ).toBeInTheDocument();
    // One this build does not know yet is still readable.
    expect(within(flagged).getByText("New reason")).toBeInTheDocument();
    // The row's label replaces its content for screen readers.
    expect(
      within(flagged).getByRole("button", {
        name: "Open test 0900000000. Names to check: Test word, Number, link or email, New reason",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Open Nguyễn Văn Phúc" }),
    ).toBeInTheDocument();
  });

  it("asks the server for the chosen reason, from page one, and keeps it in the URL", async () => {
    const user = userEvent.setup();
    state.total = 40;
    render(<AdminDirectory mode="users" />);
    await user.click(screen.getByRole("button", { name: /Next/ }));
    expect(lastParams()).toMatchObject({ page: 2 });

    await user.click(nameFilter()!);
    const options = await screen.findAllByRole("option");
    expect(options.map((option) => option.textContent)).toEqual([
      "Any name",
      "Names to check",
      "Empty or one letter",
      "Test word",
      "Random or repeated typing",
      "Offensive word",
      "Number, link or email",
      "Posing as FundLok or a bank",
      "Differs from approved ID",
    ]);
    await user.click(options[3]);

    expect(lastParams()).toMatchObject({ name_check: "TEST_WORD", page: 1 });
    expect(window.location.search).toBe("?name_check=TEST_WORD");

    // Back to every name: the URL is plain again.
    await user.click(nameFilter()!);
    await user.click(await screen.findByRole("option", { name: "Any name" }));
    expect(lastParams()).toMatchObject({ name_check: undefined });
    expect(window.location.search).toBe("");
  });

  it("is hidden on a backend without the check", () => {
    state.stats = { ...STATS, name_check_filters: undefined };
    state.users = USERS.map((user) => ({
      ...user,
      name_check_reasons: undefined,
    }));
    render(<AdminDirectory mode="users" />);

    expect(nameFilter()).toBeNull();
    expect(screen.queryByText("Test word")).toBeNull();
    expect(lastParams()).toMatchObject({ name_check: undefined });
  });

  it("does not offer a reason the backend does not list", async () => {
    const user = userEvent.setup();
    state.stats = { ...STATS, name_check_filters: ["ANY", "TEST_WORD"] };
    render(<AdminDirectory mode="users" />);

    await user.click(nameFilter()!);
    expect(await screen.findAllByRole("option")).toHaveLength(3);
  });
});

describe("AdminDirectory users table: filters from the URL", () => {
  it("opens already filtered from a link", () => {
    window.history.replaceState(
      null,
      "",
      "/admin/users?role=INVESTOR&status=SUSPENDED&call_outcome=NOT_CALLED&name_check=ANY&sort=next_to_call",
    );
    render(<AdminDirectory mode="users" />);

    // The very first request is the filtered one.
    expect(state.params[0]).toMatchObject({
      role: "INVESTOR",
      status: "SUSPENDED",
      call_outcome: "NOT_CALLED",
      name_check: "ANY",
      sort: "next_to_call",
      page: 1,
    });
    expect(nameFilter()).toHaveTextContent("Names to check");
    // No account is suspended, so the counts do not list it; the filter still
    // says what the list is filtered by.
    expect(screen.getByRole("combobox", { name: "Status" })).toHaveTextContent(
      "Suspended",
    );
  });

  it("ignores values it does not know and never reads a search term", () => {
    window.history.replaceState(
      null,
      "",
      "/admin/users?name_check=FAKE&role=owner&search=Nguyen",
    );
    render(<AdminDirectory mode="users" />);

    expect(lastParams()).toMatchObject({
      name_check: undefined,
      role: undefined,
      search: undefined,
    });
    expect(screen.getByRole("textbox", { name: "Search users…" })).toHaveValue(
      "",
    );
  });

  it("follows a link clicked while the page is open, and drops what was typed", async () => {
    const user = userEvent.setup();
    state.total = 40;
    const { rerender } = render(<AdminDirectory mode="users" />);
    const search = () => screen.getByRole("textbox", { name: "Search users…" });
    fireEvent.change(search(), { target: { value: "phuc" } });
    await user.click(screen.getByRole("button", { name: /Next/ }));

    follow(rerender, "/admin/users?name_check=OFFENSIVE");
    expect(lastParams()).toMatchObject({
      name_check: "OFFENSIVE",
      search: undefined,
      page: 1,
    });
    expect(search()).toHaveValue("");

    // The sidebar's plain link shows everyone again.
    follow(rerender, "/admin/users");
    expect(lastParams()).toMatchObject({ name_check: undefined });
  });

  it("keeps the search when the admin picks a filter themselves", async () => {
    const user = userEvent.setup();
    render(<AdminDirectory mode="users" />);
    const search = () => screen.getByRole("textbox", { name: "Search users…" });
    fireEvent.change(search(), { target: { value: "phuc" } });

    await user.click(nameFilter()!);
    await user.click(
      await screen.findByRole("option", { name: "Names to check" }),
    );

    expect(search()).toHaveValue("phuc");
    // The name typed in the box stays out of the URL.
    expect(window.location.search).toBe("?name_check=ANY");
  });

  it("follows the same link again after the filter was changed by hand", async () => {
    const user = userEvent.setup();
    const { rerender } = render(<AdminDirectory mode="users" />);
    follow(rerender, "/admin/users?name_check=ANY");
    await user.click(nameFilter()!);
    await user.click(await screen.findByRole("option", { name: "Test word" }));
    expect(lastParams()).toMatchObject({ name_check: "TEST_WORD" });

    follow(rerender, "/admin/users?name_check=ANY");
    expect(lastParams()).toMatchObject({ name_check: "ANY" });
  });
});

describe("AdminDirectory projects table", () => {
  it("does not read the users page's filters", () => {
    window.history.replaceState(
      null,
      "",
      "/admin/projects?status=SUSPENDED&name_check=ANY",
    );
    state.users = [];
    render(<AdminDirectory mode="projects" />);

    expect(lastParams()).toMatchObject({
      mode: "projects",
      status: undefined,
      name_check: undefined,
    });
    expect(nameFilter()).toBeNull();
  });
});
