/**
 * Stub FastAPI backend for the E2E suite.
 *
 * WHY THIS EXISTS
 * The frontend's auth model is httpOnly cookies proxied to a FastAPI backend,
 * and `proxy.ts` makes its own SERVER-SIDE fetches to /users/me,
 * /system/maintenance and the /gverify status endpoints before it will
 * render a gated page.
 * Playwright's `page.route()` can only intercept requests the BROWSER makes, so
 * it cannot fake those — meaning route gating is untestable with request
 * interception alone.
 *
 * Running the real backend in CI instead would mean Postgres, Alembic, R2,
 * SMTP and the GVerify partner APIs. So the suite points `API_URL` at
 * this process: a dependency-free HTTP server that answers the handful of
 * endpoints the frontend actually reads, keyed off the `access_token` cookie.
 *
 * WHAT IT IS NOT
 * Not a mock of backend BEHAVIOUR and not a contract test. It asserts nothing
 * about the real API. If an endpoint's shape changes, this file has to be
 * updated by hand — the same caveat as lib/constants/industries.ts mirroring
 * the grading YAML. It exists so the suite can test the FRONTEND: routing,
 * gating, rendering, i18n and layout.
 *
 * Run: bun e2e/stub-api/server.ts   (PORT defaults to 8100)
 */

import { createServer, type IncomingMessage, type ServerResponse } from "http";

import {
  STUB_ADMIN_STATS,
  STUB_ADMIN_USERS,
  STUB_AGREEMENT_CODE,
  STUB_AGREEMENT_PHONE,
  STUB_AUDIT_LOGS,
  STUB_KYC_REVIEWS,
  STUB_PASSWORD,
  STUB_ADMIN_ONLY_PROJECT,
  STUB_ADMIN_COMPLETE_PROJECT,
  STUB_ADMIN_GATE_PROJECTS,
  STUB_BLOG_MEDIA,
  STUB_BLOG_POSTS,
  STUB_PUBLIC_PROJECTS,
  STUB_USERS,
  projectsFor,
  userKeyForEmail,
  type StubUserKey,
} from "./fixtures";
import { slugify } from "../../lib/blog/slug";
import { handleReferrals } from "./referrals";

const PORT = Number(process.env.PORT ?? 8100);

// A few rows of the backend's NAPAS bank list (app/direct_transfer/data/vn_banks.json).
const STUB_BANKS = [
  {
    bin: "970407",
    code: "TCB",
    short_name: "Techcombank",
    name: "Ngân hàng TMCP Kỹ thương Việt Nam",
    kind: "BANK",
    popular: true,
    vietqr: true,
  },
  {
    bin: "970422",
    code: "MB",
    short_name: "MBBank",
    name: "Ngân hàng TMCP Quân đội",
    kind: "BANK",
    popular: true,
    vietqr: true,
  },
  {
    bin: "970425",
    code: "ABB",
    short_name: "ABBANK",
    name: "Ngân hàng TMCP An Bình",
    kind: "BANK",
    popular: false,
    vietqr: true,
  },
];

/**
 * 2FA state, in memory and per stub user.
 *
 * The one place this stub keeps mutable state, because the feature is a state
 * machine — off, mid-enrolment, on — and a stateless stub could not tell the
 * three apart. Reset per process, and the stub is never reused between runs
 * (playwright.config.ts sets reuseExistingServer: false for exactly this kind
 * of reason).
 *
 * `STUB_TOTP_CODE` stands in for a real authenticator: the frontend cannot
 * compute an RFC 6238 code, and wiring a TOTP library into the test suite would
 * be testing pyotp rather than the UI.
 */
const STUB_TOTP_CODE = "123456";
const STUB_RECOVERY_CODE = "RECOVERY01";
const twoFactor = new Map<
  string,
  { enabled: boolean; pendingSecret: string | null; recoveryRemaining: number }
>();

/**
 * Admin project preview state: one KYB attempt and one funding request per
 * stub project, both decidable.
 *
 * Mutable for the same reason the 2FA map is — the panel exists to record a
 * DECISION, and a fixture that is permanently PENDING (or permanently
 * approved) cannot exercise the transition. Built lazily so each project the
 * suite opens gets its own records rather than sharing one.
 */
interface StubAdminApplication {
  id: string;
  requested_amount: number;
  purpose: string | null;
  repayment_preference: string | null;
  status: string;
  admin_approval: string;
  submitted_at: string | null;
  decided_at: string | null;
  decision_note: string | null;
  created_at: string | null;
  documents: Array<{
    id: string;
    document_type: string;
    original_filename: string;
    content_type: string | null;
    file_size_bytes: number | null;
    status: string;
    uploaded_at: string | null;
  }>;
}

interface StubAdminKyb {
  id: string;
  status: string;
  is_approved: boolean;
  rejection_reason: string | null;
  business_name: string | null;
  tax_code: string | null;
  updated_at: string | null;
}

const adminApplications = new Map<string, StubAdminApplication>();
const adminKybAttempts = new Map<string, StubAdminKyb>();
// Admin KYC review rows, keyed by attempt id. Deep-copied so a settled row
// never mutates the exported fixture a spec compares against.
const kycReviews = new Map<
  string,
  Record<string, unknown> & { status: string }
>(STUB_KYC_REVIEWS.map((row) => [row.id, structuredClone(row)]));
// A 1x1 PNG: enough for <img> to load, so the tile renders its image state.
const STUB_KYC_IMAGE_URL =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";
const adminProjectSeeded = new Set<string>();

/** Status changes made during a run, keyed by stub user id. */
const adminUserStatuses = new Map<string, string>();

/**
 * Bank-account review decisions made during a run, keyed by stub_scope and
 * account id (verificationScope) so one test's approval never leaks into
 * another's queue.
 */
const paymentAccountDecisions = new Map<
  string,
  {
    status: "APPROVED" | "REJECTED";
    note: string | null;
    by: string;
    at: string;
  }
>();

/**
 * Investors' tickets on funding windows, keyed by stub_scope and account
 * (verificationScope): a reservation made in one test is never another test's
 * "you have reserved".
 */
const fundingTickets = new Map<
  string,
  {
    id: string;
    window_id: string;
    status: "SIGNED";
    amount_vnd: number;
    reference_code: string;
    hold_expires_at: string;
    signed_at: string;
    attested_at: null;
  }[]
>();

/** Must match services/funding.service.ts and the backend's constant. */
const STUB_TERMS_VERSION = "2026-10-30";

/** The backend's Investor Service Agreement VERSION (printed on the PDF). */
const STUB_AGREEMENT_VERSION = "investor-agreement-v0.3.1";

/**
 * The Investor Service Agreement each investor (by stub_scope and account)
 * confirmed with a one-time code at their first commitment. A test starts
 * from a returning investor, who confirmed it before, by setting the
 * stub_agreement_signed cookie.
 */
const investorAgreements = new Map<
  string,
  {
    signedAt: string;
    fileName: string;
    trancheId: string | null;
    content: Buffer;
  }
>();

/** A one-page PDF standing in for the agreement FundLok fills in. */
const STUB_AGREEMENT_PDF = Buffer.from(
  "%PDF-1.4\n1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n" +
    "2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj\n" +
    "3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] >> endobj\n" +
    "trailer << /Root 1 0 R >>\n%%EOF\n",
);

/** Each ticket's Investment Confirmation, by stub_scope, account and ticket. */
const trancheConfirmations = new Map<string, Record<string, unknown>>();

/** How the agreement was confirmed, as the backend keeps it. */
function stubSignatureCheck(checkedAt: string) {
  return {
    verified_by: "ZALO_OTP",
    checked_at: checkedAt,
    phone: STUB_AGREEMENT_PHONE,
    signer_name: null,
    signer_id: null,
    issuer_name: null,
    signed_time: null,
    name_matches: false,
  };
}

/** A ticket's Investment Confirmation, filled in from its window. */
function keepConfirmation(
  scope: string,
  ticket: { id: string; reference_code: string; amount_vnd: number },
  fundingWindow: NonNullable<ReturnType<typeof stubFundingWindow>>,
) {
  trancheConfirmations.set(`${scope}.${ticket.id}`, {
    id: "61000000-0000-0000-0000-000000000001",
    tranche_id: ticket.id,
    reference_code: ticket.reference_code,
    listing_id: fundingWindow.listing_id,
    listing_ref: fundingWindow.listing_id.split("-")[0].toUpperCase(),
    sme_name: stubProjectName(fundingWindow.listing_id),
    amount_vnd: ticket.amount_vnd,
    annual_rate_pct: fundingWindow.annual_rate_pct,
    term_months: fundingWindow.term_months,
    service_fee_vnd: Math.floor(
      (ticket.amount_vnd * 250 * fundingWindow.term_months) / (10_000 * 12),
    ),
    service_fee_bps_per_year: 250,
    expected_disbursement_date: new Date().toISOString().slice(0, 10),
    confirmed_at: new Date().toISOString(),
    agreement_version: STUB_AGREEMENT_VERSION,
  });
}

/** The legal name of the public stub project a listing belongs to. */
function stubProjectName(listingId: string): string {
  return (
    STUB_PUBLIC_PROJECTS.find((p) => stubListing(p)?.id === listingId)
      ?.legal_name ?? ""
  );
}

function signedAgreement(req: IncomingMessage, key: string) {
  return (
    investorAgreements.get(verificationScope(req, key)) ??
    (readCookie(req, "stub_agreement_signed")
      ? {
          signedAt: "2026-11-01T03:00:00.000Z",
          fileName: `FundLok-hop-dong-dich-vu-nha-dau-tu-${STUB_AGREEMENT_VERSION}.pdf`,
          trancheId: null,
          content: STUB_AGREEMENT_PDF,
        }
      : null)
  );
}

function pdfResponse(res: ServerResponse, content: Buffer, filename: string) {
  res.writeHead(200, {
    "content-type": "application/pdf",
    "content-disposition": `inline; filename="${filename}"`,
    "cache-control": "no-store",
  });
  res.end(content);
}

/** Party B of the stub investor, as filled from a verified profile. */
const STUB_PARTY_B = {
  holder_type: "INDIVIDUAL",
  name: "NGUYEN VAN AN",
  id_number: "079203001234",
  address: null,
  bank_account_number: "0123456789",
  bank_account_name: "NGUYEN VAN AN",
  bank_name: "Vietcombank",
};

/**
 * The funding window of an OPEN stub listing, over the listing's own figures
 * (what has been funded counts as confirmed). Null for any other listing.
 */
/** A public stub project's listing, when it has one. */
function stubListing(project: (typeof STUB_PUBLIC_PROJECTS)[number]) {
  const application = project.loan_application;
  return application && "listing" in application ? application.listing : null;
}

function stubFundingWindow(listingId: string) {
  const project = STUB_PUBLIC_PROJECTS.find(
    (p) => stubListing(p)?.id === listingId,
  );
  const listing = project ? stubListing(project) : null;
  if (!project || !listing || listing.status !== "OPEN") return null;
  const target = listing.target_amount;
  return {
    id: listingId.replace(/^4/, "5"),
    listing_id: listingId,
    status: "OPEN",
    target_vnd: target,
    min_raise_vnd: Math.ceil(target / 2),
    min_ticket_vnd: 10_000_000,
    confirmed_vnd: listing.funded_amount,
    reserved_vnd: 0,
    capacity_vnd: target - listing.funded_amount,
    annual_rate_pct: "16.000",
    term_months: project.loan_application?.duration_months ?? 6,
    window_start: "2026-10-30T03:00:00Z",
    window_end: "2026-11-13T03:00:00Z",
    days_left: 14,
    tranche_count: 3,
  };
}

/** The bank accounts the admin review queue starts with: one waiting each. */
function stubAdminPaymentAccounts() {
  return [
    {
      id: "6a1e3d2c-0b4f-4a7e-9c3d-1f2e3d4c5b6a",
      user_id: STUB_USERS.investor.id,
      user_email: STUB_USERS.investor.email,
      user_full_name: STUB_USERS.investor.full_name,
      holder_role: "INVESTOR",
      holder_type: "INDIVIDUAL",
      bank_bin: "970436",
      bank_name: "Vietcombank",
      account_number: "0011001234567",
      account_name: "INVESTOR TEST",
      created_at: "2026-10-28T03:00:00Z",
    },
    {
      id: "7b2f4e3d-1c5a-4b8f-8d4e-2a3f4e5d6c7b",
      user_id: STUB_USERS.sme.id,
      user_email: STUB_USERS.sme.email,
      user_full_name: STUB_USERS.sme.full_name,
      holder_role: "SME",
      holder_type: "ENTITY",
      bank_bin: "970407",
      bank_name: "Techcombank",
      account_number: "19036789012",
      account_name: "SME TEST",
      created_at: "2026-10-29T03:00:00Z",
    },
  ];
}

/** Notifications, keyed by stub user. Mutable: read state is the whole point. */
const notificationsByUser = new Map<string, StubNotification[]>();

interface StubNotification {
  id: string;
  event: string;
  entity_type: string | null;
  entity_id: string | null;
  data: Record<string, unknown>;
  read_at: string | null;
  created_at: string;
}

function notificationsFor(key: StubUserKey): StubNotification[] {
  if (!notificationsByUser.has(key)) {
    // Only the SME accounts have anything: a notification is addressed to the
    // applicant, and an empty bell for everyone else is the correct answer.
    const seeded: StubNotification[] =
      key === "sme" || key === "smeRejectedApplication"
        ? [
            {
              id: `ntf-1-${key}`,
              event: "APPLICATION_REJECTED",
              entity_type: "LOAN_APPLICATION",
              entity_id: "30000000-0000-0000-0000-000000000001",
              data: { amount_vnd: 500000000 },
              read_at: null,
              created_at: "2026-09-12T09:00:00+07:00",
            },
            {
              id: `ntf-2-${key}`,
              event: "APPLICATION_APPROVED",
              entity_type: "LOAN_APPLICATION",
              entity_id: "30000000-0000-0000-0000-000000000001",
              data: { amount_vnd: 500000000 },
              read_at: "2026-09-10T09:00:00+07:00",
              created_at: "2026-09-10T08:00:00+07:00",
            },
          ]
        : [];
    notificationsByUser.set(key, seeded);
  }
  return notificationsByUser.get(key)!;
}

/** Score runs produced during a run, keyed by application id. */
const adminScoreRuns = new Map<string, Record<string, unknown>>();
const adminScoreRunCounts = new Map<string, number>();

