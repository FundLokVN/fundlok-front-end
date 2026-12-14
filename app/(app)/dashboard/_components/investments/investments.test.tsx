import { describe, it, expect, vi, beforeEach } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { InvestmentCard, repaymentSummary } from "./InvestmentCard";
import { projectionSummary } from "./ProjectedRepayments";
import { RepaymentReceipts } from "./RepaymentReceipts";
import type {
  Tranche,
  TrancheProjectionSummary,
} from "@/services/funding.service";
import type {
  ProjectedSchedule,
  RepaymentReceipt,
  RepaymentRow,
} from "@/services/repayment.service";
import type { ApiError } from "@/lib/types";

const reportMock = vi.fn();
const refetchScheduleMock = vi.fn();
const confirmMock = vi.fn();
const refetchProjectionMock = vi.fn();
const refetchTranchesMock = vi.fn();
let schedule: RepaymentRow[] | undefined;
let scheduleFailed: boolean;
let projection: ProjectedSchedule | undefined;
let projectionError: ApiError | null;
let projectionLoading: boolean;
let receipts: RepaymentReceipt[] | undefined;

// Every schedule or projection fetch a card asks for: (ticket, enabled). A
// disabled query sends no request.
let scheduleCalls: { id: string; enabled: boolean }[] = [];
let projectionCalls: { id: string; enabled: boolean }[] = [];

vi.mock("@/hooks/use-repayment", () => ({
  useRepaymentSchedule: (id: string, enabled = true) => {
    scheduleCalls.push({ id, enabled });
    return {
      data: enabled ? schedule : undefined,
      isLoading: false,
      isError: enabled && scheduleFailed,
      isFetching: false,
      refetch: refetchScheduleMock,
    };
  },
  useRepaymentProjection: (id: string, enabled = true) => {
    projectionCalls.push({ id, enabled });
    const loading = enabled && projectionLoading;
    const error = enabled && !loading ? projectionError : null;
    return {
      data: enabled && !loading && !error ? projection : undefined,
      isLoading: loading,
      isError: Boolean(error),
      error,
      isFetching: loading,
      refetch: refetchProjectionMock,
    };
  },
  useReportMissingDay: () => ({ mutate: reportMock, isPending: false }),
  useRepaymentReceipts: () => ({ data: receipts, isLoading: false }),
  useConfirmRepaymentReceipt: () => ({ mutate: confirmMock, isPending: false }),
}));
// The projected days refresh the whole list when the loan formed meanwhile.
vi.mock("@/hooks/use-funding", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/hooks/use-funding")>()),
  useMyTranches: () => ({ refetch: refetchTranchesMock, isFetching: false }),
}));
vi.mock("@/hooks/use-toast", () => ({ useToast: () => ({ toast: vi.fn() }) }));
vi.mock("@/lib/i18n", () => ({
  useTranslations: () => ({
    locale: "en",
    t: (key: string, values?: Record<string, string | number>) =>
      values ? `${key}:${JSON.stringify(values)}` : key,
  }),
}));

const tranche = (over: Partial<Tranche> = {}): Tranche => ({
  id: "tr-1",
  window_id: "w-1",
  status: "ACTIVE",
  amount_vnd: 10_000_000,
  reference_code: "FL8TKK1UAQ",
  hold_expires_at: "2026-11-02T07:26:00Z",
  signed_at: null,
  attested_at: null,
  receipt_submitted_at: "2026-11-02T05:51:00Z",
  project_id: "p-1",
  project_name: "CÔNG TY CỔ PHẦN FUNDLOK",
  term_months: 3,
  ...over,
});

const day = (over: Partial<RepaymentRow>): RepaymentRow => ({
  repayment_day_id: "d-1",
  tranche_id: "tr-1",
  kind: "INSTALMENT",
  investor_display: "P. H***",
  due_date: "2020-01-02",
  principal_vnd: 119_048,
  interest_vnd: 6_349,
  gross_vnd: 125_397,
  tax_withheld_vnd: 317,
  net_vnd: 125_080,
  status: "PRESUMED_PAID",
  report_deadline: "2020-01-06T17:00:00Z",
  payee: null,
  reference_code: "FL8TKK1UAQ",
  vietqr_payload: null,
  ...over,
});

