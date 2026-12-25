import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import enDictionary from "@/lib/i18n/en.json";
import type { AdminBdCall } from "@/services/admin.service";
import { UserCallHistory } from "./UserCallHistory";

const state = vi.hoisted(() => ({
  calls: [] as unknown[],
  isLoading: false,
  isError: false,
}));

vi.mock("@/hooks/use-admin", () => ({
  useAdminUserCalls: () => ({
    data: state.calls,
    isLoading: state.isLoading,
    isError: state.isError,
  }),
  useLogUserCall: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));
vi.mock("@/hooks/use-toast", () => ({ useToast: () => ({ toast: vi.fn() }) }));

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

beforeAll(() => {
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
});

const CALLS: AdminBdCall[] = [
  {
    id: "c2",
    user_id: "user-1",
    outcome: "DO_NOT_CALL",
    note: "Asked us not to ring again",
    called_at: "2026-12-20T03:00:00Z",
    caller: { id: "a1", full_name: "Le Van Ops", email: "ops@fundlok.com" },
  },
  {
    id: "c1",
    user_id: "user-1",
    outcome: "NO_ANSWER",
    note: null,
    called_at: "2026-12-18T09:30:00Z",
    caller: null,
  },
];

const TARGET = {
  id: "user-1",
  name: "Nguyen Thuy Linh",
  phone: "+84912345678",
  lastOutcome: "NO_ANSWER",
};

describe("UserCallHistory", () => {
  beforeEach(() => {
    state.calls = CALLS;
    state.isLoading = false;
    state.isError = false;
  });

  it("lists every call newest first with who logged it and the note", () => {
    render(<UserCallHistory target={TARGET} callCount={2} />);

    const items = screen.getAllByRole("listitem");
    expect(items).toHaveLength(2);

    const newest = within(items[0]);
    expect(newest.getByText("Do not call")).toBeInTheDocument();
    expect(newest.getByText("12/20/2026 10:00")).toBeInTheDocument();
    expect(newest.getByText("Logged by Le Van Ops")).toBeInTheDocument();
    expect(newest.getByText("Asked us not to ring again")).toBeInTheDocument();

    const oldest = within(items[1]);
    expect(oldest.getByText("No answer")).toBeInTheDocument();
    expect(oldest.getByText("Logged by a deleted admin")).toBeInTheDocument();

    expect(screen.queryByText(/Showing/)).toBeNull();
  });

  it("says when no call has been logged yet", () => {
    state.calls = [];
    render(<UserCallHistory target={TARGET} callCount={0} />);
    expect(screen.getByText("No calls logged yet.")).toBeInTheDocument();
  });

  it("says when the history could not be loaded", () => {
    state.calls = [];
    state.isError = true;
    render(<UserCallHistory target={TARGET} />);
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Couldn't load the call history.",
    );
  });

  it("says how many calls are not shown when the list is capped", () => {
    render(<UserCallHistory target={TARGET} callCount={60} />);
    expect(screen.getByText("Showing 2 of 60 calls.")).toBeInTheDocument();
  });

  it("opens the log dialog, warning from the newest call even before the table refreshes", async () => {
    const user = userEvent.setup();
    render(<UserCallHistory target={TARGET} callCount={2} />);

    await user.click(screen.getByRole("button", { name: "Log call" }));

    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText("Log a BD call")).toBeInTheDocument();
    expect(within(dialog).getByRole("alert")).toHaveTextContent(
      "This user asked not to be called.",
    );
  });
});
