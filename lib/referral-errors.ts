import { apiErrorMessage } from "@/lib/api-error-message";
import type { ApiError } from "@/lib/types";

type Translate = (key: string) => string;

// Failures a customer can act on when adding or changing a referral code
// (PUT /referrals/me/referrer), and when accepting the agreement, by
// X-Error-Code. CODE_ALREADY_SET is not here: callers ask before switching.
const CUSTOMER_CODES = new Set([
  "CODE_INVALID",
  "SELF_REFERRAL",
  "ATTRIBUTION_LOCKED",
  "TOO_MANY_ATTEMPTS",
  "AGREEMENT_TEXT_MISMATCH",
  "AGREEMENT_VERSION_NOT_CURRENT",
]);

export function referralErrorMessage(
  error: ApiError,
  t: Translate,
  locale: string,
): string {
  if (error.code && CUSTOMER_CODES.has(error.code)) {
    return t(`referrals.errors.${error.code}`);
  }
  return apiErrorMessage(error, locale, t("common.tryAgain"));
}

// Failures staff can act on in Admin > Referrals, by X-Error-Code.
const ADMIN_CODES = new Set([
  "ADMIN_ACCOUNT_ALREADY_LINKED",
  "AGREEMENT_NOT_FINAL",
  "ALREADY_STAFF",
  "CORRECTION_DISABLED",
  "EFFECTIVE_FROM_NOT_FUTURE",
  "EVIDENCE_INVALID",
  "FILE_TOO_LARGE",
  "IDEMPOTENCY_KEY_REUSED",
  "INVALID_STATE",
  "NOT_A_PERSONAL_ACCOUNT",
  "NOT_FOUND",
  "NOT_PAYABLE",
  "NO_CHANGE",
  "OWN_STAFF_ENTRY",
  "PAUSE_IN_PAST",
  "PAUSE_NOTICE_TOO_SHORT",
  "PAUSE_REASON_REQUIRED",
  "PAYEE_ACCOUNT_CHANGED",
  "PIT_MISMATCH",
  "RATE_VERSION_EXISTS",
  "REFERRER_CONFLICT",
  "UNSUPPORTED_TYPE",
]);

export function adminReferralErrorMessage(
  error: ApiError,
  t: Translate,
  locale: string,
): string {
  if (error.code && ADMIN_CODES.has(error.code)) {
    return t(`admin.referrals.errors.${error.code}`);
  }
  if (error.status === 403) return t("admin.referrals.errors.FORBIDDEN");
  return apiErrorMessage(error, locale, t("common.tryAgain"));
}