beforeEach(() => {
  reportMock.mockReset();
  refetchScheduleMock.mockReset();
  scheduleFailed = false;
  confirmMock.mockReset();
  schedule = undefined;
  scheduleCalls = [];
  projection = undefined;
  projectionError = null;
  projectionLoading = false;
  projectionCalls = [];
  refetchProjectionMock.mockReset();
  refetchTranchesMock.mockReset();
  receipts = undefined;
});

// A received ticket's whole projection: the first-period interest and the
// first instalment both fall on the start date.
const projectedSchedule: ProjectedSchedule = {
  assumed_close_date: "2026-11-13",
  start_date: "2026-11-16",
  business_day_count: 2,
  days: [
    {
      kind: "STUB",
      day_index: 0,
      due_date: "2026-11-16",
      principal_vnd: 0,
      interest_vnd: 50_000,
      gross_vnd: 50_000,
      tax_withheld_vnd: 2_500,
      net_vnd: 47_500,
    },
    {
      kind: "INSTALMENT",
      day_index: 1,
      due_date: "2026-11-16",
      principal_vnd: 100_000,
      interest_vnd: 2_000,
      gross_vnd: 102_000,
      tax_withheld_vnd: 100,
      net_vnd: 101_900,
    },
    {
      kind: "INSTALMENT",
      day_index: 2,
      due_date: "2026-11-17",
      principal_vnd: 100_000,
      interest_vnd: 2_002,
      gross_vnd: 102_002,
      tax_withheld_vnd: 101,
      net_vnd: 101_901,
    },
  ],
  totals: { gross_vnd: 254_002, tax_withheld_vnd: 2_701, net_vnd: 251_301 },
};

// The same projection as GET /funding/me/tranches sends it, without the days.
const listProjection: TrancheProjectionSummary = {
  assumed_close_date: "2026-11-13",
  start_date: "2026-11-16",
  end_date: "2026-11-17",
  business_day_count: 2,
  daily_net_low_vnd: 101_900,
  daily_net_high_vnd: 101_901,
  daily_gross_low_vnd: 102_000,
  daily_gross_high_vnd: 102_002,
  first_net_vnd: 149_400,
  first_gross_vnd: 152_000,
  stub_net_vnd: 47_500,
  total_gross_vnd: 254_002,
  total_tax_withheld_vnd: 2_701,
  total_net_vnd: 251_301,
};

const SHOW_PROJECTED = "dashboard.investor.investments.projected.show";

/** What the projected block must say, wherever its figures came from. */
function expectProjectedFigures(block: HTMLElement) {
  expect(block).toHaveTextContent(
    "dashboard.investor.investments.projected.badge",
  );
  // The daily amount spans a range: never one bare figure.
  expect(block).toHaveTextContent('"low":"₫101,900","high":"₫101,901"');
  // What the investor receives after tax, beside the same with tax included.
  expect(block).toHaveTextContent(
    "dashboard.investor.investments.projected.perDayGross",
  );
  expect(block).toHaveTextContent('"low":"₫102,000","high":"₫102,002"');
  // The first payment carries the first-period interest too: 149,400 after tax.
  expect(block).toHaveTextContent("₫149,400");
  expect(block).toHaveTextContent("₫152,000");
}

describe("repaymentSummary", () => {
  it("counts what the business paid and finds the next day due", () => {
    const rows = [
      day({ repayment_day_id: "d-1", status: "MATCHED", net_vnd: 100 }),
      day({ repayment_day_id: "d-2", status: "PRESUMED_PAID", net_vnd: 100 }),
      day({ repayment_day_id: "d-3", status: "REPORTED_MISSED", net_vnd: 100 }),
      day({
        repayment_day_id: "d-4",
        status: "DUE",
        net_vnd: 100,
        due_date: "2099-01-01",
      }),
    ];
    const summary = repaymentSummary(rows);
    expect(summary.paid).toBe(100);
    expect(summary.reported).toBe(100);
    expect(summary.total).toBe(400);
    expect(summary.next?.repayment_day_id).toBe("d-4");
  });
});

