import { apiClient } from "@/lib/api-client";
import { confirming } from "@/lib/assistant-proposal";
import type { FundingWindow } from "@/services/funding.service";
import type { PaymentAccount } from "@/services/payment-accounts.service";
import { ADMIN_ENDPOINTS } from "@/lib/endpoints";

// NEAC is given 45 s server-side; this leaves room for the upload to it.
const NEAC_CHECK_TIMEOUT_MS = 60_000;

// Which table the BFF /admin/overview endpoint should return alongside stats.
export type AdminMode = "users" | "projects";

// Mirrors backend get_stats().
// The *_by_* maps only contain keys that exist in the DB — a bucket with zero
// rows is absent, not 0. Read defensively (map[key] ?? 0); never assume keys.
export interface AdminStats {
  total_users: number;
  total_projects: number;
  users_by_role: Record<string, number>;
  users_by_status: Record<string, number>;
  projects_by_status: Record<string, number>;
  // Members (never staff) by their latest BD call outcome, plus NOT_CALLED.
  // Optional: a backend that predates the call log omits it.
  users_by_call_outcome?: Record<string, number>;
  // The values name_check accepts. Optional: a backend that predates the name
  // check omits it, and the filter then stays hidden.
  name_check_filters?: string[];
}

// The values the users list can be filtered by (users.status, users.role). A
// member who has not chosen a role yet is counted and filtered as UNASSIGNED.
export const ADMIN_USER_STATUS_FILTERS = [
  "ACTIVE",
  "PENDING_KYC",
  "SUSPENDED",
  "REJECTED",
  "CLOSED",
] as const;
export const ADMIN_USER_ROLE_FILTERS = [
  "SME",
  "INVESTOR",
  "UNASSIGNED",
  "ADMIN",
  "SYSTEM_ADMIN",
] as const;

// Why a member's name is worth checking (backend app/admin/name_check). It
// flags a name for a person to look at; it does not say the account is fake.
export const NAME_CHECK_REASONS = [
  "TOO_SHORT",
  "TEST_WORD",
  "RANDOM_TYPING",
  "OFFENSIVE",
  "NUMBER_OR_CONTACT",
  "IMPERSONATION",
  "DIFFERS_FROM_ID",
] as const;
export type NameCheckReason = (typeof NAME_CHECK_REASONS)[number];

// The users-table name filter: any reason, or one of them.
export const NAME_CHECK_ANY = "ANY" as const;
export type NameCheckFilter = NameCheckReason | typeof NAME_CHECK_ANY;
export const NAME_CHECK_FILTERS: readonly NameCheckFilter[] = [
  NAME_CHECK_ANY,
  ...NAME_CHECK_REASONS,
];

// How a BD call went (backend app/admin/bd_calls). The order is the order the
// log dialog offers them in.
export const BD_CALL_OUTCOMES = [
  "INTERESTED",
  "CALL_BACK",
  "NOT_INTERESTED",
  "ALREADY_ACTIVE",
  "NO_ANSWER",
  "WRONG_NUMBER",
  "DO_NOT_CALL",
] as const;
export type BdCallOutcome = (typeof BD_CALL_OUTCOMES)[number];

// The users-table call filter: an outcome, or members never called.
export const BD_CALL_NOT_CALLED = "NOT_CALLED" as const;
export type BdCallFilter = BdCallOutcome | typeof BD_CALL_NOT_CALLED;
// The filter's options, in the order the toolbar lists them.
export const BD_CALL_FILTERS: readonly BdCallFilter[] = [
  BD_CALL_NOT_CALLED,
  ...BD_CALL_OUTCOMES,
];

// The users-table order. joined: newest sign-up first (the default).
// next_to_call: never called first, then the longest since the last call
// (do-not-call / wrong-number members and staff last). recently_called: the
// latest call first.
export const ADMIN_USER_SORTS = [
  "joined",
  "next_to_call",
  "recently_called",
] as const;
export type AdminUserSort = (typeof ADMIN_USER_SORTS)[number];

// Mirrors the note limit the backend enforces after trimming.
export const BD_CALL_NOTE_MAX_LENGTH = 500;

