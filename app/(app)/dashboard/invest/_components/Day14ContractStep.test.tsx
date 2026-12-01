import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { Tranche } from "@/services/funding.service";
import { Day14ContractStep } from "./Day14ContractStep";
import { t } from "./test-t";

document.elementFromPoint = () => null;

const sendMutate = vi.fn();
const signMutate = vi.fn();
// The Investor Service Agreement PDF: loaded, loading or failed, per test.
let agreementState: {
  data?: { blob: Blob; filename: string };
  isError: boolean;
};
vi.mock("@/hooks/use-funding", () => ({
  useTrancheContractPdf: () => ({
    data: { blob: new Blob(["%PDF"]), filename: "c.pdf" },
    isError: false,
  }),
  useInvestorAgreementPdf: () => agreementState,
  useSendContractCode: () => ({ mutate: sendMutate, isPending: false }),
  useSignContract: () => ({
    mutate: signMutate,
    isPending: false,
    isSuccess: false,
  }),
}));
vi.mock("@/hooks/use-object-url", () => ({
  useObjectUrl: (blob: Blob | null) => (blob ? "blob:contract" : null),
}));
vi.mock("@/hooks/use-toast", () => ({ useToast: () => ({ toast: vi.fn() }) }));
vi.mock("@/lib/i18n", () => ({
  useTranslations: () => ({ locale: "en", setLocale: vi.fn(), t }),
}));

const ticket = {
  id: "tr-1",
  window_id: "w-1",
  amount_vnd: 30_000_000,
  status: "RESERVED",
  reference_code: "FLAB12CD34",
} as Tranche;

const loaded = () => ({
  data: { blob: new Blob(["%PDF"]), filename: "agreement.pdf" },
  isError: false,
});

describe("Day14ContractStep (Money flow FINAL v1.0, Day 14)", () => {
  beforeEach(() => {
    sendMutate.mockReset();
    signMutate.mockReset();
    agreementState = loaded();
  });

  it("asks for the code only after the investor ticks that they sign, then signs with it", async () => {
    const user = userEvent.setup();
    sendMutate.mockImplementation((_id, opts) =>
      opts.onSuccess({
        sent_to_masked: "0903***489",
        channel: "zalo",
        expires_in_seconds: 300,
        resend_after_seconds: 60,
      }),
    );
    render(
      <Day14ContractStep
        ticket={ticket}
        payDeadlineAt="2026-11-16T07:45:00Z"
        phone="0903***489"
        firstTime
        locale="en"
        t={t}
      />,
    );
    expect(screen.getByTestId("day14-first-time")).toBeInTheDocument();
    const send = screen.getByTestId("day14-code-send");
    expect(send).toBeDisabled();
    await user.click(screen.getByRole("checkbox"));
    await user.click(send);
    expect(sendMutate).toHaveBeenCalledWith("tr-1", expect.anything());
    await user.type(screen.getByRole("textbox"), "654321");
    expect(signMutate).toHaveBeenCalledWith(
      { trancheId: "tr-1", code: "654321" },
      expect.anything(),
    );
  });

  it("shows a first-time investor the Investor Service Agreement they sign with the same code", () => {
    render(
      <Day14ContractStep
        ticket={ticket}
        payDeadlineAt={null}
        phone="0903***489"
        firstTime
        locale="en"
        t={t}
      />,
    );
    const agreement = screen.getByTestId("day14-agreement");
    expect(
      within(agreement).getByTitle("Your Investor Service Agreement"),
    ).toHaveAttribute("src", "blob:contract");
    expect(agreement).toHaveTextContent(
      "You sign it with the same code as the loan contract above.",
    );
    expect(
      within(agreement).getByRole("link", {
        name: "Download the Service Agreement (PDF)",
      }),
    ).toHaveAttribute("download", "agreement.pdf");
    expect(
      screen.getByText(
        "I have read my loan contract and the Investor Service Agreement, and I sign both with the code sent to my phone.",
      ),
    ).toBeInTheDocument();
  });

  it("keeps a first-time investor's code locked until the agreement has loaded", async () => {
    const user = userEvent.setup();
    agreementState = { isError: false };
    render(
      <Day14ContractStep
        ticket={ticket}
        payDeadlineAt={null}
        phone="0903***489"
        firstTime
        locale="en"
        t={t}
      />,
    );
    await user.click(screen.getByRole("checkbox"));
    expect(screen.getByTestId("day14-code-send")).toBeDisabled();
  });

  it("shows a returning investor the agreement they already signed, with this investment's Annex", async () => {
    const user = userEvent.setup();
    render(
      <Day14ContractStep
        ticket={ticket}
        payDeadlineAt={null}
        phone="0903***489"
        firstTime={false}
        locale="en"
        t={t}
      />,
    );
    const agreement = screen.getByTestId("day14-agreement");
    expect(
      within(agreement).getByTitle("Your Investor Service Agreement"),
    ).toBeInTheDocument();
    expect(agreement).toHaveTextContent(
      "You signed this agreement before, and it applies to this investment.",
    );
    expect(screen.queryByTestId("day14-first-time")).toBeNull();
    expect(
      screen.getByText(
        "I have read my loan contract and I sign it with the code sent to my phone.",
      ),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("checkbox"));
    expect(screen.getByTestId("day14-code-send")).toBeEnabled();
  });

  it("lets a returning investor sign even if the agreement copy fails to load, and says so", async () => {
    const user = userEvent.setup();
    agreementState = { isError: true };
    render(
      <Day14ContractStep
        ticket={ticket}
        payDeadlineAt={null}
        phone="0903***489"
        firstTime={false}
        locale="en"
        t={t}
      />,
    );
    expect(screen.getByTestId("day14-agreement-error")).toHaveTextContent(
      "Could not load the Service Agreement. Reload the page.",
    );
    await user.click(screen.getByRole("checkbox"));
    expect(screen.getByTestId("day14-code-send")).toBeEnabled();
  });

  it("points to the profile when there is no phone for the Zalo code", () => {
    render(
      <Day14ContractStep
        ticket={ticket}
        payDeadlineAt={null}
        phone={null}
        firstTime={false}
        locale="en"
        t={t}
      />,
    );
    expect(screen.getByTestId("day14-code-no-phone")).toBeInTheDocument();
  });
});