describe("InvestmentCard with the list's repayment summary", () => {
  const summary = {
    total_net_vnd: 500_320,
    paid_net_vnd: 125_080,
    reported_net_vnd: 125_080,
    next: {
      due_date: "2099-01-01",
      net_vnd: 125_080,
      gross_vnd: 125_397,
      tax_withheld_vnd: 317,
    },
  };

  it("shows the figures from the list, with no schedule request", () => {
    schedule = [day({})];
    render(<InvestmentCard tranche={tranche({ repayment: summary })} />);

    const card = screen.getByTestId("investment-card");
    expect(card).toHaveTextContent(
      'dashboard.investor.investments.received:{"paid":"₫125,080","total":"₫500,320"}',
    );
    expect(card).toHaveTextContent(
      'dashboard.investor.investments.reported:{"amount":"₫125,080"}',
    );
    expect(card).toHaveTextContent("dashboard.investor.investments.next");
    expect(scheduleCalls.some((call) => call.enabled)).toBe(false);
  });

  it("fetches the whole schedule only when the investor opens it", () => {
    schedule = [day({})];
    render(<InvestmentCard tranche={tranche({ repayment: summary })} />);
    expect(screen.queryByTestId("investment-schedule")).toBeNull();

    fireEvent.click(
      screen.getByRole("button", {
        name: "dashboard.investor.investments.schedule",
      }),
    );

    expect(scheduleCalls.at(-1)).toEqual({ id: "tr-1", enabled: true });
    expect(screen.getByTestId("investment-schedule")).toBeInTheDocument();
  });

  it("lets the investor retry when opening the schedule fails", () => {
    scheduleFailed = true;
    render(<InvestmentCard tranche={tranche({ repayment: summary })} />);

    fireEvent.click(
      screen.getByRole("button", {
        name: "dashboard.investor.investments.schedule",
      }),
    );

    expect(screen.getByRole("alert")).toHaveTextContent(
      "dashboard.investor.investments.scheduleLoadFailed",
    );
    fireEvent.click(screen.getByRole("button", { name: "common.refresh" }));
    expect(refetchScheduleMock).toHaveBeenCalledOnce();
  });

  it("makes no schedule request for a list of many repaying investments", () => {
    schedule = [day({})];
    const ids = ["tr-1", "tr-2", "tr-3", "tr-4", "tr-5", "tr-6"];
    render(
      <>
        {ids.map((id) => (
          <InvestmentCard
            key={id}
            tranche={tranche({ id, repayment: summary })}
          />
        ))}
      </>,
    );

    expect(screen.getAllByTestId("investment-card")).toHaveLength(ids.length);
    // Each card asked, but none enabled: zero requests, whatever N is.
    expect(new Set(scheduleCalls.map((call) => call.id))).toEqual(new Set(ids));
    expect(scheduleCalls.filter((call) => call.enabled)).toHaveLength(0);
  });

  it("shows no repayment figures before the loan formed", () => {
    render(
      <InvestmentCard
        tranche={tranche({ status: "SIGNED", repayment: null })}
      />,
    );
    expect(screen.getByTestId("investment-card")).not.toHaveTextContent(
      "dashboard.investor.investments.received",
    );
    expect(scheduleCalls.some((call) => call.enabled)).toBe(false);
  });
});