// One logged call (AdminBdCallOut). `caller` is null once the staff account
// that logged it was deleted.
export interface AdminBdCall {
  id: string;
  user_id: string;
  outcome: BdCallOutcome;
  note: string | null;
  called_at: string;
  caller: { id: string; full_name: string | null; email: string | null } | null;
}

export interface AdminBdCallPayload {
  outcome: BdCallOutcome;
  note?: string | null;
}

// A row in the users table (mode=users).
// Whether a user accepted the current Terms & Services and data consent
// (backend app/consent). NOT_APPLICABLE: admins, who are never asked.
export type AdminConsentState = "ACCEPTED" | "REQUIRED" | "NOT_APPLICABLE";

export interface AdminUserRow {
  id: string;
  email: string;
  full_name: string;
  role: string;
  status: string;
  email_verified?: boolean;
  avatar_url?: string | null;
  created_at?: string | null;
  // The account's mobile (+84…) and when a one-time code proved it (null:
  // not yet). SMEs and investors must prove one; admins are exempt. Optional:
  // a backend that predates them omits both.
  phone?: string | null;
  phone_verified_at?: string | null;
  // Optional: a backend that predates consent omits them.
  consent_status?: AdminConsentState;
  consent_accepted_at?: string | null;
  // The latest BD call (null / 0: never called). Optional: a backend that
  // predates the call log omits all three.
  last_call_outcome?: BdCallOutcome | null;
  last_called_at?: string | null;
  call_count?: number;
  // Why this name is worth checking; empty for an ordinary name and for staff.
  // Optional: a backend that predates the name check omits it.
  name_check_reasons?: string[];
}

// One acceptance record, as stored (user_consents).
export interface AdminConsentRecord {
  id: string;
  version: string;
  // {"TERMS": true, "DATA_PROCESSING": true, "DATA_SHARING_TPV": true}
  consents: Record<string, boolean>;
  verified_by: string;
  ip_address: string | null;
  user_agent: string | null;
  created_at: string;
}

export interface AdminUserConsent {
  status: AdminConsentState;
  current_version: string;
  accepted_at: string | null;
  // Newest first, older Terms versions included.
  records: AdminConsentRecord[];
}

// A row in the projects table (mode=projects).
export interface AdminProjectRow {
  id: string;
  legal_name: string;
  industry: string;
  status: string;
  created_at?: string | null;
}

export type AdminTableRow = AdminUserRow | AdminProjectRow;

// Paginated table envelope. `items` holds the rows; the rest drives paging.
export interface AdminTable<T = AdminTableRow> {
  items: T[];
  total: number;
  page: number;
  page_size: number;
}

// One-shot BFF payload: stats + whichever table was requested.
export interface AdminOverview {
  stats: AdminStats;
  mode: AdminMode;
  table: AdminTable;
}

export interface AdminOverviewParams {
  mode?: AdminMode;
  page?: number;
  page_size?: number;
  search?: string | null;
  status?: string | null;
  role?: string | null;
  industry?: string | null;
  // users mode only.
  call_outcome?: BdCallFilter | null;
  name_check?: NameCheckFilter | null;
  sort?: AdminUserSort | null;
}

// A resolved user reference on an audit log (ActorOut on the backend).
export interface AuditUserRef {
  id: string;
  full_name: string;
  email: string;
}

// Mirrors backend AuditLogOut.
export interface AuditLog {
  id: string;
  entity_type: string;
  entity_id: string | null;
  action: string;
  actor_id: string | null;
  // Who performed the action.
  actor: AuditUserRef | null;
  // The subject user — only populated when entity_type === "USER".
  entity_user: AuditUserRef | null;
  before_state: Record<string, unknown> | null;
  after_state: Record<string, unknown> | null;
  ip_address: string | null;
  created_at: string | null;
}

export interface AuditLogParams {
  entity_type?: string | null;
  entity_id?: string | null;
  actor_id?: string | null;
  // ISO timestamps for the backend's created_after / created_before filters.
  created_after?: string | null;
  created_before?: string | null;
  limit?: number;
}

// Mirrors backend MaintenanceState.
export interface MaintenanceState {
  enabled: boolean;
  message: string | null;
  updated_at?: string | null;
  updated_by?: string | null;
}

