import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";

import type { AdminDuplicateReceipt } from "@/services/admin-funding.service";
import { DuplicateReceipts } from "./DuplicateReceipts";

const K = "admin.transactions.duplicates";
const mockReview = vi.fn();
const mockToast = vi.fn();
let list: { data?: AdminDuplicateReceipt[]; isError?: boolean };

globalThis.ResizeObserver = class ResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
};

vi.mock("@/lib/i18n", () => ({
  useTranslations: () => ({
    locale: "en",
    t: (key: string, values?: Record<string, string>) =>
      values ? `${key}:${Object.values(values).join(",")}` : key,
  }),
}));
vi.mock("@/hooks/use-toast", () => ({
  useToast: () => ({ toast: mockToast }),
}));
vi.mock("@/hooks/use-authentication", () => ({
  useCurrentUser: () => ({ data: { id: "admin-1" } }),
}));
vi.mock("./ReceiptViewer", () => ({
  ReceiptViewer: ({ transferId }: { transferId: string }) => (
    <span data-testid="receipt">{transferId}</span>
  ),
}));
vi.mock("@/hooks/use-admin-funding", () => ({
  useAdminDuplicateReceipts: () => list,
  useAdminInvestorTransfer: (id: string) => ({
    data: {
      investor_full_name: `Owner of ${id}`,
      investor_email: "x@example.com",
      project_name: "ABC Retail Co",
    },
  }),
  useReviewDuplicateReceipt: () => ({
    mutateAsync: mockReview,
    isPending: false,
  }),
}));

const bankTxn: AdminDuplicateReceipt = {
  duplicate_event_id: "ev-1",
  duplicate_type: "BANK_TXN",
  tranche_id: "t-2",
  transfer_id: "tr-2",
  investor_id: "inv-2",
  same_investor: false,
  occurred_at: "2026-12-29T03:00:00Z",
  amount_vnd: 5_000_000,
  reference_code: "FLCOPY",
  failure_codes: ["DUPLICATE_BANK_TXN"],
  has_receipt: true,
  original: {
    tranche_id: "t-1",
    transfer_id: "tr-1",
    kind: "DISBURSEMENT",
    investor_id: "inv-1",
    reference_code: "FLFIRST",
    has_receipt: true,
  },
};

function openRow(row: AdminDuplicateReceipt) {
  list = { data: [row] };
  render(<DuplicateReceipts />);
  fireEvent.click(
    screen.getByRole("button", { name: `${K}.rowLabel:${row.reference_code}` }),
  );
}
const typeNote = (value: string) =>
  fireEvent.change(screen.getByLabelText(`${K}.noteLabel`), {
    target: { value },
  });
const submit = () =>
  fireEvent.click(screen.getByRole("button", { name: `${K}.submit` }));

describe("DuplicateReceipts", () => {
  beforeEach(() => {
    mockReview.mockReset();
    mockToast.mockReset();
  });

  it("says when the list failed, rather than that nothing waits", () => {
    list = { isError: true };
    render(<DuplicateReceipts />);
    expect(screen.getByRole("alert").textContent).toBe(`${K}.loadFailed`);
    expect(screen.queryByText(`${K}.empty`)).toBeNull();
  });

  it("shows the refused receipt and its first use, with both owners", () => {
    openRow(bankTxn);
    expect(screen.getByText(/Owner of t-2/)).toBeTruthy();
    expect(screen.getByText(/Owner of t-1/)).toBeTruthy();
    expect(screen.getAllByTestId("receipt").map((r) => r.textContent)).toEqual([
      "tr-2",
      "tr-1",
    ]);
    expect(screen.getAllByText(`${K}.otherInvestor`).length).toBe(2);
  });

  it("opens only the first copy of a repeated file", () => {
    openRow({
      ...bankTxn,
      duplicate_type: "FILE",
      transfer_id: null,
      has_receipt: false,
    });
    expect(screen.getByText(`${K}.fileNotKept`)).toBeTruthy();
    expect(screen.getAllByTestId("receipt").map((r) => r.textContent)).toEqual([
      "tr-1",
    ]);
  });

  it("says a business's repayment receipt is one, not the same investor's", () => {
    openRow({
      ...bankTxn,
      same_investor: true,
      original: { ...bankTxn.original!, kind: "REPAYMENT" },
    });
    expect(screen.getAllByText(`${K}.kind.REPAYMENT`).length).toBe(2);
    expect(screen.getByText(`${K}.notInvestment`)).toBeTruthy();
    expect(screen.queryByText(`${K}.sameInvestor`)).toBeNull();
  });

  it("offers no receipt to open when neither file is stored", () => {
    openRow({
      ...bankTxn,
      has_receipt: false,
      original: { ...bankTxn.original!, has_receipt: false },
    });
    expect(screen.queryByTestId("receipt")).toBeNull();
    expect(screen.getAllByText(`${K}.noReceipt`).length).toBe(2);
    expect(screen.getByText(`${K}.explain.BANK_TXN`)).toBeTruthy();
    expect(
      within(screen.getByRole("dialog")).getByText("FLFIRST"),
    ).toBeTruthy();
  });

  it("copes with a first use that isn't on record", () => {
    openRow({ ...bankTxn, duplicate_type: "FILE", original: null });
    // Nothing below to open, so it must not say there is.
    expect(screen.getByText(`${K}.fileNotKeptOnly`)).toBeTruthy();
    expect(screen.getByText(`${K}.originalMissing`)).toBeTruthy();
    expect(screen.queryByText(`${K}.otherInvestor`)).toBeNull();
  });

  it("needs a note, then closes with it trimmed", async () => {
    mockReview.mockResolvedValue({
      reviewed_by: "admin-1",
      note: "wrong file",
    });
    openRow(bankTxn);
    typeNote("   ");
    submit();
    expect(screen.getByRole("alert").textContent).toBe(`${K}.noteRequired`);
    expect(mockReview).not.toHaveBeenCalled();

    typeNote("  wrong file  ");
    submit();
    await waitFor(() =>
      expect(mockToast).toHaveBeenCalledWith({ title: `${K}.closed` }),
    );
    expect(mockReview).toHaveBeenCalledWith({
      duplicateEventId: "ev-1",
      note: "wrong file",
    });
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it.each([
    ["another admin", { reviewed_by: "admin-2", note: "checked" }],
    ["the same admin", { reviewed_by: "admin-1", note: "earlier note" }],
  ])("says when %s had already closed it", async (_who, first) => {
    mockReview.mockResolvedValue(first);
    openRow(bankTxn);
    typeNote("checked");
    submit();
    await waitFor(() =>
      expect(mockToast).toHaveBeenCalledWith({
        title: `${K}.alreadyClosed`,
        description: `${K}.alreadyClosedBody`,
      }),
    );
  });

  it("keeps the panel and the note when closing fails", async () => {
    mockReview.mockRejectedValue({ status: 500, message: "boom" });
    openRow(bankTxn);
    typeNote("checked");
    submit();
    await waitFor(() =>
      expect(mockToast).toHaveBeenCalledWith(
        expect.objectContaining({ variant: "destructive" }),
      ),
    );
    expect(
      (screen.getByLabelText(`${K}.noteLabel`) as HTMLTextAreaElement).value,
    ).toBe("checked");
  });

  it("doesn't let staff close their own", () => {
    openRow({ ...bankTxn, investor_id: "admin-1" });
    expect(screen.queryByLabelText(`${K}.noteLabel`)).toBeNull();
    expect(
      screen.getByText("admin.transactions.sheet.ownTransfer"),
    ).toBeTruthy();
  });
});