describe("InvestmentCard", () => {
  it("links back to the transfer while it is still awaited", () => {
    render(<InvestmentCard tranche={tranche({ status: "SIGNED" })} />);
    expect(
      screen.getByRole("link", {
        name: /dashboard\.investor\.investments\.continue/,
      }),
    ).toHaveAttribute("href", "/dashboard/invest?projectId=p-1");
  });

  it("shows what was repaid, and lets the investor report a day that never arrived", () => {
    schedule = [
      day({ repayment_day_id: "d-1" }),
      day({ repayment_day_id: "d-2", status: "DUE", due_date: "2099-01-01" }),
      day({ repayment_day_id: "d-3", status: "DUE", due_date: "2020-01-03" }),
      day({ repayment_day_id: "d-4", status: "LATE", due_date: "2020-01-03" }),
    ];
    render(<InvestmentCard tranche={tranche()} />);

    expect(screen.getByTestId("investment-card")).toHaveTextContent(
      'dashboard.investor.investments.termMonths:{"count":3}',
    );
    expect(screen.getByTestId("investment-card")).toHaveTextContent(
      'dashboard.investor.investments.received:{"paid":"₫0","total":"₫500,320"}',
    );
    expect(screen.getByTestId("investment-card")).toHaveTextContent(
      'dashboard.investor.investments.reported:{"amount":"₫125,080"}',
    );
    fireEvent.click(
      screen.getByRole("button", {
        name: "dashboard.investor.investments.schedule",
      }),
    );
    const rows = within(screen.getByTestId("investment-schedule")).getAllByRole(
      "listitem",
    );
    // Each day: what reaches the investor, and the repayment tax included.
    expect(rows[0]).toHaveTextContent("₫125,080");
    expect(rows[0]).toHaveTextContent(
      'dashboard.investor.investments.inclTax:{"gross":"₫125,397"}',
    );
    // Only a day the business marked paid can be reported: not next year's,
    // and not one due or late that the business has not paid yet.
    for (const row of rows.slice(1)) {
      expect(
        within(row).queryByRole("button", {
          name: "dashboard.investor.investments.report",
        }),
      ).toBeNull();
    }
    fireEvent.click(
      within(rows[0]).getByRole("button", {
        name: "dashboard.investor.investments.report",
      }),
    );
    fireEvent.change(
      screen.getByLabelText("dashboard.investor.investments.reportPlaceholder"),
      { target: { value: "Nothing arrived" } },
    );
    fireEvent.click(
      screen.getByRole("button", {
        name: "dashboard.investor.investments.reportSend",
      }),
    );
    expect(reportMock).toHaveBeenCalledWith(
      { dayId: "d-1", statement: "Nothing arrived" },
      expect.anything(),
    );
  });

  it("works out the projected repayment from the whole projection when the list does not send it", () => {
    // An older backend: no `projection` on the ticket.
    projection = projectedSchedule;
    render(<InvestmentCard tranche={tranche({ status: "CONFIRMED" })} />);

    expectProjectedFigures(screen.getByTestId("projected-repayments"));
    fireEvent.click(screen.getByRole("button", { name: SHOW_PROJECTED }));
    expect(
      within(screen.getByTestId("projected-days")).getAllByRole("listitem"),
    ).toHaveLength(3);
  });
});

