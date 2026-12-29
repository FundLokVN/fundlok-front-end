import {
  onlineManager,
  QueryClient,
  QueryClientProvider,
} from "@tanstack/react-query";
import { afterEach, beforeEach, describe, it, vi, expect } from "vitest";
import {
  act,
  cleanup,
  waitFor,
  render,
  screen,
  within,
} from "@testing-library/react";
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
  allocate: vi.fn(),
  detail: undefined as Record<string, unknown> | undefined,
  pages: 1,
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
  useCurrentUser: () => ({
    data: { role: mock.role, full_name: "Demo Caller" },
  }),
  useRequireAuth: () => ({ user: { role: mock.role } }),
}));
vi.mock("../_components/UserPreviewSheet", () => ({
  UserPreviewSheet: () => null,
}));
vi.mock("@/services/bd.service", () => ({
  bdService: { allocate: mock.allocate },
}));
vi.mock("@/hooks/use-bd", async (original) => ({
  ...(await original<typeof import("@/hooks/use-bd")>()),
  useReport: (key: string, params: { page?: number }) =>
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
              total: mock.pages > 1 ? 45 : mock.leads.length,
              page: params.page ?? 1,
              total_pages: mock.pages,
            },
          },
  useStaff: () => ({
    data: [
      { id: "a", full_name: "First", email: "a@example.invalid" },
      { id: "b", full_name: "Second", email: "b@example.invalid" },
    ],
  }),

  useWorkbook: () => ({ template: {} }),
  useLead: () => ({ data: mock.detail }),
  useWrite: () => ({ mutate: mock.mutate }),
}));
describe("BD", () => {
  afterEach(() => vi.unstubAllGlobals());
  beforeEach(() => {
    mock.tab = "calls";
    mock.role = "ADMIN";
    mock.missing = false;
    mock.leads = [];
    mock.detail = undefined;
    const stored = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: (k: string) => stored.get(k) ?? null,
      setItem: (k: string, v: string) => stored.set(k, v),
    });
    mock.mutate.mockReset();
    mock.pages = 1;
    mock.allocate.mockReset();
  });
  const plan = { total: 5, counts: { a: 3, b: 2 }, plan_digest: "preview" };
  const button = (name: string) => screen.getByRole("button", { name });
  async function previewBatch(lastPage = false) {
    mock.tab = "outreach";
    const user = userEvent.setup();
    const cache = new QueryClient();
    const invalidate = vi.spyOn(cache, "invalidateQueries");
    mock.allocate.mockResolvedValueOnce(plan);
    if (lastPage) mock.pages = 3;
    render(
      <QueryClientProvider client={cache}>
        <AdminBdClient />
      </QueryClientProvider>,
    );
    if (lastPage) {
      await user.click(screen.getByRole("button", { name: /Next ›/ }));
      await user.click(screen.getByRole("button", { name: /Next ›/ }));
      expect(screen.getByText("3 / 3")).toBeInTheDocument();
    }
    await user.click(button("Assign leads"));
    expect(button("Preview split")).toBeDisabled();
    await user.click(button("Select all"));
    await user.click(button("Preview split"));
    await screen.findByRole("button", { name: "Confirm assignments" });
    expect(mock.allocate).toHaveBeenCalledWith({
      staff_ids: ["a", "b"],
      tier: null,
      limit: 100,
    });
    return { user, invalidate };
  }

  it("clamps the current page after a chat action shrinks the filtered queue", async () => {
    mock.tab = "outreach";
    mock.pages = 3;
    const user = userEvent.setup();
    const { rerender } = render(<AdminBdClient />);
    await user.click(button("Next ›"));
    await user.click(button("Next ›"));
    expect(screen.getByText("3 / 3")).toBeInTheDocument();
    mock.pages = 1;
    mock.leads = [
      {
        id: "last",
        brand: "Remaining lead",
        status: "NEW",
        consent_route: "NONE",
        eligibility: "CHECK",
      },
    ];
    rerender(<AdminBdClient />);
    expect(screen.getByText("1 / 1")).toBeInTheDocument();
    expect(screen.getByText("Remaining lead")).toBeInTheDocument();
  });

  it("confirms exactly the previewed split and resets pagination", async () => {
    const { user } = await previewBatch(true);
    mock.allocate.mockResolvedValueOnce(plan);
    await user.click(button("Confirm assignments"));
    expect(mock.allocate).toHaveBeenLastCalledWith({
      staff_ids: ["a", "b"],
      tier: null,
      limit: 100,
      plan_digest: "preview",
    });
    await user.click(await screen.findByRole("button", { name: "Done" }));
    expect(screen.getByText("1 / 3")).toBeInTheDocument();
  });

  it("keeps the original preview and refreshes the queue on a lost response", async () => {
    const { user, invalidate } = await previewBatch();
    mock.allocate.mockRejectedValueOnce({ timedOut: true });
    await user.click(button("Confirm assignments"));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "couldn’t verify",
    );
    expect(
      within(screen.getByRole("dialog")).getByText("3"),
    ).toBeInTheDocument();
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["admin", "bd"] });
    expect(screen.queryByRole("button", { name: "Preview split" })).toBeNull();
    expect(
      screen.queryByRole("button", { name: "Confirm assignments" }),
    ).toBeNull();
    await user.click(button("Check assignments"));
    expect(mock.allocate).toHaveBeenCalledTimes(2);
  });

  it("rejects offline confirmation without queuing a write on reconnect", async () => {
    const { user } = await previewBatch();
    onlineManager.setOnline(false);
    try {
      await user.click(button("Confirm assignments"));
      expect(await screen.findByRole("alert")).toHaveTextContent("offline");
      await user.keyboard("{Escape}");
      await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    } finally {
      await act(async () => {
        onlineManager.setOnline(true);
      });
    }
    expect(mock.allocate).toHaveBeenCalledTimes(1);
  });

  it("requires a new preview after a queue conflict", async () => {
    const { user } = await previewBatch();
    mock.allocate.mockRejectedValueOnce({
      status: 409,
      code: "BD_ALLOCATION_CHANGED",
    });
    await user.click(button("Confirm assignments"));
    expect(await screen.findByRole("alert")).toHaveTextContent("queue changed");
    expect(
      screen.queryByRole("button", { name: "Confirm assignments" }),
    ).toBeNull();
    await user.click(button("Change selection"));
    expect(button("Preview split")).toBeEnabled();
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
  async function openLead(status: string) {
    mock.tab = "outreach";
    const lead = {
      id: "demo",
      brand: "Example $& store",
      status,
      consent_route: "NONE",
      eligibility: "CHECK",
    };
    mock.leads = [lead];
    mock.detail = { ...lead, suggestions: [], activities: [] };
    const user = userEvent.setup();
    render(<AdminBdClient />);
    await user.click(screen.getByText(lead.brand));
    return user;
  }
  it("copies the outreach message with the names filled in and edits kept", async () => {
    const user = await openLead("NEW");
    const box = screen.getByRole("textbox", { name: "First message" });
    const text = (box as HTMLTextAreaElement).value;
    expect(text).toContain(
      "Chào shop Example $& store ạ, em là Demo Caller, Chăm sóc khách hàng",
    );
    expect(text).toContain("mời Example $& store làm");
    await user.type(box, " Edited");
    await user.click(button("Copy message"));
    expect(await navigator.clipboard.readText()).toBe(text + " Edited");
    expect(button("Copied")).toBeInTheDocument();
    expect(mock.mutate).not.toHaveBeenCalled();
  });
  it("puts the typed job title in the message, keeps edits and remembers it", async () => {
    const user = await openLead("NEW");
    const box = screen.getByRole("textbox", { name: "First message" });
    const title = screen.getByRole("textbox", { name: "Your job title" });
    await user.type(box, " Edited");
    await user.clear(title);
    expect((box as HTMLTextAreaElement).value).toContain(
      "Demo Caller, {chức vụ} của FundLok",
    );
    await user.type(title, "Trưởng phòng");
    expect((box as HTMLTextAreaElement).value).toMatch(
      /Demo Caller, Trưởng phòng của FundLok[^]* Edited$/,
    );
    cleanup();
    await openLead("NEW");
    expect(screen.getByRole("textbox", { name: "Your job title" })).toHaveValue(
      "Trưởng phòng",
    );
  });
  it("fills in what the sender noticed, everywhere the script uses it", async () => {
    const user = await openLead("NEW");
    expect(screen.getByRole("alert")).toHaveTextContent("Eligibility is not");
    expect(screen.getByText(/Still to fill in/)).toHaveTextContent(
      "{tín hiệu cụ thể}",
    );
    const box = screen.getByRole("textbox", { name: "First message" });
    await user.type(box, " Edited");
    await user.type(
      screen.getByRole("textbox", { name: "What you noticed about the shop" }),
      "các mẫu ví",
    );
    expect((box as HTMLTextAreaElement).value).toMatch(
      /Em có xem các mẫu ví của shop[^]* Edited$/,
    );
    expect(screen.queryByText(/Still to fill in/)).toBeNull();
    await user.click(button("If they ask"));
    expect(
      screen.getByDisplayValue(/thấy các mẫu ví nên mạnh dạn/),
    ).toBeInTheDocument();
  });
  it.each([
    ["CONTACTED", "2. Reminder", /Dạ em nhắn lại một lần này/],
    ["INTERESTED", "4. Call", /em là Demo Caller bên FundLok/],
  ])("opens the script of a %s lead at %s", async (status, step, text) => {
    await openLead(status);
    expect(button(step)).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByDisplayValue(text)).toBeInTheDocument();
  });
  it("copies the picture as a PNG", async () => {
    const user = await openLead("NEW");
    const png = new Blob(["png"], { type: "image/png" });
    const fetched = vi.fn().mockResolvedValue({ ok: true, blob: () => png });
    vi.stubGlobal("fetch", fetched);
    const items: Record<string, Promise<Blob>>[] = [];
    vi.stubGlobal(
      "ClipboardItem",
      class {
        constructor(data: Record<string, Promise<Blob>>) {
          items.push(data);
        }
      },
    );
    const write = vi
      .spyOn(navigator.clipboard, "write")
      .mockResolvedValue(undefined);
    await user.click(button("Copy picture"));
    expect(fetched).toHaveBeenCalledWith(
      "/images/outreach/how-fundlok-works-vi.png",
    );
    expect(write).toHaveBeenCalledTimes(1);
    expect(await items[0]["image/png"]).toBe(png);
    expect(button("Copied")).toBeInTheDocument();
  });
  it("offers no outreach message for an opted-out lead", async () => {
    await openLead("DO_NOT_CONTACT");
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Copy message" })).toBeNull();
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
