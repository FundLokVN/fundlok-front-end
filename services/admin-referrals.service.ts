import { apiClient } from "@/lib/api-client";
import { ADMIN_REFERRAL_ENDPOINTS } from "@/lib/endpoints";
import type {
  CarryReason,
  PayoutChannel,
  ReferrerStatus,
  StatementStatus,
} from "@/services/referrals.service";

// Mirrors the admin types in backend app/referrals/schemas.py. Reads are
// ADMIN or SYSTEM_ADMIN and each is audited; every write is SYSTEM_ADMIN only.

export interface ReferrerSummary {
  user_id: string;
  full_name: string | null;
  is_staff: boolean;
}

// One change of a customer's referrer, append-only: the audit trail support
// looks at.
export interface CodeChange {
  id: string;
  from_referrer: string | null;
  to_referrer: string | null;
  source: string;
  attribution_version: number;
  actor_id: string | null;
  reason: string | null;
  customer_requested: boolean;
  evidence_file_id: string | null;
  idempotency_key: string | null;
  created_at: string;
}

export type CommissionSide = "SME" | "INVESTOR";
// EARN when a tranche reaches ACTIVE; REVERSAL, CLAWBACK and CORRECTION are
// negative entries a later statement deducts.
export type CommissionKind = "EARN" | "REVERSAL" | "CLAWBACK" | "CORRECTION";

export interface CommissionEntry {
  id: string;
  referrer_user_id: string;
  customer_user_id: string;
  side: CommissionSide | string;
  kind: CommissionKind | string;
  reason: string | null;
  tranche_id: string | null;
  window_id: string | null;
  reverses_entry_id: string | null;
  attribution_version: number;
  activated_at: string | null;
  amount_vnd: number;
  basis_vnd: number;
  rate_version_id: string | null;
  sme_is_repeat: boolean | null;
  sme_bps: number | null;
  outstanding_before_vnd: number | null;
  peak_before_vnd: number | null;
  new_money_vnd: number | null;
  new_money_bps: number | null;
  reinvested_vnd: number | null;
  reinvested_bps: number | null;
  idempotency_key: string;
  created_at: string;
  // The statement it is on; null until one is built.
  statement_id: string | null;
  // The tranche has an open dispute: left off statements until it is decided.
  held: boolean;
}

export interface AttributionView {
  customer_user_id: string;
  status: ReferrerStatus;
  side: CommissionSide | null;
  version: number;
  source: string | null;
  locked_at: string | null;
  locked_by_tranche_id: string | null;
  referrer: ReferrerSummary | null;
  changes: CodeChange[];
  entries: CommissionEntry[];
}

export type StaffKind = "BD" | "OTHER";

export interface StaffEntry {
  id: string;
  user_id: string;
  full_name: string | null;
  kind: StaffKind;
  // The staff member's admin login, if they have one: the guard keeps it off
  // their own customers, statements and bank account.
  admin_user_id: string | null;
  payroll_ref: string | null;
  left_at: string | null;
  created_by: string;
  created_at: string;
}

export interface CreateStaffRequest {
  user_id: string;
  kind: StaffKind;
  admin_user_id?: string | null;
  payroll_ref?: string | null;
}

// Only the fields sent change; an explicit null clears one. `kind` cannot
// change once the row exists.
export interface UpdateStaffRequest {
  payroll_ref?: string | null;
  left_at?: string | null;
  admin_user_id?: string | null;
}

export interface ReferralSettings {
  customer_codes_enabled: boolean;
  paused_from: string | null;
  pause_reason: string | null;
  min_notice_days: number;
  updated_by: string | null;
  updated_at: string;
}

export interface UpdateReferralSettingsRequest {
  customer_codes_enabled: boolean;
  paused_from?: string | null;
  pause_reason?: string | null;
  // A pause the regulator asks for may start sooner than the notice period.
  regulator_required?: boolean;
}