describe("InvestmentCard with the list's projection summary", () => {
  it("works out the list's figures from a whole projection the same way", () => {
    expect(projectionSummary(projectedSchedule)).toEqual(listProjection);
  });

  it("shows the projected repayment from the list, with no projection request", () => {
    projection = projectedSchedule;
    render(
      <InvestmentCard
        tranche={tranche({ status: "CONFIRMED", projection: listProjection })}
      />,
    );

    expectProjectedFigures(screen.getByTestId("projected-repayments"));
    expect(screen.queryByTestId("projected-days")).toBeNull();
    expect(projectionCalls.some((call) => call.enabled)).toBe(false);
  });

  it("makes no projection request for a list of many received investments", () => {
    projection = projectedSchedule;
    const ids = ["tr-1", "tr-2", "tr-3", "tr-4", "tr-5", "tr-6"];
    render(
      <>
        {ids.map((id) => (
          <InvestmentCard
            key={id}
            tranche={tranche({
              id,
              status: "CONFIRMED",
              projection: listProjection,
            })}
          />
        ))}
      </>,
    );

    expect(screen.getAllByTestId("projected-repayments")).toHaveLength(
      ids.length,
    );
    // Each card asked, but none enabled: zero requests, whatever N is.
    expect(new Set(projectionCalls.map((call) => call.id))).toEqual(
      new Set(ids),
    );
    expect(projectionCalls.filter((call) => call.enabled)).toHaveLength(0);
  });

  it("fetches one investment's projected days only when the investor opens them", () => {
    projection = projectedSchedule;
    const ids = ["tr-1", "tr-2", "tr-3"];
    render(
      <>
        {ids.map((id) => (
          <InvestmentCard
            key={id}
            tranche={tranche({
              id,
              status: "CONFIRMED",
              projection: listProjection,
            })}
          />
        ))}
      </>,
    );

    fireEvent.click(screen.getAllByRole("button", { name: SHOW_PROJECTED })[0]);

    expect(
      within(screen.getByTestId("projected-days")).getAllByRole("listitem"),
    ).toHaveLength(3);
    expect(
      new Set(
        projectionCalls.filter((call) => call.enabled).map((call) => call.id),
      ),
    ).toEqual(new Set(["tr-1"]));
  });

  it("lets the investor retry when the projected days fail to load", () => {
    projectionError = { message: "Network error" };
    render(
      <InvestmentCard
        tranche={tranche({ status: "CONFIRMED", projection: listProjection })}
      />,
    );
    // The figures from the list still show; only the days are missing.
    expect(screen.queryByRole("alert")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: SHOW_PROJECTED }));

    expect(screen.getByRole("alert")).toHaveTextContent(
      "dashboard.investor.investments.projected.loadFailed",
    );
    fireEvent.click(screen.getByRole("button", { name: "common.refresh" }));
    expect(refetchProjectionMock).toHaveBeenCalledTimes(1);
    expect(refetchTranchesMock).not.toHaveBeenCalled();
  });

  it("refreshes the list instead when the loan formed since it loaded", () => {
    // The days answer 409 NO_PROJECTION: retrying them can never work; the
    // list holds the ticket's new state (repaying, with its real schedule).
    projectionError = {
      message: "No projection",
      status: 409,
      code: "NO_PROJECTION",
    };
    render(
      <InvestmentCard
        tranche={tranche({ status: "CONFIRMED", projection: listProjection })}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: SHOW_PROJECTED }));
    fireEvent.click(screen.getByRole("button", { name: "common.refresh" }));

    expect(refetchTranchesMock).toHaveBeenCalledTimes(1);
    expect(refetchProjectionMock).not.toHaveBeenCalled();
  });

  it("shows a spinner while the projected days load", () => {
    projectionLoading = true;
    render(
      <InvestmentCard
        tranche={tranche({ status: "CONFIRMED", projection: listProjection })}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: SHOW_PROJECTED }));

    expect(screen.getByRole("status")).toHaveAccessibleName("common.loading");
    expect(screen.queryByTestId("projected-days")).toBeNull();
  });

  it("works the figures out from the loaded days, so the two never disagree", () => {
    // The list loaded before the round started closing; the days after.
    projection = projectedSchedule;
    render(
      <InvestmentCard
        tranche={tranche({
          status: "CONFIRMED",
          projection: {
            ...listProjection,
            daily_net_low_vnd: 99_000,
            daily_net_high_vnd: 99_001,
          },
        })}
      />,
    );
    const block = screen.getByTestId("projected-repayments");
    expect(block).toHaveTextContent('"low":"₫99,000","high":"₫99,001"');

    fireEvent.click(screen.getByRole("button", { name: SHOW_PROJECTED }));

    expect(block).toHaveTextContent('"low":"₫101,900","high":"₫101,901"');
    expect(block).not.toHaveTextContent("₫99,000");
  });

  it("shows no tax figures and no first-period interest when there are none", () => {
    render(
      <InvestmentCard
        tranche={tranche({
          status: "CONFIRMED",
          projection: {
            ...listProjection,
            daily_net_low_vnd: 102_000,
            daily_net_high_vnd: 102_002,
            first_net_vnd: 102_000,
            first_gross_vnd: 102_000,
            stub_net_vnd: null,
            total_tax_withheld_vnd: 0,
            total_net_vnd: 254_002,
          },
        })}
      />,
    );

    const block = screen.getByTestId("projected-repayments");
    expect(block).toHaveTextContent('"low":"₫102,000","high":"₫102,002"');
    expect(block).not.toHaveTextContent(
      "dashboard.investor.investments.projected.perDayGross",
    );
    expect(block).not.toHaveTextContent(
      "dashboard.investor.investments.projected.totalGross",
    );
    expect(block).not.toHaveTextContent(
      "dashboard.investor.investments.projected.stub",
    );
    expect(block).not.toHaveTextContent(
      "dashboard.investor.investments.taxNote",
    );
  });

  it("shows no projection, and asks for none, when the list says there is none", () => {
    projection = projectedSchedule;
    render(
      <InvestmentCard
        tranche={tranche({ status: "CONFIRMED", projection: null })}
      />,
    );

    expect(screen.queryByTestId("projected-repayments")).toBeNull();
    expect(screen.getByTestId("investment-card")).toHaveTextContent(
      "dashboard.investor.investments.waitingClose",
    );
    expect(projectionCalls.some((call) => call.enabled)).toBe(false);
  });
});