// Body for PUT /admin/system/maintenance (MaintenanceUpdate).
export interface MaintenanceUpdate {
  enabled: boolean;
  message?: string | null;
}

// --- Project preview: the two-approval gate ------------------------------- //
//
// A funding request needs BOTH the verification engine's approval (GVerify KYB,
// plus a locked score run) and an operator's. The preview shows both so it is
// clear WHY an application has not moved.

/** What an operator can decide. There is no way back to PENDING. */
export type AdminDecision = "APPROVED" | "REJECTED";

/** PENDING until someone decides; server-side CHECK constraint enforces it. */
export type AdminApproval = "PENDING" | AdminDecision;

// The engine's half. `status` is the provider's own verdict — MANUAL_REVIEW is
// the only one an operator may resolve.
export interface AdminKybVerification {
  id: string;
  status: string;
  is_approved: boolean;
  rejection_reason: string | null;
  business_name: string | null;
  tax_code: string | null;
  updated_at: string | null;
}

// --- KYC manual review ------------------------------------------------------ //
//
// The GVerify KYC engine parks an investor's attempt when the face match would
// approve but another account already holds an APPROVED KYC with the same ID
// number. Face match can't tell a real selfie from the card's own portrait, so
// an operator compares the two accounts and decides.

export type AdminKycStatus =
  "MANUAL_REVIEW" | "APPROVED" | "REJECTED" | "FAILED";

/** The review lists' filter: one status, or ALL (in review, approved and
 *  rejected together, the ones needing action first). */
export type AdminReviewFilter = AdminKycStatus | "ALL";

export interface AdminReviewListParams {
  status: AdminReviewFilter;
  page: number;
  page_size: number;
}

/** The three images an attempt stores, in the order a reviewer reads them. */
export const KYC_IMAGE_NAMES = ["id_front", "id_back", "portrait"] as const;
export type AdminKycImageName = (typeof KYC_IMAGE_NAMES)[number];

export interface AdminKycAccountRef {
  id: string;
  email: string;
  full_name: string | null;
  status: string;
  created_at: string | null;
}

/** Another account already APPROVED with the same ID number. */
export interface AdminKycConflict {
  verification_id: string;
  user: AdminKycAccountRef;
  /** What OCR read on THAT account's card. */
  full_name: string | null;
  date_of_birth: string | null;
  approved_at: string | null;
}

export interface AdminKycVerification {
  id: string;
  status: AdminKycStatus | string;
  is_approved: boolean;
  /** What the investor sees. Never the operator's note. */
  rejection_reason: string | null;
  person_number: string | null;
  /** Name and date of birth as OCR read them on this card. */
  full_name: string | null;
  date_of_birth: string | null;
  /** 0-1 similarity; the verdict itself is the provider's, not a threshold. */
  face_match_score: number | null;
  created_at: string | null;
  user: AdminKycAccountRef;
  /** Recomputed on every read. Empty means nothing conflicts any more. */
  conflicts: AdminKycConflict[];
  /**
   * False when the attempt was submitted in manual verification mode: no OCR
   * or face match ran, so the ID details are empty until the reviewer types
   * them from the card (required to approve).
   */
  provider_checked: boolean;
  /**
   * False while the attempt has no ID number yet (manual mode, before reviewer
   * types it): conflicts is empty because nothing was compared yet, not because
   * the ID is clear.
   */
  conflicts_evaluated?: boolean;
}

/** Approving a manual-mode attempt needs the details read off the card. */
export interface AdminKycResolvePayload extends AdminDecisionPayload {
  person_number?: string | null;
  full_name?: string | null;
  date_of_birth?: string | null;
  acknowledged_conflict_ids?: string[];
}

// How KYC/KYB submissions are decided: by the verification provider, or —
// while it is unavailable — by an admin reviewing the stored documents.
export type VerificationMode = "AUTOMATIC" | "MANUAL";

export interface VerificationModeState {
  mode: VerificationMode;
  updated_at: string | null;
  updated_by: string | null;
}

