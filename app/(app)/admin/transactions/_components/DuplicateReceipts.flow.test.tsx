import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { adminFundingKeys } from "@/hooks/use-admin-funding";
import type { AdminDuplicateReceipt } from "@/services/admin-funding.service";
import { DuplicateReceipts } from "./DuplicateReceipts";

// The screen on its real hooks and service, with only the network faked: what
// it calls, what it refetches, and what a slow or failed call does to it.

const K = "admin.transactions.duplicates";
const LIST = "/admin/funding/duplicate-receipts";
const { get, post } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));

globalThis.ResizeObserver = class ResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
};

vi.mock("@/lib/api-client", () => ({ apiClient: { get, post } }));
vi.mock("@/lib/i18n", () => ({
  useTranslations: () => ({
    locale: "en",
    t: (key: string, values?: Record<string, string>) =>
      values ? `${key}:${Object.values(values).join(",")}` : key,
  }),
}));
vi.mock("@/hooks/use-toast", () => ({ useToast: () => ({ toast: vi.fn() }) }));
vi.mock("@/hooks/use-authentication", () => ({
  useCurrentUser: () => ({ data: { id: "admin-1" } }),
}));

const row = (n: number): AdminDuplicateReceipt => ({
  duplicate_event_id: `ev-${n}`,
  duplicate_type: "BANK_TXN",
  tranche_id: `t-${n}`,
  transfer_id: `tr-${n}`,
  investor_id: `inv-${n}`,
  same_investor: false,
  occurred_at: "2026-12-29T03:00:00Z",
  amount_vnd: 5_000_000,
  reference_code: `FL${n}`,
  failure_codes: ["DUPLICATE_BANK_TXN"],
  has_receipt: true,
  original: null,
});

let client: QueryClient;
let listFails: boolean;
let ticketFails: boolean;
const calls = (path: string) =>
  get.mock.calls.filter(([url]) => url === path).length;
const openRow = async (n: number) =>
  fireEvent.click(
    await screen.findByRole("button", { name: `${K}.rowLabel:FL${n}` }),
  );
const noteField = () =>
  screen.getByLabelText<HTMLTextAreaElement>(`${K}.noteLabel`);
const typeNote = (value: string) =>
  fireEvent.change(noteField(), { target: { value } });

beforeEach(() => {
  get.mockReset();
  post.mockReset();
  listFails = false;
  ticketFails = false;
  get.mockImplementation(async (url: string) => {
    if (url === LIST) {
      if (listFails) throw { status: 500, message: "boom" };
      return [row(1), row(2)];
    }
    if (url.endsWith("/receipt-url")) {
      return { url: "blob:x", content_type: "image/png", expires_in: 600 };
    }
    if (ticketFails) throw { status: 500, message: "boom" };
    return { investor_email: "x@example.com", project_name: "ABC" };
  });
  client = new QueryClient();
  render(
    <QueryClientProvider client={client}>
      <DuplicateReceipts />
    </QueryClientProvider>,
  );
});

describe("DuplicateReceipts on its real hooks", () => {
  it("posts the note and reloads the list, without viewing the open receipt again", async () => {
    post.mockResolvedValue({ reviewed_by: "admin-1", note: "wrong file" });
    await openRow(1);
    fireEvent.click(
      screen.getByRole("button", {
        name: "admin.transactions.sheet.showReceipt",
      }),
    );
    await screen.findByAltText("admin.transactions.sheet.receiptAlt");
    const invalidate = vi.spyOn(client, "invalidateQueries");
    typeNote(" wrong file ");
    fireEvent.click(screen.getByRole("button", { name: `${K}.submit` }));

    await waitFor(() => expect(calls(LIST)).toBe(2));
    expect(post).toHaveBeenCalledWith(`${LIST}/ev-1/review`, {
      note: "wrong file",
    });
    // Each of these reads writes an audit row.
    expect(calls("/admin/funding/transfers/tr-1/receipt-url")).toBe(1);
    expect(calls("/admin/funding/transfers/t-1")).toBe(1);
    expect(invalidate).toHaveBeenCalledWith({
      queryKey: [...adminFundingKeys.all, "activity"],
    });
  });

  it("a late reply leaves the item opened since, and its note, alone", async () => {
    let reply: (value: unknown) => void = () => {};
    post.mockReturnValue(new Promise((resolve) => (reply = resolve)));
    await openRow(1);
    typeNote("first");
    fireEvent.click(screen.getByRole("button", { name: `${K}.submit` }));
    const pending = await screen.findByRole<HTMLButtonElement>("button", {
      name: `${K}.submitting`,
    });
    expect(pending.disabled).toBe(true);
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());

    await openRow(2);
    typeNote("half-written");
    await act(async () => reply({ reviewed_by: "admin-1", note: "first" }));
    await waitFor(() => expect(calls(LIST)).toBe(2));
    expect(noteField().value).toBe("half-written");
  });

  it("a failed refresh keeps the list and the note, and says so", async () => {
    await openRow(1);
    typeNote("half-written");
    listFails = true;
    await act(() =>
      client.refetchQueries(
        { queryKey: adminFundingKeys.duplicateReceipts() },
        { throwOnError: false },
      ),
    );
    expect(await screen.findByText(`${K}.refreshFailed`)).toBeTruthy();
    expect(noteField().value).toBe("half-written");
  });

  it("says when the investor and project could not be loaded", async () => {
    ticketFails = true;
    await openRow(1);
    expect(await screen.findByText(`${K}.detailsFailed`)).toBeTruthy();
  });
});