const receipt = (over: Partial<RepaymentReceipt> = {}): RepaymentReceipt => ({
  id: "rc-1",
  tranche_id: "tr-1",
  reference_code: "FL8TKK1UAQ",
  project_name: "CÔNG TY CỔ PHẦN FUNDLOK",
  submitted_at: "2026-11-16T03:00:00Z",
  status: "AWAITING_CONFIRMATION",
  confirmed_at: null,
  gross_vnd: 142_023,
  tax_withheld_vnd: 1_148,
  net_vnd: 140_875,
  days: [
    {
      repayment_day_id: "d-0",
      kind: "STUB",
      due_date: "2026-11-16",
      principal_vnd: 0,
      interest_vnd: 20_000,
      gross_vnd: 20_000,
      tax_withheld_vnd: 1_000,
      net_vnd: 19_000,
      status: "PRESUMED_PAID",
    },
    {
      repayment_day_id: "d-1",
      kind: "INSTALMENT",
      due_date: "2026-11-16",
      principal_vnd: 119_048,
      interest_vnd: 2_975,
      gross_vnd: 122_023,
      tax_withheld_vnd: 148,
      net_vnd: 121_875,
      status: "PRESUMED_PAID",
    },
  ],
  payee: {
    bank_name: "Techcombank",
    account_number: "19036789012",
    account_name: "HUYNH TAN PHAT",
  },
  payer: {
    bank_name: "VietinBank",
    account_number: "123123123123",
    account_name: "CONG TY FUNDLOK",
  },
  original_filename: "receipt.png",
  content_type: "image/png",
  open_report: false,
  ...over,
});

describe("RepaymentReceipts", () => {
  it("lists each repayment awaiting confirmation and confirms when Received is clicked", () => {
    receipts = [receipt()];
    render(<RepaymentReceipts />);

    const card = screen.getByTestId("repayment-receipt");
    expect(card).toHaveTextContent("CÔNG TY CỔ PHẦN FUNDLOK");
    expect(card).toHaveTextContent("FL8TKK1UAQ");
    expect(card).toHaveTextContent("₫140,875");
    expect(card).toHaveTextContent("19036789012");

    // Click Received and confirm in the dialog.
    fireEvent.click(
      within(card).getByRole("button", {
        name: "dashboard.investor.investments.receipts.receivedBtn",
      }),
    );
    fireEvent.click(
      screen.getByRole("button", {
        name: "dashboard.investor.investments.receipts.confirmAction",
      }),
    );
    expect(confirmMock).toHaveBeenCalledWith("rc-1", expect.anything());
  });

  it("shows the system's check of the receipt as advice, and still asks the investor", () => {
    receipts = [
      receipt({
        id: "rc-ok",
        system_check: {
          result: "MATCHES",
          failure_codes: [],
          checked_at: "2026-11-16T03:00:05Z",
        },
      }),
      receipt({
        id: "rc-bad",
        system_check: {
          result: "DOES_NOT_MATCH",
          failure_codes: ["AMOUNT_MISMATCH"],
          checked_at: "2026-11-16T03:00:05Z",
        },
      }),
      receipt({ id: "rc-none", system_check: null }),
    ];
    render(<RepaymentReceipts />);

    const [ok, bad, none] = screen.getAllByTestId("repayment-receipt");
    const okCheck = within(ok).getByTestId("repayment-receipt-check");
    expect(okCheck).toHaveAttribute("data-result", "MATCHES");
    expect(okCheck).toHaveTextContent(
      "dashboard.investor.investments.receipts.check.MATCHES",
    );
    // Whatever it says, the investor checks their own account.
    expect(okCheck).toHaveTextContent(
      "dashboard.investor.investments.receipts.check.stillCheck",
    );
    expect(
      within(ok).getByRole("button", {
        name: "dashboard.investor.investments.receipts.receivedBtn",
      }),
    ).toBeEnabled();

    const badCheck = within(bad).getByTestId("repayment-receipt-check");
    expect(badCheck).toHaveAttribute("data-result", "DOES_NOT_MATCH");
    expect(badCheck).toHaveTextContent("AMOUNT_MISMATCH");

    expect(within(none).queryByTestId("repayment-receipt-check")).toBeNull();
  });

  it("notes when confirming closes an open missing-payment report", () => {
    receipts = [receipt({ open_report: true })];
    render(<RepaymentReceipts />);

    const card = screen.getByTestId("repayment-receipt");
    expect(card).toHaveTextContent(
      "dashboard.investor.investments.receipts.openReport",
    );
  });
});