// One KYB attempt as the review queue shows it. kyc_* is the SME's own
// approved identity check, for confirming that person is a legal
// representative on the certificate.
export interface AdminKybReview {
  id: string;
  status: AdminKycStatus | string;
  is_approved: boolean;
  /** What the SME sees. On a rejection it is the reviewer's note. */
  rejection_reason: string | null;
  document_type: string;
  tax_code: string | null;
  license_code: string | null;
  business_name: string | null;
  business_type: string | null;
  company_address: string | null;
  /** False for a manual-mode attempt: no OCR, no registry check. */
  provider_checked: boolean;
  created_at: string | null;
  updated_at: string | null;
  user: AdminKycAccountRef;
  kyc_full_name: string | null;
  kyc_person_number: string | null;
  projects: string[];
}

/** Approving a manual-mode attempt needs the details from the certificate. */
export interface AdminKybResolvePayload extends AdminDecisionPayload {
  business_name?: string | null;
  tax_code?: string | null;
  /**
   * What the SME's contracts print for its legal representative and head
   * office (AM-E17). A provider read fills them from the certificate; on a
   * manual attempt staff type them. Optional, never blank when sent, and a
   * position needs a name.
   */
  legal_representative_name?: string | null;
  legal_representative_position?: string | null;
  company_address?: string | null;
}

/** The resolved attempt, plus what the contracts would still print blank. */
export interface AdminKybResolveResult extends AdminKybVerification {
  /** e.g. ["LEGAL_REPRESENTATIVE", "COMPANY_ADDRESS"]; empty on a rejection. */
  missing_signing_details?: string[];
}

export interface AdminKybCertificateUrl {
  url: string;
  /** Seconds the URL stays valid — 600. */
  expires_in: number;
  content_type: string;
}

export interface AdminKycImageUrl {
  url: string;
  /** Seconds the URL stays valid — 600. */
  expires_in: number;
  content_type: string;
}

// One file the SME uploaded on the loan-application wizard. Metadata only —
// there is no download endpoint yet, so the panel shows WHAT was supplied
// rather than pretending to offer the file.
export interface AdminApplicationDocument {
  id: string;
  // Backend document_type: legal_charter | business_registration |
  // e_invoice_data | cic_report. Rendered through an i18n lookup.
  document_type: string;
  original_filename: string;
  content_type: string | null;
  file_size_bytes: number | null;
  // PENDING = presigned but never confirmed in storage; UPLOADED = HEAD-checked.
  status: string;
  uploaded_at: string | null;
  /**
   * Only on the SME's signed Service Agreement (sme_service_agreement): the
   * newest NEAC check, or null until staff have checked it once. Optional:
   * other document types and older responses omit it.
   */
  signature_check?: AdminSignatureCheck | null;
}

// A signed listing document (the SME Service Agreement or the Standing Offer,
// both signed after approval), checked with NEAC (neac.gov.vn), the national
// e-signature authority. Separate answers: NEAC's own verdict on the
// signature, whether the file is this application's document, whether its
// numbers are the approved ones (check code), whether the signer's tax code is
// the company's, and on the Standing Offer the Personal Guarantor's own
// signature. Checked when the SME uploads it; staff can check again.
// Spec: backend app/loans/agreement/neac_check.py.
export interface AdminSignatureCheck {
  /**
   * VERIFIED: NEAC accepts the signature. INVALID: NEAC found a signature and
   * does not accept it (see `problems`). NO_SIGNATURE: NEAC found none.
   * UNAVAILABLE: NEAC could not be reached, check again later.
   */
  status: "VERIFIED" | "INVALID" | "NO_SIGNATURE" | "UNAVAILABLE";
  checked_at: string;
  /** The PDF carries this application's reference and the agreement version. */
  right_document: boolean;
  /** As the agreement prints it: the application id's first block. */
  application_ref: string;
  agreement_version: string;
  /** The signer's tax code (MST) on the certificate is the company's. */
  signer_matches: boolean;
  name_matches: boolean;
  expected_tax_code: string | null;
  expected_name: string | null;
  /** KYB: the approved business verification. PROJECT: the tax ID typed on the project. */
  expected_source: "KYB" | "PROJECT";
  signer_name: string | null;
  /** As the certificate carries it, e.g. "MST:0312345678". */
  signer_id: string | null;
  issuer_name: string | null;
  /** NEAC's own wording, Vietnamese. */
  signed_time: string | null;
  certificate_validity: string | null;
  ocsp: string | null;
  crl: string | null;
  /** NEAC's reasons, Vietnamese, as it states them. Empty when it accepts. */
  problems: string[];
  neac_message: string | null;
  /** sme_service_agreement | sme_standing_offer (absent on older checks). */
  document_type?: string | null;
  /**
   * The copy carries the check code the document would carry today: the
   * approved terms, assessment and parties' details are what was signed.
   * null: the copy has no check code (signed before codes were printed).
   */
  terms_match?: boolean | null;
  check_code?: string | null;
  /** The Standing Offer: the Personal Guarantor signs too. */
  guarantor_required?: boolean;
  /** A separate valid signature by the guarantor (their eKYC ID). */
  guarantor_matches?: boolean | null;
  guarantor_expected_id?: string | null;
  guarantor_expected_name?: string | null;
  /** As the guarantor's certificate carries it. */
  guarantor_name?: string | null;
  guarantor_id?: string | null;
  guarantor_name_matches?: boolean;
  guarantor_problems?: string[];
}