function scoreRunFor(applicationId: string) {
  const run = adminScoreRuns.get(applicationId);
  if (!run) return null;
  // Both are null on an INSUFFICIENT_DATA run: the real engine reports the
  // grade as absent rather than zero (R8), and a stub that invented a 0 here
  // would let the UI ship a bug the API cannot produce.
  const pricing = run.pricing as { interest_rate_pct: number } | null;
  const grade = run.grade as { value: number } | null;
  return {
    id: run.id,
    status: run.status,
    decision: run.decision,
    final_grade: grade?.value ?? null,
    interest_rate_pct: pricing?.interest_rate_pct ?? null,
    engine_version: "1.0.0",
    params_version: "wb-v1-20260917",
    created_at: new Date().toISOString(),
    // What the real API names on an ungraded run: the inputs still absent.
    missing_inputs:
      run.decision === "INSUFFICIENT_DATA"
        ? ["duration_months", "kyc_aml_passed"]
        : [],
  };
}

/**
 * Project statuses earned during a run. A company goes DRAFT -> ACTIVE the
 * moment BOTH halves of the gate are in (see activateIfBothHalves), which a
 * stateless fixture cannot express.
 */
const adminProjectStatuses = new Map<string, string>();

/** Every company the admin console can open — listings plus admin-only ones. */
function adminProjects() {
  return [
    ...STUB_PUBLIC_PROJECTS,
    STUB_ADMIN_ONLY_PROJECT,
    STUB_ADMIN_COMPLETE_PROJECT,
    ...STUB_ADMIN_GATE_PROJECTS,
  ].map((project) => ({
    ...project,
    status: adminProjectStatuses.get(project.id) ?? project.status,
  }));
}

/** Companies whose funding request has every required document on file. */
const COMPLETE_DOCUMENT_PROJECT_IDS = new Set<string>([
  STUB_ADMIN_COMPLETE_PROJECT.id,
  ...STUB_ADMIN_GATE_PROJECTS.map((project) => project.id),
]);

/**
 * As app/projects/service.py activate_project_if_approved: a DRAFT business goes
 * ACTIVE once the operator has approved the request AND a score run for it is
 * LOCKED, whichever of the two arrives second. Only DRAFT moves.
 */
function activateIfBothHalves(applicationId: string) {
  const application = adminApplications.get(applicationId) as
    { admin_approval?: string } | undefined;
  if (application?.admin_approval !== "APPROVED") return;
  if (adminScoreRuns.get(applicationId)?.status !== "LOCKED") return;
  const projectId = applicationId.replace(/^app-/, "");
  const project = adminProjects().find((p) => p.id === projectId);
  if (project?.status === "DRAFT")
    adminProjectStatuses.set(projectId, "ACTIVE");
}

function adminProjectDetail(projectId: string) {
  const project = adminProjects().find((p) => p.id === projectId);
  if (!project) return null;

  if (!adminProjectSeeded.has(projectId)) {
    adminProjectSeeded.add(projectId);
    adminApplications.set(`app-${projectId}`, {
      id: `app-${projectId}`,
      requested_amount: 500000000,
      purpose: "Kitchen expansion",
      repayment_preference: "MONTHLY",
      status: "SUBMITTED",
      admin_approval: "PENDING",
      submitted_at: "2026-09-01T00:00:00Z",
      decided_at: null,
      decision_note: null,
      created_at: "2026-09-01T00:00:00Z",
      // What the SME wizard collects: step 1 produces two, steps 4 and 5 one
      // each. One left PENDING on purpose — a presign that never completed is
      // a real state the panel has to surface rather than hide.
      documents: COMPLETE_DOCUMENT_PROJECT_IDS.has(projectId)
        ? REQUIRED_DOCUMENT_TYPES.map((type) => ({
            id: `doc-${type}-${projectId}`,
            document_type: type,
            original_filename: `${type}.pdf`,
            content_type: "application/pdf",
            file_size_bytes: 120000,
            status: "UPLOADED",
            uploaded_at: "2026-09-01T00:00:00Z",
          }))
        : [
            {
              id: `doc-charter-${projectId}`,
              document_type: "legal_charter",
              original_filename: "dieu-le-cong-ty.pdf",
              content_type: "application/pdf",
              file_size_bytes: 240000,
              status: "UPLOADED",
              uploaded_at: "2026-09-01T00:00:00Z",
            },
            {
              id: `doc-reg-${projectId}`,
              document_type: "business_registration",
              original_filename: "giay-dang-ky-kinh-doanh.pdf",
              content_type: "application/pdf",
              file_size_bytes: 182000,
              status: "PENDING",
              uploaded_at: null,
            },
          ],
    });
    // Parked by the engine — the state an operator is there to settle.
    adminKybAttempts.set(`kyb-${projectId}`, {
      id: `kyb-${projectId}`,
      status: "MANUAL_REVIEW",
      is_approved: false,
      rejection_reason: "OCR confidence too low on the tax code",
      business_name: project.legal_name,
      tax_code: "1501167629",
      updated_at: "2026-09-01T00:00:00Z",
    });
  }

  return {
    id: project.id,
    legal_name: project.legal_name,
    tax_id: "1501167629",
    industry: project.industry,
    status: project.status ?? "DRAFT",
    address: null,
    incorporation_date: "2019-03-15",
    created_at: project.created_at ?? "2026-02-01T00:00:00Z",
    applications: [
      {
        ...adminApplications.get(`app-${projectId}`)!,
        score_run: scoreRunFor(`app-${projectId}`),
        missing_documents: missingDocumentsFor(`app-${projectId}`),
      },
    ],
    kyb: adminKybAttempts.get(`kyb-${projectId}`)!,
  };
}

const REQUIRED_DOCUMENT_TYPES = [
  "legal_charter",
  "business_registration",
  "e_invoice_data",
  "tax_filings",
  "cic_report",
];

/** As app/admin/service.py: only an UPLOADED row counts, and an approved
 * business verification stands in for the registration. */
function missingDocumentsFor(applicationId: string): string[] {
  const application = adminApplications.get(applicationId) as
    { documents: { document_type: string; status: string }[] } | undefined;
  if (!application) return [];
  const kyb = adminKybAttempts.get(applicationId.replace(/^app-/, "kyb-")) as
    { is_approved?: boolean } | undefined;
  const uploaded = new Set(
    application.documents
      .filter((d) => d.status === "UPLOADED")
      .map((d) => d.document_type),
  );
  return REQUIRED_DOCUMENT_TYPES.filter(
    (type) =>
      !uploaded.has(type) &&
      !(type === "business_registration" && kyb?.is_approved),
  );
}

/** Forced-503 switch for the unconfigured-server case. */
let setupUnavailable = false;

/**
 * KYB approvals earned during a run, keyed by stub user.
 *
 * Mutable for the same reason 2FA is: approval is a transition, and the whole
 * point of the post-verification redirect is what happens the moment it flips.
 * A fixture flag alone can only express "already approved" or "never", never
 * the change itself. Only ever set by POST /gverify/kyb/verify.
 *
 * Keyed by `verificationScope`, not the bare account: see there.
 */
const kybApproved = new Set<string>();
/**
 * Accounts whose own identity check (GVerify KYC) passed during the run. SMEs
 * do it as step 2 of KYB; investors' fixtures already carry is_approved.
 */
const kycApproved = new Set<string>();
/** Phone handoff tokens, to the account and scope that asked for the QR code. */
const handoffTokens = new Map<string, { key: string; scope: string }>();
const STUB_KYC_PERSON_NUMBER = "079203001234";

/**
 * Where an account's KYC/KYB approval is recorded: within the test's own
 * `stub_scope` (support/auth.ts sets one for every signed-in test), falling
 * back to the account alone when there is none.
 *
 * Approval is one-way, and one stub process serves every parallel worker. Keyed
 * by account alone, the first test to finish verification left that account
 * approved for every later test — a following spec, or the same test under
 * --repeat-each — and proxy.ts then correctly sent it from /kyc to the
 * dashboard. With the scope, a test only ever sees approvals it earned itself.
 */
function verificationScope(req: IncomingMessage, key: string): string {
  const scope = readCookie(req, "stub_scope");
  return scope ? `${scope}.${key}` : key;
}

function totpState(key: string) {
  if (!twoFactor.has(key)) {
    twoFactor.set(key, {
      enabled: false,
      pendingSecret: null,
      recoveryRemaining: 0,
    });
  }
  return twoFactor.get(key)!;
}
const COOKIE_NAME = "access_token";

function readCookie(req: IncomingMessage, name: string): string | null {
  const header = req.headers.cookie;
  if (!header) return null;
  for (const part of header.split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key === name) return decodeURIComponent(rest.join("="));
  }
  return null;
}

/**
 * Must be a registrable suffix of the host the page is served from, or the
 * browser refuses the ceremony before it reaches the authenticator.
 *
 * WebAuthn rejects bare IP addresses outright — "SecurityError: This is an
 * invalid domain" — so although the rest of the suite runs on 127.0.0.1, the
 * passkey spec drives the same server through localhost. That is a real
 * constraint, not a test artefact: an app served from an IP cannot use
 * passkeys at all.
 */
const RP_ID = "localhost";

function randomChallenge(): string {
  return toBase64Url(
    String.fromCharCode(
      ...Array.from({ length: 32 }, () => Math.floor(Math.random() * 256)),
    ),
  );
}

function toBase64Url(value: string): string {
  return Buffer.from(value, "binary")
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

const stubPasskeys = new Map<string, Record<string, unknown>[]>();

/**
 * Registered passkeys, bucketed by the test's `stub_scope` cookie so a spec
 * that removes a passkey cannot change what the next one sees. Every signed-in
 * test has a scope (support/auth.ts; passkeys.spec.ts sets its own); without
 * one the account key is used.
 */
function passkeyScope(req: IncomingMessage, key: string): string {
  return readCookie(req, "stub_scope") ?? key;
}

export function seedStubPasskeys(key: string, rows: Record<string, unknown>[]) {
  stubPasskeys.set(key, rows);
}

/**
 * Whether this account has already been through the first-run walkthrough.
 *
 * Driven by a cookie rather than stub state so it stays per-test: the stub is
 * shared across every test in a worker, and a `POST .../complete` from one
 * spec must not silently onboard the next one. support/auth.ts sets the cookie
 * for every spec that is not testing the tour itself.
 */
const ONBOARDED_COOKIE = "stub_onboarded";

function withOnboarding<T extends object>(req: IncomingMessage, user: T) {
  return {
    ...user,
    onboarding_tour_completed_at:
      readCookie(req, ONBOARDED_COOKIE) === "1"
        ? "2026-01-01T00:00:00+00:00"
        : null,
  };
}

/** The signed-in stub user for this request, or null when unauthenticated. */
function currentUser(req: IncomingMessage) {
  const token = readCookie(req, COOKIE_NAME);
  if (!token) return null;
  const key = token as StubUserKey;
  return key in STUB_USERS ? { key, user: STUB_USERS[key] } : null;
}

/**
 * Accounts the backend refuses outright.
 *
 * The real API rejects a suspended account in get_current_user, so EVERY
 * authenticated route answers 403 — not just login. Mirrored here because the
 * proxy reads /users/me server-side to decide where to send the request, and
 * that decision is the thing under test.
 */
const SUSPENDED_KEYS = new Set<StubUserKey>(["suspended"]);

/**
 * Accounts whose access token is treated as expired: the cookie resolves to a
 * stub identity, but every authenticated route answers 401 exactly as the real
 * API does once the 30-minute token lapses.
 */
const EXPIRED_KEYS = new Set<StubUserKey>(["expiredSession"]);

/**
 * Admin sessions opened without a second factor (audit finding SEC-01).
 *
 * The real get_current_user refuses them on every route but the few an admin
 * needs to get one: reading their own profile, 2FA status and passkeys, and
 * enrolling a FIRST factor. Enrolling does not upgrade the session, so once a
 * factor exists everything else stays refused until they sign in again.
 */
const SECOND_FACTOR_MISSING_KEYS = new Set<StubUserKey>([
  "adminNoSecondFactor",
]);
const SECOND_FACTOR_READS = new Set([
  "GET /users/me",
  "GET /auth/2fa",
  "GET /auth/passkeys",
  "GET /auth/security-overview",
]);
const SECOND_FACTOR_ENROLMENT = new Set([
  "POST /auth/2fa/setup",
  "POST /auth/2fa/enable",
  "POST /auth/passkeys/register/options",
  "POST /auth/passkeys/register/verify",
]);

/**
 * The stub's signed VAT series, oldest first from 08/2024 (the reference
 * folder's first month). It lines up with the stub e-invoices, which run
 * 09/2025-08/2026:
 *   - 09/2025 onward carries the SAME amounts as the invoices, as real filings
 *     do, so nothing here contradicts them;
 *   - the year BEFORE the invoices, 09/2024-08/2025, is a flat 4bn a month, so
 *     the worked-out prior year is exactly 48bn;
 *   - 08/2024 is deliberately different (3.9bn), so a spec can prove a month
 *     outside that year is left out of the sum.
 * `count` 12 stops at 07/2025, one month short of the year before the invoices.
 */
function stubVatSeries(count: number) {
  return Array.from({ length: count }, (_, i) => {
    const index = 2024 * 12 + 7 + i; // 08/2024 + i, as months since year 0
    const period = `${String((index % 12) + 1).padStart(2, "0")}/${Math.floor(index / 12)}`;
    const revenue_vnd =
      i === 0
        ? 3_900_000_000
        : i <= 12
          ? 4_000_000_000
          : 5_000_000_000 + (i - 13) * 100_000_000;
    return { period, revenue_vnd };
  });
}

function json(
  res: ServerResponse,
  status: number,
  body: unknown,
  headers: Record<string, string | string[]> = {},
) {
  const payload = JSON.stringify(body);
  res.writeHead(status, {
    "content-type": "application/json",
    "content-length": Buffer.byteLength(payload),
    // The frontend talks to this only through the Next /api rewrite, so it is
    // always same-origin from the browser's point of view. No CORS needed.
    ...headers,
  });
  res.end(payload);
}

/** FastAPI's error shape — the frontend reads `detail` everywhere. */
function detail(res: ServerResponse, status: number, message: string) {
  json(res, status, { detail: message });
}

const STUB_INVESTOR_LEAD_ID = "7c1f0c52-2f5e-4b8f-9a0e-3d1f5a9b2c10";

function stubInvestorEstimate(tier: string) {
  const byTier: Record<string, [number, number, number, number]> = {
    conservative: [12.8, 0.5, 9.8, 16.12],
    balanced: [14.0, 1.0, 10.5, 17.27],
    growth: [15.2, 2.0, 10.7, 17.6],
  };
  const [loan, loss, net, apy] = byTier[tier] ?? byTier.balanced;
  return {
    loan_rate_pct: loan,
    expected_loss_pct: loss,
    fee_pct: 2.5,
    net_per_loan_pct: net,
    net_apy_pct: apy,
    estimated_return_vnd: Math.round(1_000_000_000 * (apy / 100)),
    avg_loan_months: 4,
    capital_turns: 3,
  };
}

async function readBody(
  req: IncomingMessage,
): Promise<Record<string, unknown>> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(chunk as Buffer);
  if (chunks.length === 0) return {};
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    return {};
  }
}

