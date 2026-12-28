import { beforeEach, describe, it, vi, expect } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import en from "@/lib/i18n/en.json";
import { AdminNavigation } from "../_components/AdminNavigation";
import { Phone } from "./shared";
import AdminBdClient from "./client";

const mock = vi.hoisted(() => ({
  role: "ADMIN",
  tab: "calls",
  missing: false,
  leads: [] as Array<Record<string, unknown>>,
  mutate: vi.fn(),
  allocation: {} as Record<string, unknown>,
}));
vi.mock("next/navigation", () => ({
  usePathname: () => "/admin/bd",
  useSearchParams: () => new URLSearchParams({ tab: mock.tab }),
}));
vi.mock("@/lib/i18n", () => ({
  useTranslations: () => ({
    locale: "en",
    t: (key: string) =>
      key
        .split(".")
        .reduce<unknown>(
          (d, k) =>
            d && typeof d === "object"
              ? (d as Record<string, unknown>)[k]
              : undefined,
          en,
        ) ?? key,
  }),
}));
vi.mock("@/hooks/use-authentication", () => ({
  useCurrentUser: () => ({ data: { role: mock.role } }),
  useRequireAuth: () => ({ user: { role: mock.role } }),
}));
vi.mock("../_components/UserPreviewSheet", () => ({
  UserPreviewSheet: () => null,
}));
vi.mock("@/hooks/use-bd", () => ({
  useReport: (key: string) =>
    mock.missing
      ? { error: { status: 404 } }
      : key.endsWith("Stats")
        ? {
            data: {
              by_caller: [],
              by_outcome: [],
              by_week: [],
              by_owner: [],
              by_tier: [],
              conversion_rate: null,
              calls: 0,
              people_called: 0,
              people_reached: 0,
              people_interested: 0,
              converted: 0,
              members_total: 0,
              already_converted: 0,
              leads: 0,
              interested: 0,
              contacted: 0,
              signed_up: 0,
            },
          }
        : {
            data: {
              items: mock.leads,
              total: mock.leads.length,
              page: 1,
              total_pages: 1,
            },
          },
  useStaff: () => ({
    data: [
      { id: "a", full_name: "First", email: "a@example.invalid" },
      { id: "b", full_name: "Second", email: "b@example.invalid" },
    ],
  }),
  useAllocation: () => ({ mutate: mock.mutate, ...mock.allocation }),
  useWorkbook: () => ({ template: {} }),
  useLead: () => ({}),
  useWrite: () => ({ mutate: mock.mutate }),
}));
describe("BD", () => {
  beforeEach(() => {
    mock.tab = "calls";
    mock.role = "ADMIN";
    mock.missing = false;
    mock.leads = [];
    mock.mutate.mockReset();
    mock.allocation = {};
  });
  it("previews the selected team before confirming exactly that split", async () => {
    mock.tab = "outreach";
    const user = userEvent.setup();
    const { rerender } = render(<AdminBdClient />);
    const button = (name: string) => screen.getByRole("button", { name });
    await user.click(button("Assign leads"));
    expect(button("Preview split")).toBeDisabled();
    await user.click(button("Select all"));
    await user.click(button("Preview split"));
    expect(mock.mutate).toHaveBeenCalledWith({
      staff_ids: ["a", "b"],
      tier: null,
      limit: 100,
      plan_digest: undefined,
    });
    mock.allocation = {
      data: { total: 5, counts: { a: 3, b: 2 }, plan_digest: "preview" },
    };
    rerender(<AdminBdClient />);
    expect(
      within(screen.getByRole("dialog")).getByText("3"),
    ).toBeInTheDocument();
    await user.click(button("Confirm assignments"));
    expect(mock.mutate).toHaveBeenLastCalledWith({
      staff_ids: ["a", "b"],
      tier: null,
      limit: 100,
      plan_digest: "preview",
    });
  });
  it.each([
    ["calls", "User calls"],
    ["outreach", "Cold outreach"],
    ["", "User calls"],
  ])("selects the correct BD sidebar link for tab=%s", (tab, title) => {
    mock.tab = tab;
    render(
      <>
        <AdminNavigation />
        <AdminBdClient />
      </>,
    );
    const group = screen.getByRole("group", { name: "BD" });
    const links = within(group).getAllByRole("link");
    expect(links.map((l) => l.getAttribute("href"))).toEqual([
      "/admin/bd?tab=calls",
      "/admin/bd?tab=outreach",
    ]);
    expect(
      within(group).getByRole("link", { current: "page" }).textContent,
    ).toBe(title);
    expect(screen.getByRole("heading", { level: 1, name: title })).toBeTruthy();
    expect(
      within(screen.getByRole("main")).queryByRole("navigation"),
    ).toBeNull();
    expect(
      within(screen.getByRole("group", { name: "Operations" })).queryByText(
        "BD",
      ),
    ).toBeNull();
  });
  it("logs a phone call directly from a lead without opening the sheet", async () => {
    mock.tab = "outreach";
    mock.leads = [
      {
        id: "demo",
        brand: "Example store",
        status: "NEW",
        consent_route: "NONE",
        eligibility: "CHECK",
        call_count: 0,
      },
    ];
    const user = userEvent.setup();
    render(<AdminBdClient />);
    const row = screen.getByText("Example store").closest("tr")!;
    expect(within(row).getByText("Not called")).toBeTruthy();
    await user.click(
      within(row).getByRole("button", {
        name: "Log a call with Example store",
      }),
    );
    const dialog = within(screen.getByRole("dialog"));
    expect(dialog.getByRole("alert").textContent).toContain("No consent");
    const save = dialog.getByRole("button", {
      name: "Save call",
    }) as HTMLButtonElement;
    expect(save.disabled).toBe(true);
    await user.click(dialog.getByRole("radio", { name: "No answer" }));
    await user.type(dialog.getByRole("textbox"), " No pickup ");
    await user.click(save);
    expect(mock.mutate).toHaveBeenCalledWith(
      {
        kind: "activity",
        id: "demo",
        body: { channel: "CALL", outcome: "NO_ANSWER", note: "No pickup" },
      },
      expect.anything(),
    );
  });
  it("shows the call summary and hides quick logging for linked or opted out leads", () => {
    mock.tab = "outreach";
    mock.leads = ["SIGNED_UP", "DO_NOT_CONTACT"].map((status, i) => ({
      status,
      id: String(i),
      brand: "Demo " + i,
      consent_route: "NONE",
      eligibility: "CHECK",
      call_count: 2,
      last_call_outcome: "FOLLOW_UP",
      last_called_at: "2026-12-22T20:00:00Z",
    }));
    render(<AdminBdClient />);
    expect(screen.getAllByText("2× · 12/23/2026")).toHaveLength(2);
    expect(
      screen.queryByRole("button", { name: /Log a call with/ }),
    ).toBeNull();
    expect(screen.getByRole("combobox", { name: "BD call" })).toBeTruthy();
  });
  it("keeps opted-out numbers visible without a dial link", () => {
    const { rerender } = render(<Phone value="0900000000" status="NEW" />);
    expect(screen.getByRole("link").getAttribute("href")).toBe(
      "tel:0900000000",
    );
    rerender(<Phone value="0900000000" status="DO_NOT_CONTACT" />);
    expect(screen.queryByRole("link")).toBeNull();
    expect(screen.getByText("0900000000")).toBeTruthy();
  });
  it("shows an unavailable state on older deployments", () => {
    mock.missing = true;
    render(<AdminBdClient />);
    expect(screen.getByRole("alert").textContent).toContain("not available");
  });
  it("lets admins add leads without granting upload", async () => {
    mock.tab = "outreach";
    render(<AdminBdClient />);
    expect(screen.queryByText("Upload sheet")).toBeNull();
    await userEvent.click(screen.getByText("Add lead"));
    expect(screen.getByRole("dialog")).toBeTruthy();
  });
  it("allows system admins to upload", () => {
    mock.tab = "outreach";
    mock.role = "SYSTEM_ADMIN";
    render(<AdminBdClient />);
    expect(screen.getByText("Upload sheet")).toBeTruthy();
  });
});