// What the grading engine produced. `status` is the run's lifecycle
// (RUNNING | READY | LOCKED | FAILED); `decision` is the grading OUTCOME
// (APPROVED | REVIEW | REJECT | INSUFFICIENT_DATA | AI_PENDING). They are not
// the same thing — a LOCKED run that decided REVIEW is not an approval.
export interface AdminScoreRun {
  id: string;
  status: string;
  decision: string | null;
  /** 0-100 internal assessment, full precision. */
  final_grade: number | null;
  /** All-in annual rate the score implies, capped at the 20% ceiling. */
  interest_rate_pct: number | null;
  engine_version: string | null;
  params_version: string | null;
  created_at: string | null;
  /**
   * On an INSUFFICIENT_DATA run: the grading inputs still missing now (e.g.
   * "kyc_aml_passed"), so the panel can say why there is no score. Optional:
   * older responses omit it.
   */
  missing_inputs?: string[];
}

export interface AdminLoanApplication {
  id: string;
  // Integer VND. The column is Numeric(20, 0) and the API serialises it as an
  // int for that reason — do not coerce it through a float.
  requested_amount: number;
  purpose: string | null;
  repayment_preference: string | null;
  status: string;
  admin_approval: AdminApproval;
  submitted_at: string | null;
  decided_at: string | null;
  decision_note: string | null;
  created_at: string | null;
  documents: AdminApplicationDocument[];
  /** Null until the engine has run — no run means no opinion, not a zero. */
  score_run: AdminScoreRun | null;
  /**
   * Required documents not on file (document_type keys, wizard order). The
   * API refuses an approval while any is listed. Optional: older responses
   * omit it.
   */
  missing_documents?: string[];
}

export interface AdminProjectDetail {
  id: string;
  is_demo?: boolean;
  legal_name: string;
  tax_id: string | null;
  industry: string | null;
  status: string;
  // The raw JSONB the SME filled in on the project application — no
  // server-side schema, so it is read defensively where rendered.
  address: Record<string, unknown> | null;
  incorporation_date: string | null;
  created_at: string | null;
  applications: AdminLoanApplication[];
  kyb: AdminKybVerification | null;
  // Optional: a backend that predates the field omits it.
  owner?: AdminProjectOwner | null;
  // The latest funding window (live or ended); null if it never opened one.
  funding_window?: FundingWindow | null;
}

// The account that owns the company, with its latest personal KYC attempt
// (null when it never started one).
export interface AdminProjectOwner {
  id: string;
  email: string;
  full_name: string | null;
  phone: string | null;
  role: string | null;
  status: string;
  created_at: string | null;
  kyc_verification_id: string | null;
  kyc_status: string | null;
}

// Account statuses. Only SUSPENDED denies — the backend rejects a suspended
// account on every request AND at login. PENDING_KYC is a normal onboarding
// state and stays permissive.
export type AdminUserStatus = "ACTIVE" | "PENDING_KYC" | "SUSPENDED";