function sessionCookie(token: string, maxAge: number) {
  // HttpOnly mirrors the real backend, so the browser cannot read it from JS —
  // which is also what makes the cookie-seeding helper in support/auth.ts use
  // the Playwright context API rather than document.cookie.
  return `${COOKIE_NAME}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}`;
}

/**
 * Per-path tally of requests that arrived with a correct X-Backend-Secret vs
 * without one.
 *
 * Exists because proxy.ts makes its own server-side fetches (/users/me, the
 * GVerify status endpoints, /system/maintenance) that never pass through the
 * /api rewrite, so the browser cannot observe them. Counters rather than a flag:
 * they are monotonic, which makes them safe to read while parallel workers are
 * still writing — the assertion is "none were ever missing", and that can only
 * become more true, never flap.
 */
const secretAudit = new Map<string, { ok: number; missing: number }>();

function auditSecret(path: string, req: IncomingMessage) {
  const expected = process.env.BACKEND_SECRET_KEY;
  if (!expected) return;
  const row = secretAudit.get(path) ?? { ok: 0, missing: 0 };
  if (req.headers["x-backend-secret"] === expected) row.ok += 1;
  else row.missing += 1;
  secretAudit.set(path, row);
}

// --- Blog -------------------------------------------------------------------
//
// Admin posts are per test (keyed by stub_scope, like the other mutable state
// here), seeded with one draft. They follow app/blog/service.py's rules where
// the editor depends on them: the version check (409), a slug locked once
// published (422), a slug taken by another post (409), publishing needs a
// title, excerpt and body text (422), only drafts can be deleted (409), and
// images must sit on the media host (422). The public endpoints serve the
// fixed STUB_BLOG_POSTS instead (see fixtures.ts for why).

interface StubBlogPost {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  status: "draft" | "published";
  cover_image_url: string | null;
  cover_alt: string | null;
  published_at: string | null;
  updated_at: string;
  created_at: string;
  reading_minutes: number;
  view_count: number;
  locale: "vi";
  seo_title: string | null;
  content: Record<string, unknown>;
  version: number;
  author_id: string | null;
  updated_by: string | null;
  focus_keyword: string | null;
  secondary_keywords: string[];
}

const stubBlogPosts = new Map<string, Map<string, StubBlogPost>>();
let stubBlogSequence = 0;

function blogStore(req: IncomingMessage, key: string) {
  const scope = readCookie(req, "stub_scope") ?? key;
  let store = stubBlogPosts.get(scope);
  if (!store) {
    store = new Map();
    const seeded: StubBlogPost = {
      id: "blog-seeded-draft",
      slug: "ban-nhap-co-san",
      title: "Bản nháp có sẵn",
      excerpt: "",
      status: "draft",
      cover_image_url: null,
      cover_alt: null,
      published_at: null,
      updated_at: "2026-11-20T03:00:00Z",
      created_at: "2026-11-20T03:00:00Z",
      reading_minutes: 1,
      view_count: 0,
      locale: "vi",
      seo_title: null,
      content: { type: "doc", content: [{ type: "paragraph" }] },
      version: 1,
      author_id: null,
      updated_by: null,
      focus_keyword: null,
      secondary_keywords: [],
    };
    store.set(seeded.id, seeded);
    stubBlogPosts.set(scope, store);
  }
  return store;
}

function blogSummary(post: StubBlogPost) {
  return {
    id: post.id,
    slug: post.slug,
    title: post.title,
    excerpt: post.excerpt,
    status: post.status,
    cover_image_url: post.cover_image_url,
    cover_alt: post.cover_alt,
    published_at: post.published_at,
    updated_at: post.updated_at,
    created_at: post.created_at,
    reading_minutes: post.reading_minutes,
    view_count: post.view_count,
    // No post has been seen by Google in the stub.
    search: null,
    index_status: null,
  };
}

function blogPublicSummary(post: (typeof STUB_BLOG_POSTS)[number]) {
  return {
    slug: post.slug,
    title: post.title,
    excerpt: post.excerpt,
    cover_image_url: post.cover_image_url,
    cover_alt: post.cover_alt,
    published_at: post.published_at,
    updated_at: post.updated_at,
    reading_minutes: post.reading_minutes,
  };
}

/** Plain text of a TipTap document, and whether every image is ours. */
function blogText(node: unknown): { text: string; imagesOk: boolean } {
  let text = "";
  let imagesOk = true;
  const walk = (value: unknown) => {
    if (!value || typeof value !== "object") return;
    const n = value as {
      type?: string;
      text?: string;
      attrs?: { src?: unknown };
      content?: unknown[];
    };
    if (n.type === "text" && typeof n.text === "string") text += `${n.text} `;
    if (n.type === "image") {
      const src = n.attrs?.src;
      if (typeof src !== "string" || !src.startsWith(`${STUB_BLOG_MEDIA}/`)) {
        imagesOk = false;
      }
    }
    n.content?.forEach(walk);
  };
  walk(node);
  return { text: text.trim(), imagesOk };
}

