import {
  onlineManager,
  QueryClient,
  QueryClientProvider,
} from "@tanstack/react-query";
import { afterEach, beforeEach, describe, it, vi, expect } from "vitest";
import {
  act,
  cleanup,
  fireEvent,
  renderHook,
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
  script: {} as { data?: unknown; error?: unknown },
  saveScript: vi.fn(),
  saveError: undefined as unknown,
  readScript: vi.fn(),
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
  bdService: {
    allocate: mock.allocate,
    script: mock.readScript,
    saveScript: mock.saveScript,
  },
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

  useScript: () => mock.script,
  useSaveScript: () => ({ mutate: mock.saveScript, error: mock.saveError }),
  useWorkbook: () => ({ template: {} }),
  useLead: () => ({ data: mock.detail }),
  useWrite: () => ({ mutate: mock.mutate }),
}));
const script = {
  job_title: "Chăm sóc khách hàng",
  shop_line: "sản phẩm của bên mình",
  messages: {
    first:
      "Chào shop {Tên thương hiệu} ạ, em là {Tên}, {chức vụ} của FundLok.\nEm có xem qua {tín hiệu cụ thể}, thấy rất hợp, nên em muốn mời {Tên thương hiệu} làm đối tác.",
    reminder: "Nhắc lại {link_OA}",
    welcome: "Chào mừng",
    consent_call: "Gọi điện",
    consent_zalo: "Nhắn Zalo",
    no_thanks: "Cảm ơn",
    opening: "Em là {Tên} bên FundLok",
    close_company: "Đăng ký",
    close_household: "Tiếc quá",
  },
  answers: [
    {
      question: "Sao em có thông tin shop?",
      answer: "Em thấy {tín hiệu cụ thể} nên mạnh dạn nhắn ạ.",
    },
  ],
};
describe("BD", () => {
  afterEach(() => vi.unstubAllGlobals());
  beforeEach(() => {
    mock.tab = "calls";
    mock.role = "ADMIN";
    mock.missing = false;
    mock.leads = [];
    mock.detail = undefined;
    mock.script = { data: { script, updated_at: null } };
    mock.saveScript.mockReset();
    mock.saveError = undefined;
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
      "Chào shop Example $& store ạ, em là Demo Caller, Chăm sóc khách hàng của",
    );
    expect(text).toContain("mời Example $& store làm");
    await user.type(box, " Edited");
    await user.click(button("Copy message"));
    expect(await navigator.clipboard.readText()).toBe(text + " Edited");
    expect(button("Copied")).toBeInTheDocument();
    expect(mock.mutate).not.toHaveBeenCalled();
  });
  it("puts what the sender types in every message, keeps edits and remembers the title", async () => {
    const user = await openLead("NEW");
    expect(screen.getByRole("alert")).toHaveTextContent("Eligibility is not");
    const box = screen.getByRole("textbox", {
      name: "First message",
    }) as HTMLTextAreaElement;
    const title = screen.getByRole("textbox", { name: "Your job title" });
    expect(box.value).toContain("Em có xem qua sản phẩm của bên mình, thấy");
    await user.type(box, " Edited");
    await user.type(title, "Trưởng phòng");
    await user.type(
      screen.getByRole("textbox", { name: /What you looked at/ }),
      "các mẫu ví",
    );
    expect(box.value).toMatch(
      /Demo Caller, Trưởng phòng của FundLok[^]*xem qua các mẫu ví, thấy[^]* Edited$/,
    );
    await user.click(button("If they ask"));
    expect(
      screen.getByDisplayValue("Em thấy các mẫu ví nên mạnh dạn nhắn ạ."),
    ).toBeInTheDocument();
    cleanup();
    const again = await openLead("NEW");
    const saved = screen.getByRole("textbox", { name: "Your job title" });
    expect(saved).toHaveValue("Trưởng phòng");
    await again.clear(saved);
    expect(
      screen.getByDisplayValue(/Demo Caller, Chăm sóc khách hàng của FundLok/),
    ).toBeInTheDocument();
  });
  it("lists a blank the sender still has to fill in", async () => {
    await openLead("CONTACTED");
    expect(screen.getByText(/Still to fill in/)).toHaveTextContent("{link_OA}");
  });
  it("lets only a system admin edit the shared script", async () => {
    await openLead("NEW");
    expect(screen.queryByRole("button", { name: "Edit templates" })).toBeNull();
    cleanup();
    mock.role = "SYSTEM_ADMIN";
    const user = await openLead("NEW");
    await user.click(button("Edit templates"));
    const box = screen.getByRole("textbox", { name: "First message" });
    expect(box).toHaveValue(script.messages.first);
    await user.type(box, "\nMới");
    await user.click(button("Save for everyone"));
    expect(mock.saveScript).toHaveBeenCalledWith(
      {
        updated_at: null,
        script: {
          ...script,
          messages: {
            ...script.messages,
            first: script.messages.first + "\nMới",
          },
        },
      },
      expect.anything(),
    );
    act(() => mock.saveScript.mock.calls[0][1].onSuccess({ script }));
    expect(button("Copy message")).toBeInTheDocument();
  });
  it("keeps hand edits when a refresh of the script fails", async () => {
    const user = await openLead("NEW");
    await user.type(
      screen.getByRole("textbox", { name: "First message" }),
      " Edited",
    );
    mock.script = { ...mock.script, error: { status: 500 } };
    await user.type(
      screen.getByRole("textbox", { name: "Your job title" }),
      "BD",
    );
    expect(
      screen.getByDisplayValue(/, BD của[^]* Edited$/),
    ).toBeInTheDocument();
  });
  it("warns when a rewritten message cannot take the new shop line", async () => {
    const user = await openLead("NEW");
    const box = screen.getByRole("textbox", { name: "First message" });
    const text = (box as HTMLTextAreaElement).value;
    fireEvent.change(box, {
      target: { value: text.replace("mình, thấy", "mình và thấy") },
    });
    await user.type(
      screen.getByRole("textbox", { name: /What you looked at/ }),
      "các mẫu ví",
    );
    expect(screen.getByText(/by hand/)).toHaveTextContent("các mẫu ví");
    const old = (box as HTMLTextAreaElement).value;
    fireEvent.change(box, {
      target: { value: old.replace("sản phẩm của bên mình", "các mẫu ví") },
    });
    expect(screen.queryByText(/by hand/)).toBeNull();
  });
  it("keeps the copy being edited through a refresh, and drops only edits of changed templates", async () => {
    mock.role = "SYSTEM_ADMIN";
    const user = await openLead("NEW");
    const first = () => screen.getByRole("textbox", { name: "First message" });
    await user.type(first(), " Edited");
    await user.click(button("Edit templates"));
    await user.click(button("Cancel"));
    expect(screen.getByDisplayValue(/ Edited$/)).toBeInTheDocument();

    await user.click(button("Edit templates"));
    mock.script = { data: { script, updated_at: "2026-12-29T00:00:00Z" } };
    mock.saveError = { status: 409, code: "BD_SCRIPT_CHANGED" };
    await user.click(button("Save for everyone"));
    expect(mock.saveScript.mock.calls[0][0].updated_at).toBeNull();
    cleanup();

    const again = await openLead("NEW");
    await again.type(first(), " Edited");
    await again.click(button("Edit templates"));
    expect(screen.getByText(/Someone else changed/)).toBeInTheDocument();
    await again.click(button("Save for everyone"));
    const saved = mock.saveScript.mock.calls[1][1];
    act(() => saved.onSuccess({ script }));
    expect(screen.getByDisplayValue(/ Edited$/)).toBeInTheDocument();
    await again.click(button("Edit templates"));
    await again.click(button("Save for everyone"));
    const messages = { ...script.messages, first: "Mới" };
    act(() =>
      mock.saveScript.mock.calls[2][1].onSuccess({
        script: { ...script, messages },
      }),
    );
    expect(screen.queryByDisplayValue(/ Edited$/)).toBeNull();
  });
  it("does not let an older read replace a saved script", async () => {
    const { bdKeys, useScript, useSaveScript } =
      await vi.importActual<typeof import("@/hooks/use-bd")>("@/hooks/use-bd");
    const old = { script, updated_at: null };
    const saved = { script, updated_at: "2026-12-29T00:00:00Z" };
    let finishRead: (value: unknown) => void = () => {};
    mock.readScript.mockResolvedValueOnce(old).mockReturnValueOnce(
      new Promise((resolve) => {
        finishRead = resolve;
      }),
    );
    mock.saveScript.mockResolvedValueOnce(saved);
    const cache = new QueryClient();
    const { result } = renderHook(
      () => ({ read: useScript(), save: useSaveScript() }),
      {
        wrapper: ({ children }) => (
          <QueryClientProvider client={cache}>{children}</QueryClientProvider>
        ),
      },
    );
    await waitFor(() => expect(result.current.read.data).toEqual(old));
    act(() => void result.current.read.refetch());
    await act(() => result.current.save.mutateAsync(old));
    await act(async () => finishRead(old));
    expect(cache.getQueryData(bdKeys.report("script", {}))).toEqual(saved);
  });
  it("says so when the script cannot be loaded", async () => {
    mock.script = { error: { status: 500 } };
    await openLead("NEW");
    expect(screen.getByRole("alert")).toHaveTextContent("could not be loaded");
  });
  it.each([
    ["CONTACTED", "2. Reminder", /Nhắc lại/],
    ["INTERESTED", "4. Call", /Em là Demo Caller bên FundLok/],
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
