import { apiClient } from "@/lib/api-client";
import { REFERRAL_ENDPOINTS } from "@/lib/endpoints";

// Mirrors backend app/referrals/schemas.py (docs/specs/referrals/). A referrer
// only ever sees totals: no customer, and no per-customer amount (rule 15).

export type PayoutChannel = "PAYROLL" | "BANK";
// What keeps a referrer from being paid: no APPROVED bank account, a suspended
// account, or tax details still missing.
export type PayoutBlocker = "NO_ACCOUNT" | "ACCOUNT_SUSPENDED" | "TAX_PENDING";

export interface PayoutStatus {
  payable: boolean;
  blocker: PayoutBlocker | null;
  // The latest unpaid statement's closing total, never entries not yet on a
  // statement, so it cannot reveal one customer's investment. 0 until the
  // first statement is built.
  balance_vnd: number;
  channel: PayoutChannel;
}

export interface ReferralMe {
  // May hold a code now: staff, or a customer who accepted the current
  // agreement while customer codes are switched on.
  eligible: boolean;
  // Customers accept the agreement before a code is shown; staff never do.
  agreement_required: boolean;
  agreement_version: string;
  code: string | null;
  // "/r/{code}": prefix the site's origin to share it.
  link_path: string | null;
  is_staff: boolean;
  referred_locked_count: number;
  referred_open_count: number;
  payout: PayoutStatus;
  // A scheduled or current pause of earning, as YYYY-MM-DD.
  paused_from: string | null;
}

export type AgreementLanguage = "vi" | "en";

export interface AgreementText {
  agreement_version: string;
  language: AgreementLanguage;
  text: string;
  text_sha256: string;
}

export interface AcceptAgreementRequest {
  agreement_version: string;
  text_sha256: string;
  language: AgreementLanguage;
}

export interface AgreementAcceptance {
  agreement_version: string;
  accepted_at: string;
}

export type ReferrerStatus = "NONE" | "OPEN" | "LOCKED";
// Where a code came from: a /r/{code} link, the sign-up form, or the account.
export type ReferrerSource = "LINK" | "SIGNUP" | "ACCOUNT";

export interface MyReferrer {
  status: ReferrerStatus;
  // e.g. "Ng***n V** A**": never the full name.
  referrer_masked_name: string | null;
  source: string | null;
  locked_at: string | null;
}

export interface SetReferrerRequest {
  code: string;
  source: ReferrerSource;
  // Required to replace a code already on the account (409 CODE_ALREADY_SET
  // until it is sent).
  confirm_switch?: boolean;
}

export type StatementStatus = "DRAFT" | "APPROVED" | "PAID" | "CARRIED";
export type CarryReason =
  | "NOT_POSITIVE"
  | "NO_ACCOUNT"
  | "ACCOUNT_SUSPENDED"
  | "TAX_PENDING"
  | "ACCOUNT_CHANGED";

export interface MyStatement {
  // First day of the month, YYYY-MM-DD.
  period_month: string;
  opening_balance_vnd: number;
  earned_vnd: number;
  deducted_vnd: number;
  held_vnd: number;
  closing_balance_vnd: number;
  status: StatementStatus;
  carry_reason: CarryReason | null;
  channel: PayoutChannel | null;
  paid_at: string | null;
  // Set once PAID (agreement clause 6.5): the tax withheld and what the
  // referrer received. 0 tax for a BD paid through payroll.
  pit_withheld_vnd: number | null;
  net_vnd: number | null;
}

// The backend's placeholder agreement text ("not for customers"). While it is
// the current version, customer referral codes cannot be switched on, so the
// app does not offer it for acceptance. Mirrors PLACEHOLDER_VERSIONS in
// backend app/referrals/agreement.py.
export const PLACEHOLDER_AGREEMENT_VERSIONS: ReadonlySet<string> = new Set([
  "ref-v0.1",
]);

export const referralsService = {
  // GET /referrals/me. Creates the code the first time the user is eligible.
  getMe() {
    return apiClient.get<ReferralMe>(REFERRAL_ENDPOINTS.me);
  },

  getMyStatements() {
    return apiClient.get<MyStatement[]>(REFERRAL_ENDPOINTS.myStatements);
  },

  getAgreement(language: AgreementLanguage) {
    return apiClient.get<AgreementText>(REFERRAL_ENDPOINTS.agreement, {
      params: { language },
    });
  },

  // 201 when new, 200 when already accepted: both mean accepted.
  acceptAgreement(payload: AcceptAgreementRequest) {
    return apiClient.post<AgreementAcceptance>(
      REFERRAL_ENDPOINTS.acceptAgreement,
      payload,
    );
  },

  getMyReferrer() {
    return apiClient.get<MyReferrer>(REFERRAL_ENDPOINTS.myReferrer);
  },

  // Errors (X-Error-Code): 422 CODE_INVALID, 422 SELF_REFERRAL,
  // 409 CODE_ALREADY_SET (resend with confirm_switch), 409 ATTRIBUTION_LOCKED,
  // 429 TOO_MANY_ATTEMPTS.
  setMyReferrer(payload: SetReferrerRequest) {
    return apiClient.put<MyReferrer>(REFERRAL_ENDPOINTS.myReferrer, payload);
  },
};