function blogError(
  res: ServerResponse,
  status: number,
  code: string,
  message: string,
) {
  return json(res, status, { detail: message }, { "x-error-code": code });
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url ?? "/", `http://localhost:${PORT}`);
  const path = url.pathname;
  const method = req.method ?? "GET";
  const session = currentUser(req);

  if (!path.startsWith("/_test/")) auditSecret(path, req);

  if (path === "/_test/secret-audit" && method === "GET") {
    return json(res, 200, Object.fromEntries(secretAudit));
  }

  // --- Public ---------------------------------------------------------------

  // Read by proxy.ts on /login and /maintenance only. GET only: the
  // authenticated PUT (admin toggle) is handled further down.
  if (path === "/system/maintenance" && method === "GET") {
    return json(res, 200, { enabled: false });
  }

  if (path === "/health") {
    return json(res, 200, { status: "ok" });
  }

  // Test-only. Reports what this hop actually received, so a spec can prove the
  // proxy attaches X-Backend-Secret to browser-originated /api traffic. The
  // header is added server-side and stripped from responses, so it is otherwise
  // invisible from the browser — asserting on the code that sets it would only
  // restate the implementation.
  if (path === "/_test/echo-backend-secret" && method === "GET") {
    const received = req.headers["x-backend-secret"];
    return json(res, 200, {
      received: typeof received === "string" ? received : null,
      matches: received === process.env.BACKEND_SECRET_KEY,
    });
  }

  // Test-only. The 2FA endpoints below are the stub's only mutable state, and
  // one stub process serves every parallel worker — so a spec that enrols has
  // to be able to put it back. Namespaced under /_test/ and obviously absent
  // from the real API.
  // Test-only: makes POST /auth/2fa/setup answer 503, the way a server with no
  // TOTP_ENCRYPTION_KEY does. Exists because that exact case shipped as a hung
  // dialog once — the skeleton spun forever instead of reporting the failure.
  if (path === "/_test/2fa/unavailable" && method === "POST") {
    const body = await readBody(req);
    setupUnavailable = body.unavailable === true;
    return json(res, 200, { unavailable: setupUnavailable });
  }

  if (path === "/_test/2fa/reset" && method === "POST") {
    const body = await readBody(req);
    const target = String(body.user ?? "");
    if (target) twoFactor.delete(target);
    else twoFactor.clear();
    setupUnavailable = false;
    return json(res, 200, { reset: true });
  }

  // --- Auth -----------------------------------------------------------------

  if (path === "/auth/login" && method === "POST") {
    const body = await readBody(req);
    const email = String(body.email ?? "");
    const key = userKeyForEmail(email);

    if (!key || body.password !== STUB_PASSWORD) {
      // Matches the real backend: one message for both cases, so the response
      // never reveals whether an address is registered.
      return detail(res, 401, "Incorrect email or password");
    }

    // 2FA on: no cookies, only a challenge — same contract as the real
    // backend, so the frontend's two-step flow is exercised for real.
    if (totpState(key).enabled) {
      return json(res, 200, {
        totp_required: true,
        challenge_token: `challenge-${key}`,
      });
    }

    // `remember_me` drives cookie lifetime on the real backend; mirrored here
    // so a test can assert the persistent-vs-session distinction.
    const remember = body.remember_me === true;
    return json(res, 200, STUB_USERS[key], {
      "set-cookie": sessionCookie(key, remember ? 60 * 60 * 24 * 30 : 60 * 60),
    });
  }

  if (path === "/auth/login/2fa" && method === "POST") {
    const body = await readBody(req);
    const token = String(body.challenge_token ?? "");
    const key = token.startsWith("challenge-")
      ? (token.slice("challenge-".length) as StubUserKey)
      : null;

    if (!key || !(key in STUB_USERS)) {
      return detail(res, 401, "Invalid or expired two-factor challenge");
    }

    const submitted = String(body.code ?? "").toUpperCase();
    const state = totpState(key);
    if (submitted === STUB_TOTP_CODE) {
      // fine
    } else if (
      submitted === STUB_RECOVERY_CODE &&
      state.recoveryRemaining > 0
    ) {
      state.recoveryRemaining -= 1;
    } else {
      return detail(res, 401, "That code is not valid");
    }

    const remember = body.remember_me === true;
    return json(res, 200, STUB_USERS[key], {
      "set-cookie": sessionCookie(key, remember ? 60 * 60 * 24 * 30 : 60 * 60),
    });
  }

  if (path === "/auth/logout" && method === "POST") {
    return json(
      res,
      200,
      { detail: "Logged out" },
      {
        "set-cookie": `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`,
      },
    );
  }

  if (path === "/auth/refresh" && method === "POST") {
    // Like the real backend: authenticated by the refresh_token cookie ALONE.
    // By the time anything refreshes, the access token has usually expired or
    // been dropped by the browser — that is the case proxy.ts restores. The
    // stub's refresh token is the account key, like its access token.
    const key = readCookie(req, "refresh_token") as StubUserKey | null;
    if (!key || !(key in STUB_USERS)) {
      return detail(res, 401, "Invalid or expired refresh token");
    }
    // The remember marker is what keeps a remembered session persistent
    // across rotation (app/auth/router.py); without it, session cookies.
    const persistent = readCookie(req, "remember_session") === "1";
    const lifetime = persistent ? "; Max-Age=" + 60 * 60 * 24 * 14 : "";
    return json(
      res,
      200,
      { access_token: key, refresh_token: key, token_type: "bearer" },
      {
        "set-cookie": [
          `${COOKIE_NAME}=${key}; Path=/; HttpOnly; SameSite=Lax${lifetime}`,
          `refresh_token=${key}; Path=/; HttpOnly; SameSite=Lax${lifetime}`,
        ],
      },
    );
  }

  // Passkey sign-in is deliberately reachable without a session: the caller
  // has none yet, which is the entire point of the feature.
  if (path === "/auth/passkeys/login/options" && method === "POST") {
    return json(res, 200, {
      rpId: RP_ID,
      challenge: randomChallenge(),
      timeout: 60000,
      // Empty, like the real endpoint: a discoverable credential means the
      // browser knows which account it is, and sending a list would let an
      // unauthenticated caller enumerate who has passkeys.
      allowCredentials: [],
      userVerification: "preferred",
    });
  }

  if (path === "/auth/passkeys/login/verify" && method === "POST") {
    // Signs in as whichever account the spec seeded. The real backend finds
    // the account from the credential id; the stub cannot, so the test names
    // it with a cookie set beforehand.
    const asUser = readCookie(req, "stub_passkey_user") as StubUserKey | null;
    if (!asUser || !(asUser in STUB_USERS)) {
      return detail(res, 401, "That passkey was not recognised.");
    }
    return json(res, 200, withOnboarding(req, STUB_USERS[asUser]), {
      "set-cookie": sessionCookie(asUser, 60 * 60),
    });
  }

  // Phone handoff verification is reachable without a session cookie: the phone
  // uses the short-lived bearer token from the QR code instead.
  if (path === "/gverify/kyc/handoff/verify" && method === "POST") {
    const auth = req.headers["authorization"] ?? "";
    const token = String(auth).replace(/^Bearer\s+/i, "");
    // A minted token approves whoever showed the QR code, in their scope — not
    // the phone's: a real phone has none of the desktop's cookies.
    const minted = handoffTokens.get(token);
    const userKey =
      minted?.key ||
      (token.startsWith("e2e-token-")
        ? token.replace("e2e-token-", "")
        : "unapprovedInvestorTab");
    kycApproved.add(minted?.scope ?? verificationScope(req, userKey));
    return json(res, 201, {
      verification_id: "00000000-0000-0000-0000-0000000000c1",
      status: "APPROVED",
      is_approved: true,
      rejection_reason: null,
      person_number: STUB_KYC_PERSON_NUMBER,
      full_name:
        (userKey in STUB_USERS &&
          STUB_USERS[userKey as StubUserKey]?.full_name) ||
        "Nguyễn Văn Chủ",
      date_of_birth: "01/01/1990",
      face_match_score: 0.93,
      created_at: new Date().toISOString(),
    });
  }

  // The rate calculator and the investor tab are public on the real backend,
  // so they are answered BEFORE the session guard below. Behind it, an
  // anonymous /rate visitor got a 401 here that production never returns.
  // --- Public Rate Calculator ---------------------------------------------
  if (path === "/api/v1/rates/calculate" && method === "POST") {
    await readBody(req);
    return json(res, 200, {
      inquiry_id: "a98444f0-4591-4cf1-97b7-5f7564d8f161",
      status: "success",
      data: {
        rate_range: {
          min_rate_monthly: 1.2,
          max_rate_monthly: 1.8,
          apr_min: 14.4,
          apr_max: 21.6,
        },
        estimated_monthly_payment: {
          min: 142933333,
          max: 147733333,
        },
        risk_profile: {
          tier: "TIER_A",
          growth_rate_pct: 25.0,
          ebitda_margin_pct: 17.5,
          debt_to_revenue_pct: 20.0,
          is_operating_loss: false,
        },
      },
    });
  }

  // --- SME quiz on /rate -----------------------------------------------------
  // The rate is computed in the browser (lib/rate-quiz.ts); the backend only
  // stores the lead. Like the real endpoint, the stub refuses a lead without
  // consent and contact, or whose rate does not match its outcome, so a spec
  // proves the page sends them.
  if (path === "/api/v1/rates/sme/quiz-leads" && method === "POST") {
    const body = await readBody(req);
    const quoted = body.outcome === "QUOTED";
    if (
      body.consent_contact !== true ||
      !body.full_name ||
      !body.phone ||
      (quoted
        ? typeof body.monthly_rate_pct !== "number"
        : body.monthly_rate_pct !== null)
    ) {
      return detail(
        res,
        422,
        "consent, contact and a consistent rate are required",
      );
    }
    return json(res, 201, {
      inquiry_id: "5f3c9a2e-7b1d-4c8e-9f60-2a4b6c8d0e12",
    });
  }

  // --- Investor tab of /rate --------------------------------------------------
  // Figures are the prototype's locked scenario, so a spec can assert the
  // page renders the server's walk-down rather than computing its own.
  if (path === "/api/v1/rates/investor/tiers" && method === "GET") {
    return json(res, 200, {
      tiers: [
        { risk_tier: "conservative", loan_rate_pct: 12.8 },
        { risk_tier: "balanced", loan_rate_pct: 14.0 },
        { risk_tier: "growth", loan_rate_pct: 15.2 },
      ],
    });
  }

  if (path === "/api/v1/rates/investor/leads" && method === "POST") {
    const body = await readBody(req);
    // The real backend 422s without both consents; the stub does too, so a
    // spec proves the page actually sends them.
    if (
      body.acknowledged_illustrative !== true ||
      body.consent_contact !== true ||
      !body.full_name ||
      !body.email
    ) {
      return detail(res, 422, "consents and contact details are required");
    }
    return json(res, 201, {
      lead_id: STUB_INVESTOR_LEAD_ID,
      reference: "FL-STUB42",
      estimate: stubInvestorEstimate(String(body.risk_tier)),
    });
  }

  const investorEstimateMatch = path.match(
    /^\/api\/v1\/rates\/investor\/leads\/([^/]+)\/(estimate|signup)$/,
  );
  if (investorEstimateMatch && method === "POST") {
    const body = await readBody(req);
    if (investorEstimateMatch[1] !== STUB_INVESTOR_LEAD_ID) {
      return detail(res, 404, "Enquiry not found");
    }
    if (investorEstimateMatch[2] === "signup") {
      return json(res, 200, {
        reference: "FL-STUB42",
        signed_up_at: "2026-09-27T08:00:00.000Z",
      });
    }
    return json(res, 200, stubInvestorEstimate(String(body.risk_tier)));
  }

  // Public blog: published posts only, no session (app/blog/router.py).
  if (path === "/api/v1/blog/posts" && method === "GET") {
    const offset = Number(url.searchParams.get("offset") ?? 0);
    const limit = Number(url.searchParams.get("limit") ?? 50);
    const items = STUB_BLOG_POSTS.slice(offset, offset + limit).map(
      blogPublicSummary,
    );
    return json(res, 200, {
      items,
      next_offset: items.length === limit ? offset + limit : null,
    });
  }
  if (
    method === "POST" &&
    /^\/api\/v1\/blog\/posts\/vi\/[^/]+\/views$/.test(path)
  ) {
    res.writeHead(204);
    return res.end();
  }
  const publicPostMatch = path.match(/^\/api\/v1\/blog\/posts\/vi\/([^/]+)$/);
  if (publicPostMatch && method === "GET") {
    const post = STUB_BLOG_POSTS.find((p) => p.slug === publicPostMatch[1]);
    return post ? json(res, 200, post) : detail(res, 404, "Post not found");
  }

  // --- Everything below needs a session ------------------------------------

  if (!session) {
    return detail(res, 401, "Not authenticated");
  }
  const { key, user } = session;

  if (SECOND_FACTOR_MISSING_KEYS.has(key)) {
    const route = `${method} ${path}`;
    const hasSecondFactor =
      totpState(key).enabled ||
      (stubPasskeys.get(passkeyScope(req, key)) ?? []).length > 0;
    const allowed =
      SECOND_FACTOR_READS.has(route) ||
      (SECOND_FACTOR_ENROLMENT.has(route) && !hasSecondFactor);
    if (!allowed) {
      return json(
        res,
        403,
        {
          detail:
            "Admin accounts must sign in with a second factor. Set up an authenticator app or a passkey, then sign in again with it.",
        },
        { "x-error-code": "MFA_REQUIRED" },
      );
    }
  }

  // --- Passkeys -----------------------------------------------------------
  // Registration and sign-in need a real authenticator, so those ceremonies
  // are driven by a Chrome DevTools virtual authenticator in the spec rather
  // than faked here. What the stub owns is the list the security screen reads.
  if (path === "/auth/passkeys" && method === "GET") {
    return json(res, 200, stubPasskeys.get(passkeyScope(req, key)) ?? []);
  }

  // The ceremonies. The stub issues spec-shaped options and ACCEPTS whatever
  // the authenticator returns without verifying the signature — it has no
  // crypto and no business having any.
  //
  // What this lets the e2e prove is the frontend integration: options reach
  // navigator.credentials in a shape it accepts, the result is encoded back
  // into what the API expects, and the screens react. The cryptographic half
  // is proven separately against the real backend (app/auth/passkeys.py),
  // where a full register-then-assert round trip runs and a replayed
  // assertion is refused.
  if (path === "/auth/passkeys/register/options" && method === "POST") {
    return json(res, 200, {
      rp: { id: RP_ID, name: "FundLok" },
      user: {
        id: toBase64Url(user.id),
        name: user.email,
        displayName: user.full_name,
      },
      challenge: randomChallenge(),
      pubKeyCredParams: [
        { type: "public-key", alg: -7 },
        { type: "public-key", alg: -257 },
      ],
      timeout: 60000,
      excludeCredentials: [],
      authenticatorSelection: {
        residentKey: "preferred",
        userVerification: "preferred",
      },
      attestation: "none",
    });
  }

  if (path === "/auth/passkeys/register/verify" && method === "POST") {
    const body = await readBody(req);
    const scope = passkeyScope(req, key);
    const created = {
      id: `pk-${(stubPasskeys.get(scope) ?? []).length + 1}`,
      name: (body.name as string) || "Passkey",
      device_type: "multi_device",
      backed_up: true,
      created_at: new Date().toISOString(),
      last_used_at: null,
    };
    stubPasskeys.set(scope, [...(stubPasskeys.get(scope) ?? []), created]);
    return json(res, 201, created);
  }

  if (path.startsWith("/auth/passkeys/") && method === "DELETE") {
    const id = path.split("/").pop();
    const scope = passkeyScope(req, key);
    stubPasskeys.set(
      scope,
      (stubPasskeys.get(scope) ?? []).filter((p) => p.id !== id),
    );
    res.writeHead(204);
    return res.end();
  }

  // An expired access token: the cookie is still sent, the backend rejects it.
  if (EXPIRED_KEYS.has(key)) {
    return json(res, 401, { detail: "Could not validate credentials" });
  }

  // A suspended account is refused on EVERY authenticated route, matching
  // get_current_user server-side — not only at login.
  if (SUSPENDED_KEYS.has(key)) {
    return json(res, 403, { detail: "This account has been suspended" });
  }

  if (path === "/users/me" && method === "GET") {
    return json(res, 200, withOnboarding(req, user));
  }

  // Records that the account has seen the first-run walkthrough. The real
  // endpoint returns the refreshed /me payload so the frontend can seed its
  // cache without a follow-up GET; mirrored here.
  if (path === "/users/me/onboarding-tour/complete" && method === "POST") {
    return json(res, 200, {
      ...user,
      onboarding_tour_completed_at: new Date().toISOString(),
    });
  }

  // Profile edit (/dashboard/settings/profile). Echoes the patch back rather
  // than persisting: the stub is stateless so parallel workers cannot interfere
  // with each other, which matters more here than round-trip fidelity.
  if (path === "/users/me" && method === "PATCH") {
    const body = await readBody(req);
    return json(res, 200, { ...user, ...body });
  }

  // Bank accounts on the profile page (HANDOFF-04 Epic 0). Stateless like the
  // profile edit: GET always starts empty and a save echoes the new PENDING
  // account, which the frontend appends to its cache without refetching.
  if (path === "/direct-transfer/banks" && method === "GET") {
    return json(res, 200, STUB_BANKS);
  }
  // An investor has one approved account by default, because investing needs
  // one and most specs are about something else. SMEs start with none (the
  // dashboard asks for one). The `stub_bank_accounts` cookie (support/auth.ts)
  // empties the list (`none`) or leaves the account waiting for an admin
  // (`pending`), for the specs about those.
  if (path === "/payment-accounts" && method === "GET") {
    const bankAccounts = readCookie(req, "stub_bank_accounts");
    if (user.role !== "INVESTOR" || bankAccounts === "none") {
      return json(res, 200, []);
    }
    const pendingOnly = bankAccounts === "pending";
    return json(res, 200, [
      {
        id: "3b9d2f4e-6a1c-4e8b-9f2d-7c5a1e3b8d04",
        holder_role: "INVESTOR",
        holder_type: "INDIVIDUAL",
        bank_bin: "970436",
        bank_name: "Vietcombank",
        account_number: "0011001234567",
        account_name: user.full_name.toUpperCase(),
        status: pendingOnly ? "PENDING" : "APPROVED",
        rejection_reason: null,
        created_at: "2026-10-01T03:00:00Z",
        approved_at: pendingOnly ? null : "2026-10-01T03:00:00Z",
      },
    ]);
  }
  if (path === "/payment-accounts" && method === "POST") {
    const body = await readBody(req);
    const bank = STUB_BANKS.find((b) => b.bin === body.bank_bin);
    return json(res, 201, {
      id: "8f2c1e7a-4b3d-4c9e-a1f0-6d5e4c3b2a19",
      holder_role: user.role,
      holder_type: body.holder_type,
      bank_bin: body.bank_bin,
      bank_name: bank?.short_name ?? body.other_bank_name ?? "Bank",
      account_number: body.account_number,
      account_name: body.account_name,
      status: "PENDING",
      rejection_reason: null,
      created_at: new Date().toISOString(),
      approved_at: null,
    });
  }
  // Reads the account out of a static VietQR. Only the shape the fixture QR
  // (e2e/fixtures/vietqr-techcombank.png) carries is understood; anything else
  // is refused the way the backend refuses a non-VietQR.
  if (path === "/payment-accounts/parse-vietqr" && method === "POST") {
    const body = await readBody(req);
    const match = /0006(\d{6})01\d{2}(\w+?)0208QRIBFTTA/.exec(
      String(body.payload ?? ""),
    );
    if (!match) {
      return json(
        res,
        400,
        { detail: "Not a valid VietQR" },
        { "x-error-code": "INVALID_QR" },
      );
    }
    const bank = STUB_BANKS.find((b) => b.bin === match[1]);
    return json(res, 200, {
      bank_bin: match[1],
      bank_name: bank?.short_name ?? "Bank",
      account_number: match[2],
      account_name: null,
    });
  }
  if (path.startsWith("/payment-accounts/") && path.endsWith("/vietqr")) {
    return json(res, 200, {
      payload:
        "00020101021138550010A000000727012500069704070111190367890120208QRIBFTTA53037045802VN6304EFF0",
    });
  }

  // Role selection (/select-role).
  if (path === "/users/me/role" && method === "PATCH") {
    const body = await readBody(req);
    return json(res, 200, { ...user, role: body.role });
  }

  if (path === "/users/me/password/change" && method === "POST") {
    const body = await readBody(req);
    if (body.current_password !== STUB_PASSWORD) {
      return detail(res, 400, "Current password is incorrect");
    }
    if (body.new_password === STUB_PASSWORD) {
      return detail(res, 400, "New password must differ from the current one");
    }
    return json(res, 200, { sessions_revoked: 2 });
  }

  if (path === "/auth/resend-verification" && method === "POST") {
    return json(res, 200, { detail: "Verification email sent" });
  }

  if (path.startsWith("/auth/sessions/") && method === "POST") {
    // Both /revoke and /revoke-others.
    return json(res, 200, { revoked: path.endsWith("/revoke") ? 1 : 3 });
  }

  if (path === "/auth/2fa" && method === "GET") {
    const state = totpState(key);
    return json(res, 200, {
      enabled: state.enabled,
      confirmed_at: state.enabled ? "2026-08-27T09:00:00+07:00" : null,
      recovery_codes_remaining: state.recoveryRemaining,
    });
  }

  if (path === "/auth/2fa/setup" && method === "POST") {
    if (setupUnavailable) {
      return detail(
        res,
        503,
        "Two-factor authentication is temporarily unavailable.",
      );
    }
    const state = totpState(key);
    if (state.enabled) {
      return detail(res, 409, "Two-factor authentication is already enabled");
    }
    state.pendingSecret = "JBSWY3DPEHPK3PXP";
    return json(res, 201, {
      secret: state.pendingSecret,
      provisioning_uri: `otpauth://totp/FundLok:${encodeURIComponent(
        user.email,
      )}?secret=${state.pendingSecret}&issuer=FundLok`,
    });
  }

  if (path === "/auth/2fa/enable" && method === "POST") {
    const body = await readBody(req);
    const state = totpState(key);
    if (!state.pendingSecret) {
      return detail(res, 400, "Start two-factor setup before enabling it");
    }
    if (String(body.code ?? "") !== STUB_TOTP_CODE) {
      return detail(
        res,
        400,
        "That code is not valid. Check your authenticator app and try again.",
      );
    }
    state.enabled = true;
    state.recoveryRemaining = 8;
    return json(res, 200, {
      enabled: true,
      recovery_codes: [
        STUB_RECOVERY_CODE,
        "RECOVERY02",
        "RECOVERY03",
        "RECOVERY04",
        "RECOVERY05",
        "RECOVERY06",
        "RECOVERY07",
        "RECOVERY08",
      ],
    });
  }

  if (path === "/auth/2fa/disable" && method === "POST") {
    const body = await readBody(req);
    const state = totpState(key);
    if (!state.enabled) {
      return detail(res, 400, "Two-factor authentication is not enabled");
    }
    if (body.password !== STUB_PASSWORD) {
      return detail(res, 400, "Password is incorrect");
    }
    const submitted = String(body.code ?? "").toUpperCase();
    if (submitted !== STUB_TOTP_CODE && submitted !== STUB_RECOVERY_CODE) {
      return detail(
        res,
        400,
        "That code is not valid. Use a code from your app or a recovery code.",
      );
    }
    state.enabled = false;
    state.pendingSecret = null;
    state.recoveryRemaining = 0;
    return json(res, 200, {
      enabled: false,
      confirmed_at: null,
      recovery_codes_remaining: 0,
    });
  }

  if (path === "/users/me/security-preferences") {
    // PATCH echoes the requested value back, so the UI toggle settles in the
    // new state instead of snapping back on refetch.
    if (method === "PATCH") {
      const body = await readBody(req);
      return json(res, 200, {
        signin_alerts_enabled: body.signin_alerts_enabled === true,
      });
    }
    return json(res, 200, { signin_alerts_enabled: false });
  }

  if (path === "/auth/sessions" && method === "GET") {
    // Two sessions, one of them current. `current` (not `is_current`) is the
    // field DeviceSession declares — getting it wrong hides the "In use" badge
    // and makes the revoke button appear on the user's own session.
    return json(res, 200, [
      {
        session_id: "session-current",
        device: "Mac",
        browser: "Chrome 141",
        ip_address: "127.0.0.1",
        created_at: "2026-08-20T09:00:00+07:00",
        last_used_at: "2026-08-27T09:00:00+07:00",
        current: true,
      },
      {
        session_id: "session-other",
        device: "iPhone",
        browser: "Safari 18",
        ip_address: "203.0.113.7",
        created_at: "2026-08-25T19:30:00+07:00",
        last_used_at: "2026-08-26T21:05:00+07:00",
        current: false,
      },
    ]);
  }

  if (path === "/auth/security-events" && method === "GET") {
    return json(res, 200, [
      {
        id: "event-1",
        action: "SIGN_IN",
        severity: "info",
        ip_address: "127.0.0.1",
        created_at: "2026-08-27T09:00:00+07:00",
      },
    ]);
  }

  if (path === "/auth/security-overview" && method === "GET") {
    const state = totpState(key);
    const twoFactorPayload = {
      enabled: state.enabled,
      confirmed_at: state.enabled ? "2026-08-27T09:00:00+07:00" : null,
      recovery_codes_remaining: state.recoveryRemaining,
    };
    const passkeysPayload = stubPasskeys.get(passkeyScope(req, key)) ?? [];
    const secondFactorRequired = SECOND_FACTOR_MISSING_KEYS.has(key);

    if (secondFactorRequired) {
      return json(res, 200, {
        two_factor: twoFactorPayload,
        passkeys: passkeysPayload,
        sessions: [],
        security_events: [],
        security_preferences: null,
        second_factor_required: true,
      });
    }

    return json(res, 200, {
      two_factor: twoFactorPayload,
      passkeys: passkeysPayload,
      sessions: [
        {
          session_id: "session-current",
          device: "Mac",
          browser: "Chrome 141",
          ip_address: "127.0.0.1",
          created_at: "2026-08-20T09:00:00+07:00",
          last_used_at: "2026-08-27T09:00:00+07:00",
          current: true,
        },
        {
          session_id: "session-other",
          device: "iPhone",
          browser: "Safari 18",
          ip_address: "203.0.113.7",
          created_at: "2026-08-25T19:30:00+07:00",
          last_used_at: "2026-08-26T21:05:00+07:00",
          current: false,
        },
      ],
      security_events: [
        {
          id: "event-1",
          action: "SIGN_IN",
          severity: "info",
          ip_address: "127.0.0.1",
          created_at: "2026-08-27T09:00:00+07:00",
        },
      ],
      security_preferences: { signin_alerts_enabled: false },
      second_factor_required: false,
    });
  }

  // The proxy's on-demand verification gate. Both prefixes answer from the same
  // fixture flag; the proxy picks one by role.
  // A KYB submission. The real provider returns the verdict synchronously, so
  // there is no webhook to wait on: the attempt is terminal by the time this
  // responds, and the caller counts as approved from here on.
  // A personal identity check (ID card + selfie). Synchronous like the real
  // provider; the stub approves and records it for /gverify/kyc/status.
  if (path === "/gverify/kyc/verify" && method === "POST") {
    kycApproved.add(verificationScope(req, key));
    return json(res, 201, {
      verification_id: "00000000-0000-0000-0000-0000000000c1",
      status: "APPROVED",
      is_approved: true,
      rejection_reason: null,
      person_number: STUB_KYC_PERSON_NUMBER,
      full_name: user.full_name ?? null,
      date_of_birth: "01/01/1990",
      face_match_score: 0.93,
      created_at: new Date().toISOString(),
    });
  }

  if (path === "/gverify/kyc/handoff" && method === "POST") {
    // One token per scope: tests showing the same account's QR code in
    // parallel must not overwrite each other's entry.
    const scope = verificationScope(req, key);
    const token = `e2e-token-${scope}`;
    handoffTokens.set(token, { key, scope });
    return json(res, 201, {
      token,
      expires_in_seconds: 600,
      mode: "AUTOMATIC",
    });
  }

  if (path === "/gverify/kyb/verify" && method === "POST") {
    kybApproved.add(verificationScope(req, key));
    return json(res, 201, {
      verification_id: `00000000-0000-0000-0000-00000000kyb1`.slice(0, 36),
      status: "APPROVED",
      is_approved: true,
      rejection_reason: null,
      tax_code: user.kyb?.tax_code ?? null,
      license_code: null,
      business_name: user.kyb?.business_name ?? null,
      business_type: "Công ty Cổ phần",
      business_status: "Đang hoạt động",
      representatives: [],
      created_at: new Date().toISOString(),
    });
  }

  if (path === "/gverify/kyc/status" || path === "/gverify/kyb/status") {
    const scope = verificationScope(req, key);
    const approved =
      user.is_approved ||
      (path === "/gverify/kyb/status" && kybApproved.has(scope)) ||
      (path === "/gverify/kyc/status" && kycApproved.has(scope));
    // KYB additionally carries what the certificate OCR read, which the SME
    // project application prefills from. Null (not absent) when the fixture
    // has no certificate data — that is the real endpoint's shape too.
    const certificate =
      path === "/gverify/kyb/status"
        ? {
            business_name: user.kyb?.business_name ?? null,
            tax_code: user.kyb?.tax_code ?? null,
            company_address: user.kyb?.company_address ?? null,
            date_of_establishment: user.kyb?.date_of_establishment ?? null,
          }
        : {};
    // KYC additionally carries who was verified: the KYB identity step shows
    // the name and the last digits of the CCCD.
    const person =
      path === "/gverify/kyc/status" && approved
        ? {
            verification_id: "00000000-0000-0000-0000-0000000000c1",
            is_terminal: true,
            person_number: STUB_KYC_PERSON_NUMBER,
            full_name: user.full_name ?? null,
          }
        : {};
    return json(res, 200, {
      is_approved: approved,
      status: approved ? "APPROVED" : "PENDING",
      ...certificate,
      ...person,
    });
  }

  // --- Referrals (customer and admin) -----------------------------------------
  // Its own module (referrals.ts): the cookies that pick a referral state are
  // documented there.
  if (path.startsWith("/referrals/") || path.startsWith("/admin/referrals/")) {
    const handled = await handleReferrals({
      req,
      res,
      url,
      path,
      method,
      user,
      scope: (id) => verificationScope(req, id),
      readCookie,
      readBody,
      json,
    });
    if (handled) return;
  }

  // --- Notifications --------------------------------------------------------
  // Mutable per worker, like the other decision state: the point of the panel
  // is what happens when something is marked read, which a frozen fixture
  // cannot express. Keyed by user so the scoping the API enforces is visible
  // here too.
  if (path === "/notifications" && method === "GET") {
    const items = notificationsFor(key);
    return json(res, 200, {
      items,
      unread: items.filter((n) => n.read_at === null).length,
    });
  }

  const markReadMatch = path.match(/^\/notifications\/([^/]+)\/read$/);
  if (markReadMatch && method === "PATCH") {
    const target = notificationsFor(key).find((n) => n.id === markReadMatch[1]);
    if (!target) return json(res, 404, { detail: "Notification not found" });
    target.read_at = target.read_at ?? new Date().toISOString();
    return json(res, 200, target);
  }

  if (path === "/notifications/read-all" && method === "POST") {
    const unread = notificationsFor(key).filter((n) => n.read_at === null);
    for (const item of unread) item.read_at = new Date().toISOString();
    return json(res, 200, { updated: unread.length });
  }

  if (path === "/projects" && method === "GET") {
    return json(res, 200, projectsFor(key));
  }

  if (path === "/projects/public" && method === "GET") {
    return json(res, 200, STUB_PUBLIC_PROJECTS);
  }

  // --- Funding windows (ADR-009) -------------------------------------------
  // Reserving checks what the backend checks that a test can reach: the terms
  // were agreed in their current version and the amount is within the window.
  // Day-14 transfer rule: the stub investor is never locked.
  if (path === "/funding/me/standing" && method === "GET") {
    return json(res, 200, {
      status: "GOOD",
      no_show_count: 0,
      locked_at: null,
      unlock_requires: [],
      acknowledgement_sentence: null,
      top_up_pledges: [],
    });
  }

  // The SME's own funding rounds. No stub SME has an open round yet: approval
  // is not funding, so the dashboard shows its "nothing invested yet" state.
  if (path === "/funding/me/rounds" && method === "GET") {
    return json(res, 200, []);
  }

  // Payment details wait for the Investor Service Agreement, confirmed with a
  // one-time code.
  if (path === "/funding/me/investor-agreement" && method === "GET") {
    const signed = signedAgreement(req, key);
    return json(res, 200, {
      version: STUB_AGREEMENT_VERSION,
      required: signed === null,
      phone: STUB_AGREEMENT_PHONE,
      signed_at: signed?.signedAt ?? null,
      signed_version: signed ? STUB_AGREEMENT_VERSION : null,
      file_name: signed?.fileName ?? null,
      tranche_id: signed?.trancheId ?? null,
      signature_check: signed ? stubSignatureCheck(signed.signedAt) : null,
      party_b: STUB_PARTY_B,
    });
  }
  if (path === "/funding/me/investor-agreement/document" && method === "GET") {
    return pdfResponse(
      res,
      STUB_AGREEMENT_PDF,
      `FundLok-hop-dong-dich-vu-nha-dau-tu-${STUB_AGREEMENT_VERSION}.pdf`,
    );
  }
  if (path === "/funding/me/investor-agreement/signed" && method === "GET") {
    const signed = signedAgreement(req, key);
    return signed
      ? pdfResponse(res, signed.content, signed.fileName)
      : detail(res, 404, "No signed agreement");
  }
  const outdated = () =>
    json(
      res,
      409,
      { detail: "The Investor Service Agreement has changed" },
      { "x-error-code": "INVESTOR_AGREEMENT_OUTDATED" },
    );
  if (path === "/funding/me/investor-agreement/code" && method === "POST") {
    const body = await readBody(req);
    if (body.version !== STUB_AGREEMENT_VERSION) return outdated();
    const scope = verificationScope(req, key);
    const ticket = (fundingTickets.get(scope) ?? []).find(
      (t) => t.id === body.tranche_id,
    );
    if (!ticket) return detail(res, 404, "Ticket not found");
    // "Sent": every code is STUB_AGREEMENT_CODE.
    return json(res, 200, {
      phone: STUB_AGREEMENT_PHONE,
      channel: "zalo",
      expires_in: 300,
      resend_in: 60,
    });
  }
  if (path === "/funding/me/investor-agreement" && method === "POST") {
    const body = await readBody(req);
    if (body.version !== STUB_AGREEMENT_VERSION) return outdated();
    // Confirmed with the investor's own held commitment.
    const scope = verificationScope(req, key);
    const ticket = (fundingTickets.get(scope) ?? []).find(
      (t) => t.id === body.tranche_id,
    );
    if (!ticket) return detail(res, 404, "Ticket not found");
    if (body.code !== STUB_AGREEMENT_CODE) {
      return json(
        res,
        400,
        { detail: "Incorrect code" },
        { "x-error-code": "CODE_INCORRECT" },
      );
    }
    const fileName = `FundLok-hop-dong-dich-vu-nha-dau-tu-${ticket.reference_code}-${STUB_AGREEMENT_VERSION}.pdf`;
    const signed = {
      signedAt: new Date().toISOString(),
      fileName,
      trancheId: ticket.id,
      content: STUB_AGREEMENT_PDF,
    };
    investorAgreements.set(scope, signed);
    // That commitment's Annex, as filled in the agreement just confirmed.
    const fundingWindow = STUB_PUBLIC_PROJECTS.map((p) =>
      stubFundingWindow(stubListing(p)?.id ?? ""),
    ).find((w) => w?.id === ticket.window_id);
    if (fundingWindow) keepConfirmation(scope, ticket, fundingWindow);
    return json(res, 201, {
      version: STUB_AGREEMENT_VERSION,
      required: false,
      phone: STUB_AGREEMENT_PHONE,
      signed_at: signed.signedAt,
      signed_version: STUB_AGREEMENT_VERSION,
      file_name: fileName,
      tranche_id: ticket.id,
      signature_check: stubSignatureCheck(signed.signedAt),
      party_b: STUB_PARTY_B,
    });
  }
  // The Loan Contract the business signed for the listing behind this window.
  if (
    /^\/funding\/windows\/[^/]+\/loan-contract$/.test(path) &&
    method === "GET"
  ) {
    return pdfResponse(
      res,
      STUB_AGREEMENT_PDF,
      "FundLok-loan-contract-da-ky.pdf",
    );
  }
  const confirmationMatch =
    /^\/funding\/windows\/([^/]+)\/investment-confirmation$/.exec(path);
  if (confirmationMatch && method === "GET") {
    const project = STUB_PUBLIC_PROJECTS.find(
      (p) =>
        stubFundingWindow(stubListing(p)?.id ?? "")?.id ===
        confirmationMatch[1],
    );
    const fundingWindow = project
      ? stubFundingWindow(stubListing(project)?.id ?? "")
      : null;
    if (!project || !fundingWindow) {
      return detail(res, 404, "Window not found");
    }
    const amount = Number(url.searchParams.get("amount_vnd") ?? 0);
    return json(res, 200, {
      listing_id: fundingWindow.listing_id,
      listing_ref: fundingWindow.listing_id.split("-")[0].toUpperCase(),
      sme_name: project.legal_name,
      amount_vnd: amount,
      annual_rate_pct: fundingWindow.annual_rate_pct,
      term_months: fundingWindow.term_months,
      service_fee_vnd: Math.floor(
        (amount * 250 * fundingWindow.term_months) / (10_000 * 12),
      ),
      service_fee_bps_per_year: 250,
      expected_disbursement_date: new Date().toISOString().slice(0, 10),
    });
  }
  const windowMatch = /^\/funding\/listings\/([^/]+)\/window$/.exec(path);
  if (windowMatch && method === "GET") {
    const fundingWindow = stubFundingWindow(windowMatch[1]);
    return fundingWindow
      ? json(res, 200, fundingWindow)
      : detail(res, 404, "Window not found");
  }
  if (path === "/funding/me/tranches" && method === "GET") {
    return json(
      res,
      200,
      fundingTickets.get(verificationScope(req, key)) ?? [],
    );
  }
  const reserveMatch = /^\/funding\/windows\/([^/]+)\/reservations$/.exec(path);
  if (reserveMatch && method === "POST") {
    const body = await readBody(req);
    const fundingWindow = STUB_PUBLIC_PROJECTS.map((p) =>
      stubFundingWindow(stubListing(p)?.id ?? ""),
    ).find((w) => w?.id === reserveMatch[1]);
    if (!fundingWindow) return detail(res, 404, "Window not found");
    if (body.ack_risk_disclosure !== true) {
      return json(
        res,
        400,
        { detail: "The risk disclosure must be acknowledged" },
        { "x-error-code": "RISK_ACK_REQUIRED" },
      );
    }
    if (body.terms_version !== STUB_TERMS_VERSION) {
      return json(
        res,
        409,
        { detail: "The investing terms have changed" },
        { "x-error-code": "TERMS_OUTDATED" },
      );
    }
    const amount = Number(body.amount_vnd);
    if (amount < fundingWindow.min_ticket_vnd) {
      return json(
        res,
        409,
        { detail: "The amount is below the minimum ticket" },
        { "x-error-code": "BELOW_MIN_TICKET" },
      );
    }
    if (amount > fundingWindow.capacity_vnd) {
      return json(
        res,
        409,
        { detail: "The amount exceeds the remaining capacity" },
        { "x-error-code": "CAPACITY_EXCEEDED" },
      );
    }
    const scope = verificationScope(req, key);
    const ticket = {
      id: "60000000-0000-0000-0000-000000000001",
      window_id: fundingWindow.id,
      status: "SIGNED" as const,
      amount_vnd: amount,
      reference_code: "FLAB12CD34",
      hold_expires_at: new Date(Date.now() + 2 * 3600 * 1000).toISOString(),
      signed_at: new Date().toISOString(),
      attested_at: null,
    };
    fundingTickets.set(scope, [ticket]);
    // With the agreement signed, the Annex is kept now; at the first commitment
    // it is kept when the agreement (filled in with it) is confirmed.
    if (signedAgreement(req, key))
      keepConfirmation(scope, ticket, fundingWindow);
    return json(res, 201, ticket);
  }
  const confirmationDocMatch =
    /^\/funding\/tranches\/([^/]+)\/investment-confirmation(\/document)?$/.exec(
      path,
    );
  if (confirmationDocMatch && method === "GET") {
    const confirmation = trancheConfirmations.get(
      `${verificationScope(req, key)}.${confirmationDocMatch[1]}`,
    );
    if (!confirmation) {
      return detail(res, 404, "No investment confirmation for this ticket");
    }
    return confirmationDocMatch[2]
      ? pdfResponse(
          res,
          STUB_AGREEMENT_PDF,
          `FundLok-xac-nhan-dau-tu-${confirmation.reference_code}.pdf`,
        )
      : json(res, 200, confirmation);
  }
  const paymentMatch = /^\/funding\/tranches\/([^/]+)\/payment$/.exec(path);
  if (paymentMatch && method === "GET") {
    const ticket = (fundingTickets.get(verificationScope(req, key)) ?? []).find(
      (t) => t.id === paymentMatch[1],
    );
    if (!ticket) return detail(res, 404, "Tranche not found");
    // No payment details until the investor's agreement is signed.
    if (signedAgreement(req, key) === null) {
      return json(
        res,
        409,
        {
          detail: "Confirm the Investor Service Agreement with this commitment",
        },
        { "x-error-code": "INVESTOR_AGREEMENT_REQUIRED" },
      );
    }
    return json(res, 200, {
      bank_name: "Techcombank",
      bank_bin: "970407",
      account_number: "19036789012",
      account_name: "CONG TY DELTA FOODS",
      amount_vnd: ticket.amount_vnd,
      reference_code: ticket.reference_code,
      vietqr_payload: `00020101021238550010A000000727012500069704070111190367890120208QRIBFTTA530370454${String(ticket.amount_vnd).length.toString().padStart(2, "0")}${ticket.amount_vnd}5802VN62140810${ticket.reference_code}6304ABCD`,
      hold_expires_at: ticket.hold_expires_at,
      warning: "Pay from an account in your own name.",
    });
  }

  // --- Lite grading figures ------------------------------------------------
  // PUT /loans/applications/:id/figures. Echoes the body back the way the real
  // endpoint does, and enforces the one rule a test could otherwise not see
  // fail: required figures must actually be present. Everything finer-grained
  // (bounds, cross-field consistency) is the backend's job and is covered by
  // tests/loans/test_lite_grading_figures.py — duplicating it here would only
  // let the stub and the backend drift apart.
  if (
    /^\/loans\/applications\/[^/]+\/figures$/.test(path) &&
    method === "PUT"
  ) {
    const figures = await readBody(req);
    const required = [
      "revenue_last_12m",
      "revenue_prior_12m",
      "cogs_y1",
      "fixed_cost_y1",
      "variable_cost_excl_cogs_y1",
    ];
    const missing = required.filter(
      (field) => figures[field] === undefined || figures[field] === null,
    );
    if (missing.length > 0) {
      return json(res, 422, {
        detail: `Missing required figures: ${missing.join(", ")}`,
      });
    }
    return json(res, 200, {
      ...figures,
      figures_updated_at: "2026-09-06T23:59:00+07:00",
    });
  }

  // --- Underwriting ---------------------------------------------------------
  // NOT under /admin/ — the real route is /underwriting/*, and it is gated by
  // require_roles(Role.ADMIN) specifically: a SYSTEM_ADMIN is refused too.
  if (path === "/underwriting/score-runs" && method === "POST") {
    if (user.role !== "ADMIN") {
      return detail(res, 403, "Not authorized for this action");
    }
    const body = await readBody(req);
    const applicationId = String(body.application_id);
    // Like the real backend: a run moves the application to UNDER_REVIEW,
    // and it can be run again only while undecided and not locked.
    const application = adminApplications.get(applicationId) as
      Record<string, unknown> | undefined;
    if (application && application.admin_approval !== "PENDING") {
      return detail(
        res,
        409,
        "This application has been decided; its score is not re-run",
      );
    }
    if (adminScoreRuns.get(applicationId)?.status === "LOCKED") {
      return detail(
        res,
        409,
        "A locked score run already backs this application; it is not re-run",
      );
    }
    const runNumber = (adminScoreRunCounts.get(applicationId) ?? 0) + 1;
    adminScoreRunCounts.set(applicationId, runNumber);
    // One company has no financials behind it, so the engine declines to
    // grade it. That is a 201 with a decision, not an error — the operator
    // gets an answer, just not a score.
    const ungraded = applicationId.endsWith(STUB_ADMIN_ONLY_PROJECT.id);
    const run = ungraded
      ? {
          id: `run-${applicationId}`,
          application_id: applicationId,
          status: "READY",
          decision: "INSUFFICIENT_DATA",
          grade: null,
          pricing: null,
          fired_gates: [],
          versions: { engine: "1.0.0", params: "wb-v1-20260917" },
        }
      : {
          id: `run-${applicationId}`,
          application_id: applicationId,
          status: "READY",
          decision: "APPROVED",
          grade: { value: 75.91 },
          pricing: {
            interest_rate_pct: 13.93,
            target_payment_vnd: 534817122,
            target_daily_vnd: 4051644,
          },
          fired_gates: [],
          versions: { engine: "1.0.0", params: "wb-v1-20260917" },
        };
    // Each run is a new one, as in the real score_runs table.
    run.id = `run-${applicationId}-${runNumber}`;
    adminScoreRuns.set(applicationId, run);
    if (application) application.status = "UNDER_REVIEW";
    return json(res, 201, run);
  }

  // The engine's half of the gate. Admin only (SYSTEM_ADMIN is refused too),
  // like the real route, and only a READY run can be locked.
  const approveRunMatch = path.match(
    /^\/underwriting\/score-runs\/([^/]+)\/approve$/,
  );
  if (approveRunMatch && method === "POST") {
    if (user.role !== "ADMIN") {
      return detail(res, 403, "Not authorized for this action");
    }
    const found = [...adminScoreRuns.entries()].find(
      ([, run]) => run.id === approveRunMatch[1],
    );
    if (!found) return detail(res, 404, "Score run not found");
    const [applicationId, run] = found;
    if (run.status !== "LOCKED") {
      if (run.status !== "READY") {
        return detail(res, 400, "Score run must be READY to approve");
      }
      run.status = "LOCKED";
      run.locked_at = new Date().toISOString();
      activateIfBothHalves(applicationId);
    }
    return json(res, 200, {
      id: run.id,
      locked_at: run.locked_at ?? null,
      status: run.status,
    });
  }

  // --- Step-2 e-invoice preview -------------------------------------------
  // The real endpoint reads the raw .zip body. The stub cannot parse xlsx, so
  // it answers with a fixed 12-month year; a body containing "BROKEN" gets the
  // not-a-zip refusal, so a spec can drive the error path.
  if (path === "/uploads/einvoice-preview" && method === "POST") {
    const chunks: Buffer[] = [];
    for await (const chunk of req) chunks.push(chunk as Buffer);
    if (Buffer.concat(chunks).toString("latin1").includes("BROKEN")) {
      return json(
        res,
        422,
        { detail: "The upload is not a readable .zip" },
        { "x-error-code": "EINVOICE_NOT_A_ZIP" },
      );
    }
    const months = Array.from({ length: 12 }, (_, i) => {
      const month = ((8 + i) % 12) + 1;
      const year = 2025 + (8 + i >= 12 ? 1 : 0);
      return {
        period: `${String(month).padStart(2, "0")}/${year}`,
        revenue_vnd: 5_000_000_000 + i * 100_000_000,
      };
    });
    const amounts = months.map((m) => m.revenue_vnd);
    return json(res, 200, {
      seller_tax_code: "0312345678",
      period_start: months[0].period,
      period_end: months[11].period,
      months_covered: 12,
      monthly_revenue: months,
      revenue_last_12m: amounts.reduce((a, b) => a + b, 0),
      revenue_best_month: Math.max(...amounts),
      revenue_worst_month: Math.min(...amounts),
      conc_top1_pct: 9.99,
      conc_top3_pct: 22.29,
      warnings: [],
    });
  }

  // The step-4 read of the CIC report, shaped like the reference report: an
  // individual's, score 629, rank 2, 17 million of standard card debt.
  if (path === "/uploads/cic-preview" && method === "POST") {
    const chunks: Buffer[] = [];
    for await (const chunk of req) chunks.push(chunk as Buffer);
    if (Buffer.concat(chunks).toString("latin1").includes("BROKEN")) {
      return json(
        res,
        422,
        { detail: "This PDF is not a CIC credit report" },
        { "x-error-code": "CIC_NOT_CIC" },
      );
    }
    return json(res, 200, {
      subject_type: "individual",
      subject_name: "NGUYỄN VĂN MẪU",
      score: 629,
      rank: 2,
      rank_band: [622, 644],
      rank_label: "very_good",
      percentile: 85,
      scored_on: "2026-04-23",
      queried_on: "2026-05-07",
      age_days: 20,
      lenders: 1,
      debt_total_vnd_million: 17,
      debt_attention_vnd_million: 0,
      debt_bad_vnd_million: 0,
      negative_history: false,
      signed: false,
      warnings: [
        { code: "UNSIGNED", detail: "the PDF carries no digital signature" },
        { code: "INDIVIDUAL_REPORT", detail: "an individual's report" },
      ],
    });
  }

  // The read of the tax filings. Shaped like the reference FY2025 TT133
  // package: selling expense 0, nothing paid out to the owners. The body picks
  // the variant, since the stub cannot open a zip:
  //   NOVAT    the statement alone, no VAT declarations
  //   PARTIAL  declarations that stop a month short of the year before the stub
  //            invoices
  //   NOPROFIT a loss year, so there is no owners' share of profit to read
  //   LOSS     cost of goods sold above the stub invoices' revenue
  // anything else is the full 24 months and the reference statements.
  if (path === "/uploads/tax-filings-preview" && method === "POST") {
    const chunks: Buffer[] = [];
    for await (const chunk of req) chunks.push(chunk as Buffer);
    const body = Buffer.concat(chunks).toString("latin1");
    if (body.includes("BROKEN")) {
      return json(
        res,
        422,
        {
          detail:
            "No year-end financial statement (B02 package XML) in the .zip",
        },
        { "x-error-code": "TAXFILINGS_NO_STATEMENTS" },
      );
    }
    const vat = body.includes("NOVAT")
      ? []
      : stubVatSeries(body.includes("PARTIAL") ? 12 : 24);
    const noProfit = body.includes("NOPROFIT");
    const warnings: { code: string; detail: string }[] = [];
    if (noProfit) {
      warnings.push({
        code: "NO_PROFIT",
        detail: "net profit is not positive; owner withdrawal share left blank",
      });
    }
    return json(res, 200, {
      fiscal_year: 2025,
      regime: "TT133",
      signed: true,
      tax_code: "0312345678",
      // Below the stub invoices' 66.6bn year, so the costs leave a profit
      // (unless the body asks for a loss).
      cogs_y1: body.includes("LOSS") ? 70_000_000_000 : 40_000_000_000,
      owner_withdrawal_pct: noProfit ? null : 0,
      // Fixed cost = management expense (line 24) + financial expense (line 22);
      // a TT133 statement has no selling line, so variable cost is 0.
      fixed_cost_y1: 3_160_138_988 + 2_492_864_367,
      variable_cost_excl_cogs_y1: 0,
      admin_expense_vnd: 3_160_138_988,
      selling_expense_vnd: 0,
      financial_expense_vnd: 2_492_864_367,
      revenue_net_vnd: 70_000_000_000,
      net_profit_vnd: 1_491_457_916,
      interest_expense_vnd: 2_485_096_004,
      vat_months: vat.length,
      vat_period: vat.length
        ? `${vat[0].period}–${vat[vat.length - 1].period}`
        : null,
      vat_monthly_revenue: vat,
      warnings,
    });
  }

  // --- Admin ---------------------------------------------------------------
  // Guarded like the real backend: a non-admin session must get a 403 here, so
  // a test can prove the API is not the only thing keeping them out.
  if (path.startsWith("/admin/")) {
    if (user.role !== "ADMIN" && user.role !== "SYSTEM_ADMIN") {
      return detail(res, 403, "Not enough permissions");
    }

    if (path.startsWith("/admin/blog/")) {
      const store = blogStore(req, key);
      const now = new Date().toISOString();

      if (path === "/admin/blog/posts" && method === "GET") {
        const status = url.searchParams.get("status");
        const search = (url.searchParams.get("search") ?? "").toLowerCase();
        const page = Number(url.searchParams.get("page") ?? 1);
        const pageSize = Number(url.searchParams.get("page_size") ?? 20);
        const rows = [...store.values()]
          .filter((p) => !status || p.status === status)
          .filter((p) => !search || p.title.toLowerCase().includes(search))
          .sort((a, b) => b.updated_at.localeCompare(a.updated_at));
        return json(res, 200, {
          total: rows.length,
          page,
          page_size: pageSize,
          items: rows
            .slice((page - 1) * pageSize, page * pageSize)
            .map(blogSummary),
          search_console: {
            configured: true,
            last_synced_at: "2026-11-27T23:00:00Z",
            data_through: "2026-11-26",
            window_days: 28,
          },
        });
      }

      if (path === "/admin/blog/sitemap/submit" && method === "POST") {
        return json(res, 200, { submitted: true, reason: null });
      }

      if (path === "/admin/blog/posts" && method === "POST") {
        const body = await readBody(req);
        const title = String(body.title ?? "").trim();
        if (!title) return detail(res, 422, "title must not be blank");
        const base = slugify(title) || "bai-viet";
        let slug = base;
        const taken = new Set([...store.values()].map((p) => p.slug));
        for (let n = 2; taken.has(slug); n += 1) slug = `${base}-${n}`;
        stubBlogSequence += 1;
        const post: StubBlogPost = {
          id: `blog-${stubBlogSequence}`,
          slug,
          title,
          excerpt: "",
          status: "draft",
          cover_image_url: null,
          cover_alt: null,
          published_at: null,
          updated_at: now,
          created_at: now,
          reading_minutes: 1,
          view_count: 0,
          locale: "vi",
          seo_title: null,
          content: { type: "doc", content: [{ type: "paragraph" }] },
          version: 1,
          author_id: user.id,
          updated_by: user.id,
          focus_keyword: null,
          secondary_keywords: [],
        };
        store.set(post.id, post);
        return json(res, 201, post);
      }

      const postMatch = path.match(
        /^\/admin\/blog\/posts\/([^/]+)(?:\/(publish|unpublish))?$/,
      );
      if (postMatch) {
        const post = store.get(postMatch[1]);
        if (!post) return detail(res, 404, "Post not found");
        const action = postMatch[2];

        if (!action && method === "GET") return json(res, 200, post);

        if (!action && method === "DELETE") {
          if (post.status === "published") {
            return blogError(
              res,
              409,
              "BLOG_DELETE_PUBLISHED",
              "Unpublish the post before deleting it",
            );
          }
          store.delete(post.id);
          res.writeHead(204);
          return res.end();
        }

        if ((!action && method === "PUT") || (action && method === "POST")) {
          const body = await readBody(req);
          if (body.version !== post.version) {
            return blogError(
              res,
              409,
              "BLOG_VERSION_CONFLICT",
              "The post was changed by someone else",
            );
          }

          if (!action) {
            const slug = String(body.slug ?? "");
            if (post.published_at && slug !== post.slug) {
              return blogError(
                res,
                422,
                "BLOG_SLUG_LOCKED",
                "The slug cannot change after publishing",
              );
            }
            if (
              [...store.values()].some(
                (p) => p.id !== post.id && p.slug === slug,
              )
            ) {
              return blogError(res, 409, "BLOG_SLUG_TAKEN", "Slug is taken");
            }
            const { text, imagesOk } = blogText(body.content);
            if (!imagesOk) {
              return blogError(
                res,
                422,
                "BLOG_CONTENT_INVALID",
                "image must be uploaded through the editor",
              );
            }
            Object.assign(post, {
              title: String(body.title ?? "").trim(),
              slug,
              seo_title: (body.seo_title as string | null) ?? null,
              excerpt: String(body.excerpt ?? "").trim(),
              content: body.content as Record<string, unknown>,
              cover_image_url: (body.cover_image_url as string | null) ?? null,
              cover_alt: (body.cover_alt as string | null) ?? null,
              focus_keyword:
                String(body.focus_keyword ?? "")
                  .replace(/\s+/g, " ")
                  .trim() || null,
              secondary_keywords: Array.isArray(body.secondary_keywords)
                ? (body.secondary_keywords as string[])
                : [],
              reading_minutes: Math.max(
                1,
                Math.ceil(text.split(/\s+/).filter(Boolean).length / 200),
              ),
            });
          } else if (action === "publish" && post.status !== "published") {
            if (!post.title || !post.excerpt || !blogText(post.content).text) {
              return blogError(
                res,
                422,
                "BLOG_PUBLISH_INCOMPLETE",
                "A title, excerpt and body are required to publish",
              );
            }
            post.status = "published";
            post.published_at ??= now;
          } else if (action === "unpublish" && post.status !== "draft") {
            post.status = "draft";
          } else {
            // Publishing a published post (or the reverse) changes nothing.
            return json(res, 200, post);
          }
          post.version += 1;
          post.updated_at = now;
          post.updated_by = user.id;
          return json(res, 200, post);
        }
      }

      // Other posts with the same focus keyword, compared case-insensitively
      // (app/blog/service.py find_focus_keyword_usage).
      if (path === "/admin/blog/keyword-usage" && method === "GET") {
        const keyword = (url.searchParams.get("keyword") ?? "")
          .replace(/\s+/g, " ")
          .trim();
        const excludeId = url.searchParams.get("exclude_id");
        const key = keyword.toLocaleLowerCase("vi");
        const posts = [...store.values()]
          .filter(
            (p) =>
              p.id !== excludeId &&
              p.focus_keyword !== null &&
              p.focus_keyword.toLocaleLowerCase("vi") === key,
          )
          .map(({ id, slug, title, status }) => ({ id, slug, title, status }));
        return json(res, 200, { keyword, posts });
      }

      if (path === "/admin/blog/media/presign" && method === "POST") {
        const body = await readBody(req);
        const types: Record<string, string> = {
          "image/jpeg": "jpg",
          "image/png": "png",
          "image/webp": "webp",
        };
        const ext = types[String(body.content_type)];
        const size = Number(body.size_bytes);
        if (!ext || !(size > 0 && size <= 5 * 1024 * 1024)) {
          return detail(res, 422, "jpeg, png or webp up to 5 MB");
        }
        stubBlogSequence += 1;
        const mediaId = `media-${stubBlogSequence}`;
        return json(res, 200, {
          media_id: mediaId,
          // An R2-shaped host, so the page's CSP lets the browser PUT there;
          // admin-blog.spec.ts answers it with page.route().
          upload_url: `https://e2e-stub.r2.cloudflarestorage.com/fundlok-public/blog/${mediaId}.${ext}?X-Amz-Signature=stub`,
          public_url: `${STUB_BLOG_MEDIA}/${mediaId}.${ext}`,
        });
      }

      const confirmMatch = path.match(
        /^\/admin\/blog\/media\/([^/]+)\/confirm$/,
      );
      if (confirmMatch && method === "POST") {
        return json(res, 200, {
          media_id: confirmMatch[1],
          public_url: `${STUB_BLOG_MEDIA}/${confirmMatch[1]}.png`,
        });
      }
    }

    // The overview's "Transactions in progress": investors' transfers to a
    // business and a business's repayments to investors, waiting ones first.
    // Platform-wide totals for the overview's two boxes (FundLok
    // app/admin/analytics.py): the last 12 months end with this one.
    if (path === "/admin/funding/analytics" && method === "GET") {
      const months = Array.from({ length: 12 }, (_, i) => {
        const d = new Date();
        d.setUTCDate(1);
        d.setUTCMonth(d.getUTCMonth() - (11 - i));
        return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
      });
      const trend = (amounts: number[]) =>
        months.map((month, i) => ({ month, amount_vnd: amounts[i] ?? 0 }));
      return json(res, 200, {
        as_of: new Date().toISOString().slice(0, 10),
        investments: {
          invested_vnd: 1_200_000_000,
          investments: 31,
          investors: 24,
          businesses: 6,
          in_progress_vnd: 80_000_000,
          in_progress: 3,
          monthly: trend([
            0, 0, 0, 0, 0, 0, 50e6, 120e6, 180e6, 250e6, 300e6, 300e6,
          ]),
        },
        repayments: {
          repaid_vnd: 310_000_000,
          principal_repaid_vnd: 270_000_000,
          outstanding_principal_vnd: 930_000_000,
          days_due: 120,
          days_on_time: 117,
          late_days: 2,
          late_tickets: 2,
          monthly: trend([0, 0, 0, 0, 0, 0, 0, 20e6, 45e6, 70e6, 85e6, 90e6]),
        },
      });
    }

    if (path === "/admin/funding/transfers" && method === "GET") {
      const items = [
        {
          id: "7c2b9e14-3f6a-4d1b-8a52-0e9f1c3d5a71",
          window_id: "b1e2c3d4-0000-4000-8000-000000000001",
          project_id: "b1e2c3d4-0000-4000-8000-000000000002",
          project_name: "Quán Cà Phê Mẫu",
          investor_id: "b1e2c3d4-0000-4000-8000-000000000003",
          investor_email: "dautu@example.com",
          investor_full_name: "Nguyễn Văn Đầu Tư",
          amount_vnd: 20000000,
          reference_code: "FL-INV001",
          status: "ATTESTED",
          review_cause: null,
          void_reason: null,
          reserved_at: "2026-11-20T02:00:00.000Z",
          hold_expires_at: "2026-11-20T08:00:00.000Z",
          receipt_submitted_at: "2026-11-20T03:30:00.000Z",
          attested_at: "2026-11-20T03:30:00.000Z",
          confirmed_at: null,
          needs_action: true,
          transfer: { check_status: "AWAITING_FIELDS", system_check: null },
          dispute: null,
          expected: {},
        },
        {
          id: "7c2b9e14-3f6a-4d1b-8a52-0e9f1c3d5a72",
          window_id: "b1e2c3d4-0000-4000-8000-000000000001",
          project_id: "b1e2c3d4-0000-4000-8000-000000000002",
          project_name: "Quán Cà Phê Mẫu",
          investor_id: "b1e2c3d4-0000-4000-8000-000000000004",
          investor_email: "investor2@example.com",
          investor_full_name: "Trần Thị Hai",
          amount_vnd: 30000000,
          reference_code: "FL-INV002",
          status: "CONFIRMED",
          review_cause: null,
          void_reason: null,
          reserved_at: "2026-11-19T02:00:00.000Z",
          hold_expires_at: "2026-11-19T08:00:00.000Z",
          receipt_submitted_at: "2026-11-19T03:00:00.000Z",
          attested_at: "2026-11-19T03:00:00.000Z",
          confirmed_at: "2026-11-19T06:00:00.000Z",
          needs_action: false,
          transfer: { check_status: "MATCHED", system_check: null },
          dispute: null,
          expected: {},
        },
      ];
      return json(res, 200, {
        total: items.length,
        page: 1,
        page_size: 5,
        items,
      });
    }

    if (path === "/admin/funding/repayments" && method === "GET") {
      const items = [
        {
          id: "9a4d2f61-5b8c-4e7a-9d13-6c2b8e4f1a01",
          tranche_id: "7c2b9e14-3f6a-4d1b-8a52-0e9f1c3d5a72",
          window_id: "b1e2c3d4-0000-4000-8000-000000000001",
          project_name: "Quán Cà Phê Mẫu",
          reference_code: "FL-RP0001",
          tranche_amount_vnd: 30000000,
          tranche_paid_days: 3,
          tranche_total_days: 66,
          business: {
            id: "b1e2c3d4-0000-4000-8000-000000000005",
            full_name: "Công ty TNHH Bán Lẻ Mẫu",
            email: "owner@retail.vn",
          },
          investor: {
            id: "b1e2c3d4-0000-4000-8000-000000000004",
            full_name: "Trần Thị Hai",
            email: "investor2@example.com",
          },
          submitted_at: "2026-11-20T04:00:00.000Z",
          check_status: "AWAITING_FIELDS",
          needs_action: true,
          gross_vnd: 1500000,
          tax_withheld_vnd: 15000,
          net_vnd: 1485000,
          days: [],
          payee: null,
          payer: null,
          original_filename: "receipt.png",
          content_type: "image/png",
          open_report: false,
        },
      ];
      return json(res, 200, {
        total: items.length,
        page: 1,
        page_size: 5,
        items,
      });
    }

    if (path === "/admin/rates/investor-leads" && method === "GET") {
      const items = [
        {
          id: STUB_INVESTOR_LEAD_ID,
          reference: "FL-STUB42",
          created_at: "2026-09-27T07:30:00.000Z",
          full_name: "Trần Thị Nhà Đầu Tư",
          email: "investor.lead@example.com",
          phone: "0901 234 567",
          locale: "vi",
          amount_vnd: 1000000000,
          commitment_months: 12,
          risk_tier: "balanced",
          reinvestment_cadence: "monthly",
          bank_rate_pct: 12.0,
          loan_rate_pct: 14.0,
          net_per_loan_pct: 10.5,
          net_apy_pct: 17.27,
          estimated_return_vnd: 172704000,
          acknowledged_illustrative_at: "2026-09-27T07:29:00.000Z",
          consented_contact_at: "2026-09-27T07:30:00.000Z",
          signed_up_at: "2026-09-27T07:35:00.000Z",
          signup_amount_vnd: 1000000000,
          signup_commitment_months: 12,
          signup_risk_tier: "growth",
          signup_reinvestment_cadence: "daily",
          signup_net_apy_pct: 22.1,
          session_id: "sess_stub_456",
          ip_address: "127.0.0.1",
          user_agent: "Mozilla/5.0",
        },
      ];
      return json(res, 200, { total: 1, page: 1, page_size: 15, items });
    }

    if (path === "/admin/rates/inquiries" && method === "GET") {
      const items = [
        {
          id: "a98444f0-4591-4cf1-97b7-5f7564d8f161",
          created_at: "2026-09-26T15:45:00.000Z",
          created_at_formatted: "26/09/2026 22:45",
          industry: "retail_fmcg",
          industry_display: "Retail FMCG",
          operating_months: 36,
          employee_count: 25,
          tenure_staff_display: "36 mos / 25 staff",
          revenue_l12m: 4000000000,
          revenue_l12m_formatted: "4.000.000.000 ₫",
          revenue_prev_12m: 3200000000,
          cogs_l12m: 2400000000,
          fixed_costs_l12m: 600000000,
          variable_costs_l12m: 300000000,
          yoy_growth_pct: 25.0,
          yoy_growth_display: "+25.0%",
          requested_amount: 800000000,
          tenor_months: 6,
          loan_ask_display: "800M ₫ / 6 mos",
          estimated_rate_min: 1.2,
          estimated_rate_max: 1.8,
          calculated_rate_display: "1.2% - 1.8% / mo",
          risk_tier: "TIER_A",
          tier_display: "Tier A",
          calculated_monthly_payment: 142933333,
          calculated_monthly_payment_formatted: "142.933.333 ₫",
          session_id: "sess_stub_123",
          ip_address: "127.0.0.1",
          user_agent: "Mozilla/5.0",
          full_name: "Lê Thị Chủ Shop",
          company_name: "Công ty TNHH Bán Lẻ Mẫu",
          email: "owner@retail.vn",
          phone: "0912 345 678",
          consented_contact_at: "2026-09-26T15:45:00.000Z",
        },
        {
          // A lead from the illustrative /rate quiz (FundLok #137): no
          // calculator figures, its answers in the quiz fields and the
          // display strings, plus the ad tracking from the landing URL.
          id: "5d1f0c2e-8b7a-4e3c-9f10-2a6b7c8d9e01",
          source: "QUIZ",
          created_at: "2026-11-20T03:10:00.000Z",
          created_at_formatted: "20/11/2026 10:10",
          industry: "Food & Beverage",
          industry_display: "Food & Beverage",
          operating_months: null,
          employee_count: null,
          tenure_staff_display: "1–3 yrs (quiz)",
          revenue_l12m: null,
          revenue_l12m_formatted: "100.000.000 ₫ / mo",
          revenue_prev_12m: null,
          cogs_l12m: null,
          fixed_costs_l12m: null,
          variable_costs_l12m: null,
          yoy_growth_pct: null,
          yoy_growth_display: "—",
          requested_amount: 50000000,
          tenor_months: 3,
          loan_ask_display: "50M ₫ / 3 mos",
          estimated_rate_min: 1.21,
          estimated_rate_max: 1.21,
          calculated_rate_display: "1.21% / mo",
          risk_tier: null,
          tier_display: "Quiz",
          calculated_monthly_payment: null,
          calculated_monthly_payment_formatted: null,
          session_id: "sess_stub_quiz",
          ip_address: "127.0.0.1",
          user_agent: "Mozilla/5.0",
          full_name: "Phạm Văn Quiz",
          company_name: null,
          email: null,
          phone: "0987 654 321",
          consented_contact_at: "2026-11-20T03:10:00.000Z",
          monthly_revenue: 100000000,
          operating_band: "Y1_3",
          quiz_outcome: "QUOTED",
          quiz_params_version: "sme-quiz-v1",
          utm_source: "facebook",
          utm_medium: "paid_social",
          utm_campaign: "sme-rate-quiz-nov",
          utm_content: null,
          utm_term: null,
          fbclid: "IwAR0stub",
        },
      ];
      return json(res, 200, {
        total: items.length,
        page: 1,
        page_size: 20,
        items,
      });
    }

    const rateInquiryDetailMatch = path.match(
      /^\/admin\/rates\/inquiries\/([^/]+)$/,
    );
    if (rateInquiryDetailMatch && method === "GET") {
      return json(res, 200, {
        id: rateInquiryDetailMatch[1],
        created_at: "2026-09-26T15:45:00.000Z",
        created_at_formatted: "26/09/2026 22:45",
        industry: "retail_fmcg",
        industry_display: "Retail FMCG",
        operating_months: 36,
        employee_count: 25,
        tenure_staff_display: "36 mos / 25 staff",
        revenue_l12m: 4000000000,
        revenue_l12m_formatted: "4.000.000.000 ₫",
        revenue_prev_12m: 3200000000,
        cogs_l12m: 2400000000,
        fixed_costs_l12m: 600000000,
        variable_costs_l12m: 300000000,
        yoy_growth_pct: 25.0,
        yoy_growth_display: "+25.0%",
        requested_amount: 800000000,
        tenor_months: 6,
        loan_ask_display: "800M ₫ / 6 mos",
        estimated_rate_min: 1.2,
        estimated_rate_max: 1.8,
        calculated_rate_display: "1.2% - 1.8% / mo",
        risk_tier: "TIER_A",
        tier_display: "Tier A",
        calculated_monthly_payment: 142933333,
        calculated_monthly_payment_formatted: "142.933.333 ₫",
        session_id: "sess_stub_123",
        ip_address: "127.0.0.1",
        user_agent: "Mozilla/5.0",
      });
    }

    if (path === "/admin/overview" && method === "GET") {
      const mode =
        url.searchParams.get("mode") === "projects" ? "projects" : "users";
      const items =
        mode === "projects"
          ? adminProjects()
          : STUB_ADMIN_USERS.map((u) => ({
              ...u,
              status: adminUserStatuses.get(u.id) ?? u.status,
            }));
      const search = url.searchParams.get("search");
      const filtered = search
        ? items.filter((row) =>
            JSON.stringify(row).toLowerCase().includes(search.toLowerCase()),
          )
        : items;

      return json(res, 200, {
        stats: STUB_ADMIN_STATS,
        mode,
        table: {
          items: filtered,
          total: filtered.length,
          page: Number(url.searchParams.get("page") ?? 1),
          page_size: Number(url.searchParams.get("page_size") ?? 20),
        },
      });
    }

    // --- Admin project preview: the two-approval gate --------------------- //
    // Mutable, like the 2FA block above and for the same reason: the whole
    // point of the panel is what happens when a decision flips, which a
    // stateless fixture cannot express.
    const userStatusMatch = path.match(/^\/admin\/users\/([^/]+)\/status$/);
    if (userStatusMatch && method === "PATCH") {
      const body = await readBody(req);
      const target = STUB_ADMIN_USERS.find((u) => u.id === userStatusMatch[1]);
      if (!target) return json(res, 404, { detail: "User not found" });
      // The server's two guards, mirrored so the suite can assert the UI
      // respects them rather than only that it renders them.
      if (target.id === user.id) {
        return json(res, 409, {
          detail: "You cannot change your own account status",
        });
      }
      if (
        ["ADMIN", "SYSTEM_ADMIN"].includes(String(target.role)) &&
        user.role !== "SYSTEM_ADMIN"
      ) {
        return json(res, 403, {
          detail: "Only a system admin can change an admin account's status",
        });
      }
      adminUserStatuses.set(target.id, String(body.status));
      return json(res, 200, {
        ...target,
        status: String(body.status),
      });
    }

    // Bank-account review: the queue and the approve/reject decision.
    if (path === "/admin/payment-accounts" && method === "GET") {
      const status = url.searchParams.get("status") ?? "PENDING";
      const rows = stubAdminPaymentAccounts().map((row) => {
        const decided = paymentAccountDecisions.get(
          verificationScope(req, row.id),
        );
        return {
          ...row,
          status: decided?.status ?? "PENDING",
          rejection_reason:
            decided?.status === "REJECTED" ? decided.note : null,
          approved_at: decided?.at ?? null,
          approved_by_email: decided?.by ?? null,
        };
      });
      return json(
        res,
        200,
        status === "ALL" ? rows : rows.filter((r) => r.status === status),
      );
    }
    const paymentDecisionMatch = path.match(
      /^\/admin\/payment-accounts\/([^/]+)\/decision$/,
    );
    if (paymentDecisionMatch && method === "POST") {
      const body = await readBody(req);
      const row = stubAdminPaymentAccounts().find(
        (r) => r.id === paymentDecisionMatch[1],
      );
      if (!row) return json(res, 404, { detail: "Bank account not found" });
      const key = verificationScope(req, row.id);
      if (paymentAccountDecisions.has(key)) {
        return json(
          res,
          409,
          { detail: "This account has already been decided" },
          { "x-error-code": "ALREADY_DECIDED" },
        );
      }
      const note = String(body.note ?? "").trim() || null;
      if (body.decision === "REJECTED" && !note) {
        return json(
          res,
          422,
          { detail: "Give the reason for rejecting this bank account" },
          { "x-error-code": "REASON_REQUIRED" },
        );
      }
      const decided = {
        status: body.decision as "APPROVED" | "REJECTED",
        note,
        by: user.email,
        at: new Date().toISOString(),
      };
      paymentAccountDecisions.set(key, decided);
      return json(res, 200, {
        ...row,
        status: decided.status,
        rejection_reason: decided.status === "REJECTED" ? note : null,
        approved_at: decided.at,
        approved_by_email: decided.by,
      });
    }

    const projectDetailMatch = path.match(/^\/admin\/projects\/([^/]+)$/);
    if (projectDetailMatch && method === "GET") {
      const detail = adminProjectDetail(projectDetailMatch[1]);
      if (!detail) return json(res, 404, { detail: "Project not found" });
      return json(res, 200, detail);
    }

    const decisionMatch = path.match(
      /^\/admin\/applications\/([^/]+)\/decision$/,
    );
    if (decisionMatch && method === "POST") {
      const body = await readBody(req);
      const application = adminApplications.get(decisionMatch[1]);
      if (!application)
        return json(res, 404, { detail: "Application not found" });
      if (application.admin_approval !== "PENDING") {
        return json(res, 409, {
          detail: `Application has already been ${application.admin_approval.toLowerCase()}`,
        });
      }
      const missing = missingDocumentsFor(decisionMatch[1]);
      if (body.decision === "APPROVED" && missing.length > 0) {
        return json(
          res,
          409,
          { detail: `Required documents missing: ${missing.join(", ")}` },
          { "x-error-code": "DOCUMENTS_MISSING" },
        );
      }
      application.admin_approval = String(body.decision);
      application.decision_note = (body.note as string) ?? null;
      application.decided_at = new Date().toISOString();
      if (body.decision === "APPROVED") activateIfBothHalves(decisionMatch[1]);
      return json(res, 200, application);
    }

    const resolveMatch = path.match(
      /^\/admin\/kyb-verifications\/([^/]+)\/resolve$/,
    );
    if (resolveMatch && method === "POST") {
      const body = await readBody(req);
      const attempt = adminKybAttempts.get(resolveMatch[1]);
      if (!attempt)
        return json(res, 404, { detail: "KYB verification not found" });
      if (attempt.status !== "MANUAL_REVIEW") {
        return json(res, 409, {
          detail: "Only a MANUAL_REVIEW attempt can be resolved",
        });
      }
      attempt.status = String(body.decision);
      attempt.is_approved = attempt.status === "APPROVED";
      if (attempt.status === "REJECTED") {
        attempt.rejection_reason = (body.note as string) ?? null;
      }
      return json(res, 200, attempt);
    }

    // --- Admin KYC review -------------------------------------------------- //
    // Mutable per attempt id; see STUB_KYC_REVIEWS for why each settling test
    // owns its own row. Mirrors app/admin/service.py's rules: approving needs
    // a note, only MANUAL_REVIEW settles, and the investor-facing reason on a
    // rejection is fixed, never the note.
    if (path === "/admin/kyc-verifications" && method === "GET") {
      // One status, or ALL (in review, approved, rejected), in pages: waiting
      // attempts first, as app/admin/service.py's _review_page orders them.
      const status = url.searchParams.get("status") ?? "MANUAL_REVIEW";
      const page = Number(url.searchParams.get("page") ?? 1);
      const pageSize = Number(url.searchParams.get("page_size") ?? 20);
      const rows = [...kycReviews.values()]
        .filter((row) =>
          status === "ALL"
            ? ["MANUAL_REVIEW", "APPROVED", "REJECTED"].includes(row.status)
            : row.status === status,
        )
        .sort(
          (a, b) =>
            Number(b.status === "MANUAL_REVIEW") -
            Number(a.status === "MANUAL_REVIEW"),
        );
      return json(res, 200, {
        items: rows.slice((page - 1) * pageSize, page * pageSize),
        total: rows.length,
        page,
        page_size: pageSize,
        total_pages: Math.ceil(rows.length / pageSize),
      });
    }

    const kycImageMatch = path.match(
      /^\/admin\/kyc-verifications\/([^/]+)\/images\/([^/]+)$/,
    );
    if (kycImageMatch && method === "GET") {
      if (!kycReviews.has(kycImageMatch[1])) {
        return json(res, 404, { detail: "KYC verification not found" });
      }
      // The back of the card "was not stored": retention is best-effort, and
      // the panel has to render that case.
      if (kycImageMatch[2] === "id_back") {
        return json(res, 404, { detail: "This image was not stored" });
      }
      return json(res, 200, {
        url: STUB_KYC_IMAGE_URL,
        expires_in: 600,
        content_type: "image/png",
      });
    }

    const kycDetailMatch = path.match(/^\/admin\/kyc-verifications\/([^/]+)$/);
    if (kycDetailMatch && method === "GET") {
      const row = kycReviews.get(kycDetailMatch[1]);
      if (!row) return json(res, 404, { detail: "KYC verification not found" });
      return json(res, 200, row);
    }

    const kycResolveMatch = path.match(
      /^\/admin\/kyc-verifications\/([^/]+)\/resolve$/,
    );
    if (kycResolveMatch && method === "POST") {
      const body = await readBody(req);
      const row = kycReviews.get(kycResolveMatch[1]);
      if (!row) return json(res, 404, { detail: "KYC verification not found" });
      if (row.status !== "MANUAL_REVIEW") {
        return json(res, 409, {
          detail: `Only a MANUAL_REVIEW attempt can be resolved (this one is ${row.status})`,
        });
      }
      const note = String(body.note ?? "").trim();
      if (body.decision === "APPROVED" && !note) {
        return json(res, 400, {
          detail: "A note is required to approve a flagged verification",
        });
      }
      row.status = String(body.decision);
      row.is_approved = row.status === "APPROVED";
      row.rejection_reason =
        row.status === "APPROVED"
          ? null
          : "We could not complete your identity verification. Please contact support.";
      return json(res, 200, row);
    }

    if (path === "/admin/audit-logs" && method === "GET") {
      return json(res, 200, STUB_AUDIT_LOGS);
    }
  }

  // Maintenance toggle. Deliberately NOT persisted: the flag is global to the
  // app server and cached for 5s in middleware.service.ts, so a test that
  // flipped it would change every other test running in parallel. The write is
  // accepted and echoed so the admin screen's happy path can be exercised
  // without turning maintenance on for anyone else.
  if (path === "/system/maintenance" && method === "PUT") {
    if (user.role !== "SYSTEM_ADMIN") {
      return detail(res, 403, "Not enough permissions");
    }
    const body = await readBody(req);
    return json(res, 200, {
      enabled: body.enabled === true,
      message: (body.message as string | null) ?? null,
      updated_at: "2026-08-27T09:00:00+07:00",
      updated_by: user.email,
    });
  }

  // Loud on purpose: a 404 here means the frontend reads an endpoint the stub
  // does not know about, and the test that hit it should say so rather than
  // silently rendering an error state.
  console.warn(`[stub-api] unhandled ${method} ${path}`);
  return detail(res, 404, `Stub API has no handler for ${method} ${path}`);
});

server.listen(PORT, () => {
  console.log(`[stub-api] listening on http://127.0.0.1:${PORT}`);
});
