import { describe, it, expect, vi, beforeEach } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { SignedContracts } from "./SignedContracts";
import { InvestmentCard } from "./InvestmentCard";
import type { Tranche } from "@/services/funding.service";

type Query = {
  data?: { blob: Blob; filename: string | null };
  error: { status: number; detail: string } | null;
};

const calls = { contract: [] as boolean[], agreement: [] as boolean[] };
let agreementSignedAt: string | null;
let contract: Query;
let signedAgreement: Query;

vi.mock("@/hooks/use-funding", () => ({
  useInvestorAgreement: () => ({
    data: agreementSignedAt
      ? { signed_at: agreementSignedAt }
      : { signed_at: null },
  }),
  useTrancheContractPdf: (_id: string, enabled: boolean) => {
    calls.contract.push(enabled);
    return contract;
  },
  useSignedInvestorAgreement: (_at: string | null, enabled: boolean) => {
    calls.agreement.push(enabled);
    return signedAgreement;
  },
}));
vi.mock("@/hooks/use-repayment", () => ({
  useRepaymentSchedule: () => ({ data: undefined, isLoading: false }),
  useRepaymentProjection: () => ({ data: undefined, isLoading: false }),
}));
vi.mock("@/hooks/use-object-url", () => ({
  useObjectUrl: (blob: Blob | null) => (blob ? "blob:pdf" : null),
}));
vi.mock("@/lib/i18n", () => ({
  useTranslations: () => ({
    locale: "en",
    t: (key: string, values?: Record<string, string | number>) =>
      values ? `${key}:${JSON.stringify(values)}` : key,
  }),
}));

const K = "investConfirm.signedContracts";
const pdf = (name: string) => ({
  blob: new Blob(["%PDF"], { type: "application/pdf" }),
  filename: name,
});

const tranche = (over: Partial<Tranche> = {}): Tranche => ({
  id: "tr-1",
  window_id: "w-1",
  status: "ACTIVE",
  amount_vnd: 10_000_000,
  reference_code: "FL8TKK1UAQ",
  hold_expires_at: "2026-11-02T07:26:00Z",
  signed_at: "2026-11-02T04:00:00Z",
  attested_at: null,
  receipt_submitted_at: "2026-11-02T05:51:00Z",
  project_id: "p-1",
  project_name: "CÔNG TY CỔ PHẦN FUNDLOK",
  term_months: 3,
  ...over,
});

beforeEach(() => {
  calls.contract = [];
  calls.agreement = [];
  agreementSignedAt = "2026-10-20T03:00:00Z";
  contract = { data: undefined, error: null };
  signedAgreement = { data: undefined, error: null };
});

describe("SignedContracts", () => {
  it("lists the loan contract and the service agreement without fetching either PDF", () => {
    render(<SignedContracts trancheId="tr-1" />);
    expect(screen.getByText(`${K}.loanContract`)).toBeInTheDocument();
    expect(screen.getByText(`${K}.agreement`)).toBeInTheDocument();
    expect(calls.contract.every((enabled) => !enabled)).toBe(true);
    expect(calls.agreement.every((enabled) => !enabled)).toBe(true);
  });

  it("fetches and shows the loan contract with a download when View is clicked", () => {
    contract = { data: pdf("FundLok-hop-dong-cho-vay-FL1.pdf"), error: null };
    render(<SignedContracts trancheId="tr-1" />);
    fireEvent.click(screen.getAllByRole("button", { name: `${K}.view` })[0]);
    expect(calls.contract.at(-1)).toBe(true);
    expect(screen.getByTestId("signed-contracts-loan-preview")).toHaveAttribute(
      "src",
      "blob:pdf#view=FitH",
    );
    expect(screen.getByRole("link", { name: `${K}.download` })).toHaveAttribute(
      "download",
      "FundLok-hop-dong-cho-vay-FL1.pdf",
    );
  });

  it("opens the signed service agreement from the second row", () => {
    signedAgreement = {
      data: pdf("FundLok-hop-dong-dich-vu.pdf"),
      error: null,
    };
    render(<SignedContracts trancheId="tr-1" />);
    fireEvent.click(screen.getAllByRole("button", { name: `${K}.view` })[1]);
    expect(calls.agreement.at(-1)).toBe(true);
    expect(
      screen.getByTestId("signed-contracts-agreement-preview"),
    ).toBeInTheDocument();
  });

  it("says the loan contract is not ready when the backend answers 409", () => {
    contract = {
      data: undefined,
      error: { status: 409, detail: "Your loan contract is not ready yet" },
    };
    render(<SignedContracts trancheId="tr-1" />);
    fireEvent.click(screen.getAllByRole("button", { name: `${K}.view` })[0]);
    expect(screen.getByRole("alert")).toHaveTextContent(
      `${K}.loanContractNotReady`,
    );
  });

  it("leaves out the agreement row when no agreement is on file", () => {
    agreementSignedAt = null;
    render(<SignedContracts trancheId="tr-1" />);
    expect(screen.queryByText(`${K}.agreement`)).not.toBeInTheDocument();
    expect(screen.getByText(`${K}.loanContract`)).toBeInTheDocument();
  });
});

describe("InvestmentCard signed contracts", () => {
  it("shows the signed contracts on every signed investment", () => {
    for (const status of ["ACTIVE", "CONFIRMED", "UNDER_REVIEW"] as const) {
      const { unmount } = render(
        <InvestmentCard tranche={tranche({ status })} />,
      );
      expect(screen.getByTestId("signed-contracts")).toBeInTheDocument();
      unmount();
    }
  });

  it("shows nothing before the investor signs", () => {
    render(
      <InvestmentCard
        tranche={tranche({ status: "RESERVED", signed_at: null })}
      />,
    );
    expect(screen.queryByTestId("signed-contracts")).not.toBeInTheDocument();
  });
});