export interface AdminUserDetail {
  id: string;
  email: string;
  full_name: string | null;
  role: string | null;
  status: AdminUserStatus;
  email_verified: boolean;
  created_at: string | null;
}

export interface AdminUserProjectRef {
  id: string;
  legal_name: string;
  tax_id: string | null; // Company tax code
  industry: string | null;
  status: string; // e.g. "ACTIVE"
  ownership_role: string; // e.g. "OWNER"
  employee_count: number | null; // Headcount
  applications_count: number; // Total loan applications submitted
  total_requested_amount: number; // Total VND requested (integer)
  created_at: string | null;
  updated_at: string | null; // Last company update
}

export interface AdminUserInvestmentSummary {
  orders_count: number;
  orders_amount: number; // Integer VND
  holdings_count: number;
  holdings_principal: number; // Integer VND
}

export interface AdminUserFullDetail {
  // Base Identity & Account
  id: string;
  email: string;
  full_name: string | null;
  role: "SME" | "INVESTOR" | "ADMIN" | "SYSTEM_ADMIN" | null;
  status: "ACTIVE" | "PENDING_KYC" | "SUSPENDED";
  email_verified: boolean;
  created_at: string | null;
  updated_at: string | null;
  // Profile Details
  phone: string | null;
  bio: string | null;
  avatar_key: string | null; // R2/S3 object key for avatar
  email_signature: string | null; // Custom email footer signature
  onboarding_tour_completed_at: string | null;
  // Password & Security Posture
  has_password: boolean; // true if password set; false for Google OAuth / invitees
  signin_alerts_enabled: boolean;
  totp_enabled: boolean;
  totp_confirmed_at: string | null; // When 2FA was confirmed
  unused_recovery_codes_count: number; // Number of unused backup codes remaining
  passkeys_count: number; // Registered WebAuthn / passkey count
  active_sessions_count: number; // Active non-expired refresh tokens
  last_sign_in_at: string | null; // Timestamp of most recent activity
  // Verification & Banking Insight
  kyc_status: "APPROVED" | "REJECTED" | "MANUAL_REVIEW" | "PENDING" | null; // Latest eKYC result
  linked_accounts_count: number; // Mock linked_accounts table (app/banking); not shown any more
  // Bank accounts the user saved on their profile, oldest first, in full.
  // Optional: an older backend does not send it.
  payment_accounts?: AdminPaymentAccount[];
  // Associated Entities
  projects: AdminUserProjectRef[];
  investments: AdminUserInvestmentSummary;
  // Terms & Services and data consent. Optional: an older backend omits it.
  consent?: AdminUserConsent | null;
}

export interface AdminUserStatusPayload {
  status: AdminUserStatus;
  note?: string | null;
}

// The roles PATCH /admin/users/{id}/role accepts. INVESTOR and SME are only
// ever demotion targets for an admin account; members pick those themselves.
export type AdminAssignableRole = "ADMIN" | "SYSTEM_ADMIN" | "INVESTOR" | "SME";

export interface AdminUserRolePayload {
  role: AdminAssignableRole;
  note?: string | null; // at most 500 characters, recorded in the audit log
}

// No role and no password on purpose: the endpoint only ever creates ADMIN
// accounts, and the invitee chooses their own password from the emailed link.
export interface AdminInvitePayload {
  email: string;
  full_name: string;
}

export interface AdminDocumentUrl {
  url: string;
  /** Seconds the URL stays valid — 600. */
  expires_in: number;
  content_type: string | null;
  original_filename: string;
}

export interface AdminDecisionPayload {
  decision: AdminDecision;
  note?: string | null;
}

// A saved bank account as an admin reviews it (GET /admin/payment-accounts):
// whose it is, in full, and who decided it. approved_by_email is null while it
// is PENDING, and for accounts approved on save while there was no review.
export interface AdminPaymentAccount extends PaymentAccount {
  user_id: string;
  user_email: string;
  user_full_name: string | null;
  approved_by_email: string | null;
}

export type AdminPaymentAccountFilter =
  "PENDING" | "APPROVED" | "REJECTED" | "ALL";