export interface RateVersion {
  id: string;
  effective_from: string;
  sme_first_bps: number;
  sme_repeat_bps: number;
  inv_new_bps: number;
  inv_reinvest_bps: number;
  inv_reinvest_months: number;
  created_by: string | null;
  created_at: string;
  in_force: boolean;
}

export interface CreateRateVersionRequest {
  effective_from: string;
  sme_first_bps: number;
  sme_repeat_bps: number;
  inv_new_bps: number;
  inv_reinvest_bps: number;
  inv_reinvest_months: number;
}

// ACCOUNT_CHANGED: approved on a bank account the referrer has since replaced;
// carry it so next month's statement pays the new one.
export type AdminStatementBlocker =
  | "NO_ACCOUNT"
  | "ACCOUNT_SUSPENDED"
  | "TAX_PENDING"
  | "ACCOUNT_CHANGED";

export interface StatementReferrer {
  user_id: string;
  full_name: string | null;
  is_staff: boolean;
  kind: StaffKind | null;
  left_at: string | null;
}

export interface AdminStatement {
  id: string;
  referrer: StatementReferrer;
  period_month: string;
  opening_balance_vnd: number;
  earned_vnd: number;
  deducted_vnd: number;
  held_vnd: number;
  closing_balance_vnd: number;
  status: StatementStatus;
  carry_reason: CarryReason | null;
  channel: PayoutChannel | null;
  payment_account_id: string | null;
  approved_by: string | null;
  approved_at: string | null;
  created_at: string;
  updated_at: string;
  // Worked out for DRAFT and APPROVED only.
  payable: boolean;
  blocker: AdminStatementBlocker | null;
  lines?: CommissionEntry[] | null;
}

export interface StatementFilters {
  period?: string;
  status?: StatementStatus;
  include?: "lines";
}

export type ReferralEvidencePurpose = "REFERRAL_PAYOUT" | "REFERRAL_REQUEST";

export interface ReferralEvidence {
  id: string;
  purpose: ReferralEvidencePurpose;
  content_type: string;
  size_bytes: number;
  original_filename: string | null;
  created_at: string;
}

export interface PayoutRequest {
  // Leave out: the server works out the 10% (0 for a BD on payroll). Sent,
  // it must match, or 422 PIT_MISMATCH.
  pit_withheld_vnd?: number | null;
  evidence_file_id: string;
  // ISO 8601 with a time zone.
  paid_at: string;
}

export interface Payout {
  id: string;
  statement_id: string;
  channel: PayoutChannel;
  payment_account_id: string;
  gross_vnd: number;
  pit_withheld_vnd: number;
  net_vnd: number;
  evidence_file_id: string;
  paid_at: string;
  paid_by: string;
  idempotency_key: string;
  created_at: string;
}

export interface PayrollLine {
  statement_id: string;
  user_id: string;
  full_name: string | null;
  payroll_ref: string | null;
  kind: string | null;
  gross_vnd: number;
  pit_withheld_vnd: number;
  net_vnd: number;
  bank_name: string;
  bank_bin: string | null;
  account_number: string;
  account_name: string;
  id_number: string | null;
  // A signed link to the ID card front, valid 15 minutes; null when the image
  // is not in storage.
  id_card_url: string | null;
  id_card_url_expires_at: string | null;
}

export interface PayrollExport {
  period: string;
  lines: PayrollLine[];
}

export interface GuardrailReport {
  period: string;
  disbursed_vnd: number;
  commission_earned_vnd: number;
  commission_bps: number;
  loans_formed: number;
  loans_with_entry: number;
  share_with_entry_bps: number;
  guardrail_bps: number;
  above_guardrail: boolean;
}

