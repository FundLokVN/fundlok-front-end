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
        : { data: { items: [], total: 0 } },
  useStaff: () => ({ data: [] }),
  useWorkbook: () => ({ template: {} }),
  useLead: () => ({}),
  useWrite: () => ({}),
}));
describe("BD", () => {
  beforeEach(() => {
    mock.tab = "calls";
    mock.role = "ADMIN";
    mock.missing = false;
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