export const adminService = {
  getOverview(params: AdminOverviewParams = {}) {
    return apiClient.get<AdminOverview>(ADMIN_ENDPOINTS.overview, { params });
  },

  // Admin only. One company, its funding requests, and the owner's latest KYB.
  getProjectDetail(projectId: string) {
    return apiClient.get<AdminProjectDetail>(
      ADMIN_ENDPOINTS.projectDetail(projectId),
    );
  },

  // Admin only. Opens a live project for investment; the live window when it
  // is already open. 4xx with an X-Error-Code saying why it cannot open.
  setProjectDemo(projectId: string, isDemo: boolean) {
    return apiClient.patch<{ is_demo: boolean }>(
      ADMIN_ENDPOINTS.projectDemo(projectId),
      { is_demo: isDemo },
    );
  },

  openProjectForFunding(projectId: string) {
    return apiClient.post<FundingWindow>(
      ADMIN_ENDPOINTS.projectFundingWindow(projectId),
    );
  },

  // Admin only. Settles a KYB attempt the engine parked in MANUAL_REVIEW;
  // 409 if it was already decided by the provider.
  resolveKybVerification(verificationId: string, body: AdminKybResolvePayload) {
    return apiClient.post<AdminKybResolveResult>(
      ADMIN_ENDPOINTS.resolveKybVerification(verificationId),
      body,
    );
  },

  // Admin only. One page of KYC attempts: those needing action first and
  // oldest first (the queue order), decided ones after, newest first.
  getKycVerifications(params: AdminReviewListParams) {
    return apiClient.get<AdminTable<AdminKycVerification>>(
      ADMIN_ENDPOINTS.kycVerifications,
      { params },
    );
  },

  getKycVerification(verificationId: string) {
    return apiClient.get<AdminKycVerification>(
      ADMIN_ENDPOINTS.kycVerification(verificationId),
    );
  },

  // Fetched per image while the review panel is open; 404 when storage was
  // down at the time and nothing was kept.
  getKycImageUrl(verificationId: string, name: AdminKycImageName) {
    return apiClient.get<AdminKycImageUrl>(
      ADMIN_ENDPOINTS.kycImage(verificationId, name),
    );
  },

  // Admin only. 400 when approving without a note (it overrides a fraud
  // signal), 403 on your own attempt, 409 if it is no longer parked.
  resolveKycVerification(verificationId: string, body: AdminKycResolvePayload) {
    return apiClient.post<AdminKycVerification>(
      ADMIN_ENDPOINTS.resolveKycVerification(verificationId),
      body,
    );
  },

  // Admin only. One page of KYB attempts, in the same order as KYC.
  getKybVerifications(params: AdminReviewListParams) {
    return apiClient.get<AdminTable<AdminKybReview>>(
      ADMIN_ENDPOINTS.kybVerifications,
      { params },
    );
  },

  getKybVerification(verificationId: string) {
    return apiClient.get<AdminKybReview>(
      ADMIN_ENDPOINTS.kybVerification(verificationId),
    );
  },

  // Fetched only while the review panel is open: the URL expires in 10 min.
  getKybCertificateUrl(verificationId: string) {
    return apiClient.get<AdminKybCertificateUrl>(
      ADMIN_ENDPOINTS.kybCertificate(verificationId),
    );
  },

  // SYSTEM_ADMIN only.
  getVerificationModeAdmin() {
    return apiClient.get<VerificationModeState>(
      ADMIN_ENDPOINTS.verificationModeAdmin,
    );
  },

  // SYSTEM_ADMIN only. MANUAL stops every call to the verification provider.
  setVerificationMode(mode: VerificationMode) {
    return apiClient.put<VerificationModeState>(
      ADMIN_ENDPOINTS.setVerificationMode,
      { mode },
    );
  },

  // Admin only. The operator half of the gate; 409 if already decided.
  decideApplication(applicationId: string, body: AdminDecisionPayload) {
    return apiClient.post<AdminLoanApplication>(
      ADMIN_ENDPOINTS.applicationDecision(applicationId),
      body,
    );
  },

  // Admin only. Two server-side guards beyond the role check: nobody may
  // change their own status (self-suspension is unrecoverable), and only a
  // SYSTEM_ADMIN may act on an admin-level account.
  setUserStatus(
    userId: string,
    body: AdminUserStatusPayload,
    proposalId?: string,
  ) {
    return apiClient.patch<AdminUserDetail>(
      ADMIN_ENDPOINTS.userStatus(userId),
      body,
      confirming(proposalId),
    );
  },

  // ADMIN may promote a member to ADMIN; only a SYSTEM_ADMIN may grant
  // SYSTEM_ADMIN or change an admin account's role. Never your own role. A
  // member with a project in progress or money in a live round is refused
  // (409 ROLE_CHANGE_OPEN_PROJECT / ROLE_CHANGE_LIVE_INVESTMENT). Every change
  // is audited and signs the account out everywhere.
  changeUserRole(userId: string, body: AdminUserRolePayload) {
    return apiClient.patch<AdminUserDetail>(
      ADMIN_ENDPOINTS.userRole(userId),
      body,
    );
  },
  getUserCalls(userId: string) {
    return apiClient.get<AdminBdCall[]>(ADMIN_ENDPOINTS.userCalls(userId));
  },
  logUserCall(userId: string, body: AdminBdCallPayload, proposalId?: string) {
    return apiClient.post<AdminBdCall>(
      ADMIN_ENDPOINTS.userCalls(userId),
      body,
      confirming(proposalId),
    );
  },

  // Admin only. The bank-account review queue, oldest first; PENDING by
  // default. Reads are logged server-side (full account numbers).
  listPaymentAccounts(status: AdminPaymentAccountFilter) {
    return apiClient.get<AdminPaymentAccount[]>(
      ADMIN_ENDPOINTS.paymentAccounts,
      { params: { status } },
    );
  },

  // Admin only. Approve or reject a saved bank account; a rejection needs a
  // note (422 REASON_REQUIRED), and a decision is final (409 ALREADY_DECIDED).
  // Recorded in the audit log with the deciding admin.
  decidePaymentAccount(id: string, body: AdminDecisionPayload) {
    return apiClient.post<AdminPaymentAccount>(
      ADMIN_ENDPOINTS.paymentAccountDecision(id),
      body,
    );
  },

  // Admin only — full account detail including security, projects, and investments.
  getUserDetail(userId: string) {
    return apiClient.get<AdminUserFullDetail>(
      ADMIN_ENDPOINTS.userDetail(userId),
    );
  },

  // SYSTEM_ADMIN only (403 otherwise). 409 when the email already has an
  // account — an existing member is never silently promoted to admin.
  inviteAdmin(body: AdminInvitePayload) {
    return apiClient.post<AdminUserDetail>(ADMIN_ENDPOINTS.inviteAdmin, body);
  },

  // Admin only. Fetched on demand when a document is opened, never up front:
  // the URL expires in 10 minutes, so one minted with the list would often be
  // dead by the time anyone clicked it.
  getDocumentUrl(documentId: string) {
    return apiClient.get<AdminDocumentUrl>(
      ADMIN_ENDPOINTS.documentUrl(documentId),
    );
  },

  // Admin only. Sends the stored signed Service Agreement to NEAC and records
  // the verdict (it is what the panel shows from then on). NEAC can take up to
  // 45 s to answer, longer than the client's default timeout.
  checkDocumentSignature(documentId: string) {
    return apiClient.post<AdminSignatureCheck>(
      ADMIN_ENDPOINTS.documentNeacCheck(documentId),
      undefined,
      { timeout: NEAC_CHECK_TIMEOUT_MS },
    );
  },

  // Admin only — returns a flat list (not paginated), newest first.
  getAuditLogs(params: AuditLogParams = {}) {
    return apiClient.get<AuditLog[]>(ADMIN_ENDPOINTS.auditLogs, { params });
  },

  // System-admin only.
  getMaintenance() {
    return apiClient.get<MaintenanceState>(ADMIN_ENDPOINTS.maintenance);
  },

  setMaintenance(body: MaintenanceUpdate) {
    return apiClient.put<MaintenanceState>(ADMIN_ENDPOINTS.maintenance, body);
  },
};