export const adminReferralsService = {
  getAttribution(userId: string) {
    return apiClient.get<AttributionView>(
      ADMIN_REFERRAL_ENDPOINTS.attribution(userId),
    );
  },

  listStaff() {
    return apiClient.get<StaffEntry[]>(ADMIN_REFERRAL_ENDPOINTS.staff);
  },

  // 409 ALREADY_STAFF, 409 ADMIN_ACCOUNT_ALREADY_LINKED,
  // 422 NOT_A_PERSONAL_ACCOUNT.
  createStaff(payload: CreateStaffRequest) {
    return apiClient.post<StaffEntry>(ADMIN_REFERRAL_ENDPOINTS.staff, payload);
  },

  // 403 OWN_STAFF_ENTRY: an admin cannot edit the row linked to themselves.
  updateStaff(staffId: string, payload: UpdateStaffRequest) {
    return apiClient.patch<StaffEntry>(
      ADMIN_REFERRAL_ENDPOINTS.staffEntry(staffId),
      payload,
    );
  },

  getSettings() {
    return apiClient.get<ReferralSettings>(ADMIN_REFERRAL_ENDPOINTS.settings);
  },

  // 409 AGREEMENT_NOT_FINAL, 422 PAUSE_IN_PAST, 422 PAUSE_REASON_REQUIRED.
  updateSettings(payload: UpdateReferralSettingsRequest) {
    return apiClient.put<ReferralSettings>(
      ADMIN_REFERRAL_ENDPOINTS.settings,
      payload,
    );
  },

  listRateVersions() {
    return apiClient.get<RateVersion[]>(ADMIN_REFERRAL_ENDPOINTS.rateVersions);
  },

  // 422 EFFECTIVE_FROM_NOT_FUTURE, 409 RATE_VERSION_EXISTS.
  createRateVersion(payload: CreateRateVersionRequest) {
    return apiClient.post<RateVersion>(
      ADMIN_REFERRAL_ENDPOINTS.rateVersions,
      payload,
    );
  },

  listStatements(filters: StatementFilters) {
    return apiClient.get<AdminStatement[]>(
      ADMIN_REFERRAL_ENDPOINTS.statements,
      { params: filters },
    );
  },

  // 409 INVALID_STATE, 409 NOT_PAYABLE, 403 REFERRER_CONFLICT (the admin, or
  // a personal account linked to them, is the referrer).
  approveStatement(statementId: string) {
    return apiClient.post<AdminStatement>(
      ADMIN_REFERRAL_ENDPOINTS.approve(statementId),
    );
  },

  carryStatement(statementId: string, reason: CarryReason) {
    return apiClient.post<AdminStatement>(
      ADMIN_REFERRAL_ENDPOINTS.carry(statementId),
      { reason },
    );
  },

  // 413 FILE_TOO_LARGE, 415 UNSUPPORTED_TYPE (PDF, PNG, JPEG or WEBP, 10 MB).
  uploadEvidence(file: File, purpose: ReferralEvidencePurpose) {
    const form = new FormData();
    form.append("purpose", purpose);
    form.append("file", file);
    return apiClient.post<ReferralEvidence>(
      ADMIN_REFERRAL_ENDPOINTS.evidence,
      form,
      { timeout: 60_000 },
    );
  },

  // 409 PAYEE_ACCOUNT_CHANGED, 422 PIT_MISMATCH, 422 EVIDENCE_INVALID,
  // 422 IDEMPOTENCY_KEY_REUSED. Replaying the same key returns the payout.
  recordPayout(
    statementId: string,
    payload: PayoutRequest,
    idempotencyKey: string,
  ) {
    return apiClient.post<Payout>(
      ADMIN_REFERRAL_ENDPOINTS.payout(statementId),
      payload,
      { headers: { "Idempotency-Key": idempotencyKey } },
    );
  },

  getPayrollExport(period: string) {
    return apiClient.get<PayrollExport>(
      ADMIN_REFERRAL_ENDPOINTS.payrollExport,
      { params: { period } },
    );
  },

  getReport(period: string) {
    return apiClient.get<GuardrailReport>(ADMIN_REFERRAL_ENDPOINTS.report, {
      params: { period },
    });
  },
};
