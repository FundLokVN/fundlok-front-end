import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import { KycCapturePanel } from "./KycCapturePanel";

let mobile = false;
let fetching = true;
const submit = vi.fn();
const recordFailure = vi.fn();
const toast = vi.fn();
vi.mock("react-qr-code", () => ({ default: () => null }));
vi.mock("@/hooks/use-toast", () => ({ useToast: () => ({ toast }) }));
vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: () => mobile }));
vi.mock("@/lib/i18n", () => ({
  useTranslations: () => ({ locale: "vi", t: (k: string) => k }),
}));
vi.mock("@tanstack/react-query", () => ({ useQueryClient: () => ({}) }));
vi.mock("@/hooks/use-gverify", () => ({
  useVerificationMode: () => ({ data: { mode: "AUTOMATIC" } }),
  useGVerifyStatus: () => ({
    data: {
      verification_id: "old",
      status: "REJECTED",
      is_terminal: true,
      rejection_reason: null,
    },
  }),
  useGVerifyHandoffToken: () => ({
    data: { token: fetching ? "spent" : "fresh" },
    isLoading: false,
    isFetching: fetching,
    refetch: vi.fn(),
  }),
}));
vi.mock("./useGVerifyKyc", () => ({
  useGVerifyKyc: () => ({ allReady: true, submit }),
}));
vi.mock("./CaptureTabs", () => ({ CaptureTabs: () => <div>captures</div> }));
vi.mock("../use-verification-failures", () => ({
  useVerificationFailures: () => ({ recordFailure, failureCount: 0 }),
}));
vi.mock("../VerificationHelpDialog", () => ({
  VerificationHelpDialog: () => null,
}));
vi.mock("../ManualReviewNotice", () => ({ ManualReviewNotice: () => null }));

beforeEach(() => {
  vi.clearAllMocks();
  mobile = false;
  fetching = true;
});
it("hides a spent QR during delayed refresh", () => {
  const view = render(<KycCapturePanel />);
  fireEvent.click(screen.getByText("kyc.retryBtn"));
  expect(screen.queryByTestId("kyc-qr-code")).toBeNull();
  fetching = false;
  view.rerender(<KycCapturePanel />);
  expect(
    screen.getByTestId("kyc-qr-code").getAttribute("data-qr-value"),
  ).toContain("token=fresh");
});
it("keeps captures on retry when OCR is unavailable", async () => {
  mobile = true;
  submit.mockRejectedValueOnce({ status: 503 });
  render(<KycCapturePanel />);
  fireEvent.click(screen.getByText("kyc.retryBtn"));
  fireEvent.click(screen.getByText("kyc.gv.submitBtn"));
  await vi.waitFor(() => expect(toast).toHaveBeenCalled());
  expect(screen.getByText("captures")).toBeInTheDocument();
  expect(recordFailure).not.toHaveBeenCalled();
});
