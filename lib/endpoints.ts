// All API calls go through the Next.js proxy at /api/*.
// Next.js rewrites /api/* → http://127.0.0.1:8000/* server-side,
// so the browser only ever talks to localhost:3000 — same origin,
// which means httpOnly cookies are sent automatically on every request.
export const API_URL = "/api";

export const APP_URL =
  process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

export const AUTH_ENDPOINTS = {
  login: "/auth/login",
  register: "/auth/register",
  oauthLogin: "/auth/oauth/login",
  refresh: "/auth/refresh",
  logout: "/auth/logout",
  verifyEmail: (token: string) => `/auth/verify-email?token=${token}`,
  resendVerification: "/auth/resend-verification",
  forgotPassword: "/auth/forgot-password",
  resetPassword: "/auth/reset-password",
  // Security screen: live sign-ins and the account's security history.
  securityOverview: "/auth/security-overview",
  sessions: "/auth/sessions",
  revokeSession: (sessionId: string) => `/auth/sessions/${sessionId}/revoke`,
  revokeOtherSessions: "/auth/sessions/revoke-others",
  securityEvents: "/auth/security-events",
  // Two-factor auth. `twoFactorLogin` is the only one reachable without a
  // session: it trades the challenge token from POST /auth/login for one.
  twoFactor: "/auth/2fa",
  twoFactorSetup: "/auth/2fa/setup",
  twoFactorEnable: "/auth/2fa/enable",
  twoFactorDisable: "/auth/2fa/disable",
  twoFactorLogin: "/auth/login/2fa",
  // Passkeys (WebAuthn). The two `passkeyLogin*` routes are reachable without
  // a session — that is the point of them; everything else requires one.
  passkeys: "/auth/passkeys",
  passkeyRegisterOptions: "/auth/passkeys/register/options",
  passkeyRegisterVerify: "/auth/passkeys/register/verify",
  passkeyDelete: (id: string) => `/auth/passkeys/${id}`,
  passkeyLoginOptions: "/auth/passkeys/login/options",
  passkeyLoginVerify: "/auth/passkeys/login/verify",
} as const;

// Accepting the Terms & Services and data consent at sign-up (Contract 1).
export const CONSENT_ENDPOINTS = {
  status: "/consent/status",
  accept: "/consent/accept",
} as const;

export const USER_ENDPOINTS = {
  me: "/users/me",
  // Sets the role for a user who registered/logged in without one.
  selectRole: "/users/me/role",
  // Marks the first-run dashboard walkthrough as seen for this account.
  completeOnboardingTour: "/users/me/onboarding-tour/complete",
  avatarPresign: "/users/me/avatar/presign",
  avatarConfirm: "/users/me/avatar/confirm",
  // Sets a FIRST password on an account created without one (OAuth sign-in).
  // Changing an existing password is /auth/forgot-password → reset-password.
  setPassword: "/users/me/password",
  // Changing an EXISTING password is a different endpoint: it requires the
  // current one, because a session alone must not be enough to take an account
  // over. See app/users/router.py.
  changePassword: "/users/me/password/change",
  securityPreferences: "/users/me/security-preferences",
  // Phone verification by one-time code sent by Zalo ZNS. A new
  // account proves a number here before it may choose a role.
  phoneSendCode: "/users/me/phone/send-code",
  phoneVerify: "/users/me/phone/verify",
} as const;

// Bank accounts a user pays from or is paid into (HANDOFF-04 Epic 0). Saved
// accounts are approved at once; there is no review step.
export const PAYMENT_ACCOUNT_ENDPOINTS = {
  banks: "/direct-transfer/banks",
  list: "/payment-accounts",
  create: "/payment-accounts",
  // Reads bank + account number from the text of a bank-app QR (decoded in the browser).
  parseVietQr: "/payment-accounts/parse-vietqr",
  vietQr: (id: string) => `/payment-accounts/${id}/vietqr`,
} as const;

// Investing through a project's funding window (ADR-009): the investor holds an
// amount, agrees to the investing terms, then pays the business directly.
export const FUNDING_ENDPOINTS = {
  // The investor's money in and out, and the portfolio month by month.
  myTransactions: "/funding/me/transactions",
  myAnalytics: "/funding/me/analytics",
  // The business's money in and out, and its loan.
  businessTransactions: "/funding/me/business-transactions",
  businessAnalytics: "/funding/me/business-analytics",
  window: (listingId: string) => `/funding/listings/${listingId}/window`,
  // Reserves the amount and signs the acceptance in one call; needs an
  // Idempotency-Key header.
  reserve: (windowId: string) => `/funding/windows/${windowId}/reservations`,
  // Commit-then-accept rounds (Money flow FINAL v1.0): a pledge is pressing
  // Confirm (nothing signed, no money moves), withdrawable until the end of
  // Day 12; needs an Idempotency-Key header.
  commit: (windowId: string) => `/funding/windows/${windowId}/commitments`,
  // ?window_id= : the investor's own pledges to a round, newest first.
  myCommitments: "/funding/me/commitments",
  withdrawCommitment: (commitmentId: string) =>
    `/funding/commitments/${commitmentId}/withdraw`,
  // The business accepts or declines on Day 13 (Idempotency-Key header).
  windowDecision: (windowId: string) => `/funding/windows/${windowId}/decision`,
  // Day 13 (Money flow FINAL v1.0): each investor's loan contract, generated
  // at 00:00 from the final pledge list. The business downloads each one,
  // signs it with its enterprise digital signature and uploads it back
  // (accepting means signing); the guarantor signs them all with one Zalo code.
  windowLoanContracts: (windowId: string) =>
    `/funding/windows/${windowId}/loan-contracts`,
  windowLoanContractDocument: (windowId: string, contractId: string) =>
    `/funding/windows/${windowId}/loan-contracts/${contractId}/document`,
  windowLoanContractSigned: (windowId: string, contractId: string) =>
    `/funding/windows/${windowId}/loan-contracts/${contractId}/signed`,
  windowGuarantorCode: (windowId: string) =>
    `/funding/windows/${windowId}/loan-contracts/guarantor-code`,
  windowGuarantorSignature: (windowId: string) =>
    `/funding/windows/${windowId}/loan-contracts/guarantor-signature`,
  // The Investor Service Agreement (Contract 4): GET whether it must still be
  // confirmed with the next commitment; POST {version, tranche_id, code} to
  // confirm it with the one-time code (the investor's signature). The PDF to
  // read, filled in with the investor's details, and the copy kept once
  // confirmed.
  investorAgreement: "/funding/me/investor-agreement",
  // POST {version, tranche_id}: sends the one-time code by Zalo to the phone
  // number on the investor's account.
  investorAgreementCode: "/funding/me/investor-agreement/code",
  investorAgreementDocument: "/funding/me/investor-agreement/document",
  investorAgreementSigned: "/funding/me/investor-agreement/signed",
  // The Loan Contract (Contract 5) the business and its guarantor signed for
  // this listing, as a PDF: read before committing. 404 when it has none.
  windowLoanContract: (windowId: string) =>
    `/funding/windows/${windowId}/loan-contract`,
  // The Investment Confirmation (the agreement's Annex) for an amount on a
  // window, as it will be signed: ?amount_vnd=
  investmentConfirmation: (windowId: string) =>
    `/funding/windows/${windowId}/investment-confirmation`,
  // The business's account, the exact amount, the memo and the VietQR.
  payment: (trancheId: string) => `/funding/tranches/${trancheId}/payment`,
  // POST: a new QR with a new code, valid 15 minutes (Day-14 transfer rule).
  newQr: (trancheId: string) => `/funding/tranches/${trancheId}/qr`,
  // Day 14 on a commit-then-accept round (Money flow FINAL v1.0): the
  // investor's own loan contract; POST .../code sends a Zalo code; POST
  // {code, click_to_sign} signs it (and the Investor Service Agreement the
  // first time). The VietQR opens only after.
  trancheContract: (trancheId: string) =>
    `/funding/tranches/${trancheId}/contract`,
  trancheContractCode: (trancheId: string) =>
    `/funding/tranches/${trancheId}/contract/code`,
  // The investor's standing (GOOD / LOCKED / CLOSED) and top-up pledges, and
  // POST {acknowledgement} to unlock after a fresh eKYC.
  standing: "/funding/me/standing",
  standingUnlock: "/funding/me/standing/unlock",
  // The Investment Confirmation (Annex) kept when the investor agreed to this
  // ticket: its values, and the filled-in PDF.
  trancheConfirmation: (trancheId: string) =>
    `/funding/tranches/${trancheId}/investment-confirmation`,
  trancheConfirmationDocument: (trancheId: string) =>
    `/funding/tranches/${trancheId}/investment-confirmation/document`,
  myTranches: "/funding/me/tranches",
  // The investor's bank receipt for their transfer (multipart `file`).
  receipt: (trancheId: string) => `/funding/tranches/${trancheId}/receipt`,
  // The business's side: its rounds and tickets (investors masked), and
  // closing early once the minimum is confirmed.
  myRounds: "/funding/me/rounds",
  // Its daily repayments to investors: projected until the loan forms.
  repaymentPlan: (windowId: string) =>
    `/funding/me/rounds/${windowId}/repayment-plan`,
  closeEarly: (windowId: string) => `/funding/windows/${windowId}/close-early`,
  reportMissingTransfer: (trancheId: string) =>
    `/funding/tranches/${trancheId}/report-missing`,
  // The business's own screenshot of the money arriving (multipart `file`).
  smeReceipt: (trancheId: string) =>
    `/funding/tranches/${trancheId}/sme-receipt`,
  // The 30-day dispute after an automatic confirmation (multipart
  // `statement`, `file`: the bank statement).
  disputeTransfer: (trancheId: string) =>
    `/funding/tranches/${trancheId}/dispute`,
} as const;

// Daily repayment once a round has formed its loan: what the business owes each
// investor today (one VietQR per investor), marking days paid, and a ticket's
// whole schedule.
export const REPAYMENT_ENDPOINTS = {
  today: "/repayment/today",
  schedule: (trancheId: string) => `/repayment/tranches/${trancheId}/schedule`,
  reportMissing: (dayId: string) => `/repayment/days/${dayId}/report-missing`,
  // Before the loan forms: what a confirmed ticket's days would be.
  projection: (trancheId: string) =>
    `/repayment/tranches/${trancheId}/projection`,
  // The business's side of one investment: what is due now, and paying it
  // with the transfer receipt.
  due: (trancheId: string) => `/repayment/tranches/${trancheId}/due`,
  pay: (trancheId: string) => `/repayment/tranches/${trancheId}/pay`,
  // The business's monthly revenue filing for an automatic extension.
  extensionFilings: (windowId: string) =>
    `/repayment/rounds/${windowId}/extension-filings`,
  // The investor's side: the receipts businesses uploaded for paying them,
  // and confirming the money arrived.
  receipts: "/repayment/receipts",
  confirmReceipt: (receiptId: string) =>
    `/repayment/receipts/${receiptId}/confirm`,
} as const;

export const PROJECT_ENDPOINTS = {
  list: "/projects",
  create: "/projects",
  repeat: "/projects/repeat",
  public: "/projects/public",
} as const;

// Public marketing contact form. No session needed — the backend gates it on
// Cloudflare Turnstile instead.
export const CONTACT_ENDPOINTS = {
  submit: "/contact",
} as const;

export const FILES_ENDPOINTS = {
  presign: "/files/presign",
  commit: (fileId: string) => `/files/${fileId}/commit`,
} as const;

export const UPLOADS_ENDPOINTS = {
  initUpload: "/uploads/init-upload",
  confirm: "/uploads/confirm",
  // Reads the e-invoice zip the moment it is picked, to prefill step 2.
  einvoicePreview: "/uploads/einvoice-preview",
  // Reads the tax filings (statement XML, or the folder .zip) to prefill step 2.
  taxFilingsPreview: "/uploads/tax-filings-preview",
  cicPreview: "/uploads/cic-preview",
} as const;

export const LOANS_ENDPOINTS = {
  /**
   * Indicative rate for a visitor with no account (the public /rate page).
   * Unauthenticated and stateless: it stores nothing and returns a band, never
   * a single rate. The engine runs server-side because the reference rate and
   * the rating formula are internal pricing inputs.
   */
  rateEstimate: "/loans/rate-estimate",
  submit: (applicationId: string) =>
    `/loans/applications/${applicationId}/submit`,
  /**
   * Self-reported figures for the Lite grading path (replaces the VAT and
   * annual-financials uploads). NOTE: not implemented on the backend yet —
   * `loan_applications` has no columns for these (see
   * app/lending/models.py), so this needs a migration + route before it
   * returns anything but 404.
   */
  figures: (applicationId: string) =>
    `/loans/applications/${applicationId}/figures`,
  /**
   * The SME Service Agreement as a PDF, filled in with the SME's verified
   * details and the application's amount, term and (once approved) rate. The
   * owning SME only.
   */
  serviceAgreement: (applicationId: string) =>
    `/loans/applications/${applicationId}/service-agreement`,
  /**
   * The Standing Offer to Conclude Loan Contracts as a PDF, filled in with the
   * SME, its Personal Guarantor and the approved terms. 409 SIGNING_NOT_OPEN
   * until FundLok approves the request. The owning SME only.
   */
  standingOffer: (applicationId: string) =>
    `/loans/applications/${applicationId}/standing-offer`,
  /**
   * The Loan Contract template (Contract 5) as a PDF, filled in with the SME,
   * its Personal Guarantor and the approved terms; each Investor's own
   * contract is generated from it at commitment. 409 SIGNING_NOT_OPEN until
   * FundLok approves the request, 409 SIGNING_OFFER_FIRST until the Standing
   * Offer is signed (it cites the Offer's date). The owning SME only.
   */
  loanContract: (applicationId: string) =>
    `/loans/applications/${applicationId}/loan-contract`,
  /**
   * PUT { address }: the Personal Guarantor's address, for the Standing Offer
   * and the Loan Contract when the eKYC carries none. 409
   * SIGNING_ALREADY_SIGNED once either is signed.
   */
  guarantorAddress: (applicationId: string) =>
    `/loans/applications/${applicationId}/guarantor-address`,
  /** GET: where signing the three listing documents stands. */
  listingDocuments: (applicationId: string) =>
    `/loans/applications/${applicationId}/listing-documents`,
  /**
   * POST: send the Personal Guarantor the Zalo one-time code that signs the
   * Standing Offer and the Loan Contract template on file (Money flow FINAL
   * v1.0, Day 0). 409 GUARANTOR_SIGNS_AFTER_UPLOAD until the SME's signed
   * copies of both are on file.
   */
  guarantorSignatureCode: (applicationId: string) =>
    `/loans/applications/${applicationId}/guarantor-signature/code`,
  /** POST { code }: the guarantor signs with the code; publishes when complete. */
  guarantorSignature: (applicationId: string) =>
    `/loans/applications/${applicationId}/guarantor-signature`,
  /** POST (multipart `file`): the signed copy, checked with NEAC. */
  signListingDocument: (applicationId: string, kind: ListingDocumentKind) =>
    `/loans/applications/${applicationId}/listing-documents/${kind}`,
  /** GET: the signed copy on file, exactly as uploaded. */
  signedListingDocument: (applicationId: string, kind: ListingDocumentKind) =>
    `/loans/applications/${applicationId}/listing-documents/${kind}/signed`,
} as const;

/** The three documents an SME signs after approval. */
export type ListingDocumentKind =
  "service-agreement" | "standing-offer" | "loan-contract";

export const RATE_CALCULATOR_ENDPOINTS = {
  calculate: "/api/v1/rates/calculate",
  /** POST: a lead from the illustrative SME quiz (lib/rate-quiz.ts). */
  smeQuizLeads: "/api/v1/rates/sme/quiz-leads",
  inquiries: "/admin/rates/inquiries",
  inquiryDetail: (id: string) => `/admin/rates/inquiries/${id}`,
  investorTiers: "/api/v1/rates/investor/tiers",
  investorLeads: "/api/v1/rates/investor/leads",
  investorEstimate: (leadId: string) =>
    `/api/v1/rates/investor/leads/${leadId}/estimate`,
  investorSignup: (leadId: string) =>
    `/api/v1/rates/investor/leads/${leadId}/signup`,
  // Admin only. No /api/v1 alias exists for these: they hold personal data.
  investorLeadsAdmin: "/admin/rates/investor-leads",
  investorLeadAdmin: (id: string) => `/admin/rates/investor-leads/${id}`,
} as const;

export const ADMIN_ENDPOINTS = {
  overview: "/admin/overview",
  auditLogs: "/admin/audit-logs",
  maintenance: "/system/maintenance",
  rateInquiries: "/admin/rates/inquiries",
  rateInquiryDetail: (id: string) => `/admin/rates/inquiries/${id}`,
  // The project preview: one company, its funding requests, and the owner's
  // latest KYB attempt — both halves of the two-approval gate in one payload.
  projectDetail: (id: string) => `/admin/projects/${id}`,
  // Opens a live project for investment by hand, for one that did not open
  // when its business's bank account was approved.
  projectDemo: (id: string) => `/admin/projects/${id}/demo`,
  projectFundingWindow: (id: string) => `/admin/projects/${id}/funding-window`,
  // The operator's two decisions. Both are admin-only server-side and both are
  // one-way: a decided record answers 409, never a silent overwrite.
  resolveKybVerification: (id: string) =>
    `/admin/kyb-verifications/${id}/resolve`,
  // Investor KYC attempts the engine parked in MANUAL_REVIEW (an ID number
  // already verified on another account). The list defaults to that queue.
  kycVerifications: "/admin/kyc-verifications",
  kycVerification: (id: string) => `/admin/kyc-verifications/${id}`,
  // A 10-minute read URL for one submitted image.
  kycImage: (id: string, name: string) =>
    `/admin/kyc-verifications/${id}/images/${name}`,
  resolveKycVerification: (id: string) =>
    `/admin/kyc-verifications/${id}/resolve`,
  // The business-verification queue: KYB attempts parked in MANUAL_REVIEW
  // (every submission while verification mode is MANUAL), with a 10-minute
  // read URL for the submitted certificate.
  kybVerifications: "/admin/kyb-verifications",
  kybVerification: (id: string) => `/admin/kyb-verifications/${id}`,
  kybCertificate: (id: string) => `/admin/kyb-verifications/${id}/certificate`,
  // KYC/KYB verification mode. Reading it with who/when is SYSTEM_ADMIN only,
  // and so is changing it.
  verificationModeAdmin: "/system/verification-mode/admin",
  setVerificationMode: "/system/verification-mode",
  applicationDecision: (id: string) => `/admin/applications/${id}/decision`,
  // Account status. SUSPENDED is a real deny server-side, not a label.
  userStatus: (id: string) => `/admin/users/${id}/status`,
  // Promote an existing account to admin, or demote an admin (SYSTEM_ADMIN
  // only for anything beyond granting ADMIN). Signs the account out everywhere.
  userRole: (id: string) => `/admin/users/${id}/role`,
  // Full detail preview for one account (profile + projects + investments + security).
  userDetail: (id: string) => `/admin/users/${id}`,
  // BD call log: GET a member's calls (newest first), POST one call. Members
  // only; a staff account answers 409.
  userCalls: (id: string) => `/admin/users/${id}/calls`,
  // Bank accounts users saved: the review queue and the approve/reject call.
  paymentAccounts: "/admin/payment-accounts",
  paymentAccountDecision: (id: string) =>
    `/admin/payment-accounts/${id}/decision`,
  // The Transactions tab: funding rounds, investor transfers, a 10-minute link
  // to a receipt, and the approve / deny staff make after looking at it.
  fundingRounds: "/admin/funding/rounds",
  // Does what is due on a round now (close, then form the loan); stands in for
  // the scheduled job.
  fundingRoundAdvance: (windowId: string) =>
    `/admin/funding/rounds/${windowId}/advance`,
  /** Platform-wide totals for the overview (investments and repayments). */
  fundingAnalytics: "/admin/funding/analytics",
  fundingTransfers: "/admin/funding/transfers",
  // SME service-fee invoices (3% of a round's confirmed total + VAT), each with
  // its investment package. ?status=UNPAID|PAID|ALL.
  feeInvoices: "/admin/funding/fee-invoices",
  // The SME's transfer shows on FundLok's statement: mark the invoice paid
  // (bank transaction ID + reason). Lifts the block on their next round.
  feeInvoiceMarkPaid: (invoiceId: string) =>
    `/admin/funding/fee-invoices/${invoiceId}/mark-paid`,
  // The transfers' audit trail: who approved or denied what, and why.
  fundingActivity: "/admin/funding/activity",
  fundingTransfer: (trancheId: string) =>
    `/admin/funding/transfers/${trancheId}`,
  // The repayment approving starts, worked out step by step.
  fundingTransferRepayment: (trancheId: string) =>
    `/admin/funding/transfers/${trancheId}/repayment`,
  transferReceiptUrl: (transferId: string) =>
    `/admin/funding/transfers/${transferId}/receipt-url`,
  transferDecision: (transferId: string) =>
    `/admin/funding/transfers/${transferId}/decision`,
  approveLateMoney: (transferId: string) =>
    `/admin/funding/transfers/${transferId}/approve-late-money`,
  // Receipts refused because FundLok had already seen the file or its bank
  // transaction, until staff close each one with a note.
  duplicateReceipts: "/admin/funding/duplicate-receipts",
  duplicateReceiptReview: (duplicateEventId: string) =>
    `/admin/funding/duplicate-receipts/${duplicateEventId}/review`,
  // The receipts businesses upload when they repay an investor. Read-only:
  // the investor confirms a repayment, not staff.
  fundingRepayments: "/admin/funding/repayments",
  // Tickets a business is late repaying: days not marked paid after their
  // due date. Display only.
  fundingRepaymentsOverdue: "/admin/funding/repayments/overdue",
  fundingRepayment: (receiptId: string) =>
    `/admin/funding/repayments/${receiptId}`,
  repaymentReceiptUrl: (receiptId: string) =>
    `/admin/funding/repayments/${receiptId}/receipt-url`,
  // SYSTEM_ADMIN only. Creates an ADMIN account with no password and emails
  // the invitee a single-use link to choose one.
  inviteAdmin: "/admin/users/admins",
  // A 10-minute read URL for one uploaded application document.
  documentUrl: (id: string) => `/admin/documents/${id}/url`,
  // POST: check the SME's signed Service Agreement with NEAC (neac.gov.vn)
  // and record the verdict. sme_service_agreement documents only.
  documentNeacCheck: (id: string) => `/admin/documents/${id}/neac-check`,
} as const;

// Admin > Email. Every admin connects their own Gmail account (the app
// password is write-only, never returned) and sends from it; /settings is
// always the signed-in admin's own. The org-wide policy is readable by any
// admin and changeable by SYSTEM_ADMIN only.
// Spec: backend docs/specs/admin/internal-email.md.
export const ADMIN_EMAIL_ENDPOINTS = {
  // GET your own connection; PUT sender name, signature and the sending
  // switch. The Google account itself is connected through oauthAuthorize.
  settings: "/admin/email/settings",
  // Google's consent URL for connecting your Gmail account (Google OAuth).
  // Google sends the browser back to /api/admin/email/oauth/callback, which
  // the backend answers with a redirect to /admin/email?connected=true or
  // ?error=<code>.
  oauthAuthorize: "/admin/email/oauth/authorize",
  // Forgets your Google account and revokes its token at Google.
  disconnect: "/admin/email/disconnect",
  // Allowed recipient domains for every admin. PUT is SYSTEM_ADMIN only.
  policy: "/admin/email/policy",
  // SYSTEM_ADMIN only (GET and PUT). Whose connected account sends the
  // automatic repayment reminders; { user_id: null } stops them.
  reminderSender: "/admin/email/reminder-sender",
  // Sends the test template to the signed-in admin's own address.
  testEmail: "/admin/email/settings/test",
  // Renders exactly what would be sent; sends nothing.
  preview: "/admin/email/preview",
  // "Write with Claude": GET { enabled } for the signed-in admin; POST the
  // instruction (never the recipients) for a draft. Sends nothing.
  assistant: "/admin/email/assistant",
  assistantDraft: "/admin/email/assistant/draft",
  send: "/admin/email/send",
  // Your own sends; a SYSTEM_ADMIN gets every admin's.
  messages: "/admin/email/messages",
  // Users to pick for the To list (active, verified). ?q= searches name and
  // email; ?fundlok_only=true keeps FundLok's own addresses.
  recipients: "/admin/email/recipients",
} as const;

export const BLOG_ENDPOINTS = {
  views: (locale: string, slug: string) =>
    `/api/v1/blog/posts/${encodeURIComponent(locale)}/${encodeURIComponent(slug)}/views`,
} as const;

// Admin > Blog (backend app/blog/router.py). ADMIN or SYSTEM_ADMIN; every
// write is audited. The public pages read /api/v1/blog/* on the server
// instead (lib/server/blog-api.ts), never through these.
export const ADMIN_BLOG_ENDPOINTS = {
  // GET ?status=draft|published&search=&page=&page_size=; POST { title }
  // creates a draft with a slug made from the title.
  posts: "/admin/blog/posts",
  // GET; PUT saves the whole post with its `version` (409 on a stale one);
  // DELETE drafts only (409 BLOG_DELETE_PUBLISHED).
  post: (id: string) => `/admin/blog/posts/${encodeURIComponent(id)}`,
  publish: (id: string) =>
    `/admin/blog/posts/${encodeURIComponent(id)}/publish`,
  unpublish: (id: string) =>
    `/admin/blog/posts/${encodeURIComponent(id)}/unpublish`,
  // Image upload: presign → browser PUT to R2 → confirm.
  presignMedia: "/admin/blog/media/presign",
  confirmMedia: (mediaId: string) =>
    `/admin/blog/media/${encodeURIComponent(mediaId)}/confirm`,
  keywordUsage: "/admin/blog/keyword-usage",
  // GET { enabled }: whether this admin sees "Suggest SEO". POST the draft
  // on screen for Claude's suggestions; nothing is stored.
  seoAssistant: "/admin/blog/seo-assistant",
  seoSuggestions: "/admin/blog/seo-assistant/suggestions",
  // POST: tell Google Search Console the sitemap changed (after a publish).
  // Always 200 { submitted, reason }.
  submitSitemap: "/admin/blog/sitemap/submit",
} as const;

// "Ask FundLok", the admin assistant (backend docs/specs/admin/admin-assistant.md).
// It reads only: drafts come back as proposals the admin confirms through the
// screens' own endpoints. The Claude budget meter is the same for every
// assistant (blog SEO, email drafts, this one).
export const ADMIN_ASSISTANT_ENDPOINTS = {
  // GET ?page=&language=: { enabled, suggestions, models, budget }.
  status: "/admin/assistant",
  // POST, answered as server-sent events: status, text, final or error.
  messages: "/admin/assistant/messages",
  confirmBd: "/admin/assistant/bd/confirm",
  // GET: the month's Claude spend against the budget (any admin).
  usage: "/admin/claude/usage",
  // GET: spend by feature, model, day and admin (SYSTEM_ADMIN, audited).
  usageBreakdown: "/admin/claude/usage/breakdown",
  // GET / PUT { model }: the model Lok Bot, the SME and investor chat, answers
  // with (SYSTEM_ADMIN; the change is audited).
  lokBotModel: "/admin/client-assistant/model",
} as const;

// Underwriting. Admin-only server-side (require_roles(Role.ADMIN) — note that
// is ADMIN specifically, not SYSTEM_ADMIN). A score run is a dated, audited
// artefact: it writes an append-only score_run_inputs row for exact replay and
// records the board-set bank rate in force, so it is started deliberately
// rather than as a side effect of an upload.
export const UNDERWRITING_ENDPOINTS = {
  scoreRuns: "/underwriting/score-runs",
  scoreRun: (id: string) => `/underwriting/score-runs/${id}`,
  approveScoreRun: (id: string) => `/underwriting/score-runs/${id}/approve`,
} as const;

// GVerify (Datatrust) — identity/business verification for both roles, gated
// by role server-side: investors do KYC, SMEs do KYB (calling the wrong one
// 403s). Direct API, so no redirect and no webhook: we submit the images in
// one call and the response carries the final verdict. The browser only talks
// to our API; the backend owns the provider session and is the source of truth.
export const GVERIFY_ENDPOINTS = {
  verify: "/gverify/kyc/verify",
  status: "/gverify/kyc/status",
  // Phone handoff: desktop mints a 10-minute token (shown as a QR), the phone
  // submits the images with it as a Bearer credential — no login cookie needed.
  handoff: "/gverify/kyc/handoff",
  handoffVerify: "/gverify/kyc/handoff/verify",
  // KYB — business verification for SMEs: registration certificate OCR +
  // state tax-registry cross-check, synchronous verdict.
  kybVerify: "/gverify/kyb/verify",
  kybStatus: "/gverify/kyb/status",
  // A 10-minute read URL for the certificate the SME already submitted for
  // KYB, so the loan application does not ask for the same file twice.
  kybCertificate: "/gverify/kyb/certificate",
  // Any signed-in user: whether results come from the provider (AUTOMATIC)
  // or from an admin (MANUAL), so the screens can say so up front.
  verificationMode: "/system/verification-mode",
} as const;

// In-app notifications — the bell in the sidebar. Every route is scoped to the
// signed-in user server-side; there is no "all notifications" read.
export const NOTIFICATION_ENDPOINTS = {
  list: "/notifications",
  markRead: (id: string) => `/notifications/${id}/read`,
  markAllRead: "/notifications/read-all",
  realtimeToken: "/notifications/realtime-token",
} as const;

// Admin > Lok Bot chats (SYSTEM_ADMIN only; every read is audited). Backend
// docs/specs/assistants/lok-bot-chat-history.md.
export const ADMIN_CLIENT_CHATS_ENDPOINTS = {
  // GET ?page&page_size&search: users who have chatted, newest first.
  users: "/admin/client-assistant/chats",
  // GET ?page&page_size: one user's chats, newest first, with their messages.
  user: (userId: string) =>
    `/admin/client-assistant/chats/${encodeURIComponent(userId)}`,
} as const;

export const CLIENT_ASSISTANT_ENDPOINTS = {
  status: "/client/assistant",
  messages: "/client/assistant/messages",
} as const;

// Referral programme (backend app/referrals/, docs/specs/referrals/). Any
// signed-in user: their own code, agreement, referrer and statement totals.
export const REFERRAL_ENDPOINTS = {
  me: "/referrals/me",
  // GET: the signed-in user's monthly statements, newest first; totals only.
  myStatements: "/referrals/me/statements",
  // GET ?language=vi|en: the exact text and hash the acceptance must send back.
  agreement: "/referrals/agreement",
  acceptAgreement: "/referrals/me/agreement",
  // GET: who referred me (masked); PUT: add or change it until the lock.
  myReferrer: "/referrals/me/referrer",
} as const;

// Admin > Referrals. Reads are ADMIN or SYSTEM_ADMIN (and audited); every
// write is SYSTEM_ADMIN only.
export const ADMIN_REFERRAL_ENDPOINTS = {
  attribution: (userId: string) =>
    `/admin/referrals/attributions/${encodeURIComponent(userId)}`,
  staff: "/admin/referrals/staff",
  staffEntry: (staffId: string) =>
    `/admin/referrals/staff/${encodeURIComponent(staffId)}`,
  settings: "/admin/referrals/settings",
  rateVersions: "/admin/referrals/rate-versions",
  // GET ?period=YYYY-MM&status&include=lines
  statements: "/admin/referrals/statements",
  approve: (statementId: string) =>
    `/admin/referrals/statements/${encodeURIComponent(statementId)}/approve`,
  carry: (statementId: string) =>
    `/admin/referrals/statements/${encodeURIComponent(statementId)}/carry`,
  // POST multipart {purpose, file}: the payroll slip or bank receipt.
  evidence: "/admin/referrals/evidence",
  payout: (statementId: string) =>
    `/admin/referrals/statements/${encodeURIComponent(statementId)}/payout`,
  // GET ?period=YYYY-MM (SYSTEM_ADMIN): the BD payroll lines.
  payrollExport: "/admin/referrals/payroll-export",
  // GET ?period=YYYY-MM: commission against disbursed loans.
  report: "/admin/referrals/report",
} as const;

export const BD_ENDPOINTS = {
  calls: "/admin/bd/calls",
  callsStats: "/admin/bd/calls/stats",
  leads: "/admin/bd/leads",
  leadsStats: "/admin/bd/leads/stats",
  allocate: "/admin/bd/leads/allocate",
  // GET (staff) / PUT (SYSTEM_ADMIN): the outreach script everyone copies from.
  script: "/admin/bd/leads/script",
  staff: "/admin/bd/leads/staff",
  template: "/admin/bd/leads/template",
  lead: (id: string) => "/admin/bd/leads/" + id,
  link: (id: string) => "/admin/bd/leads/" + id + "/link",
  activities: (id: string) => "/admin/bd/leads/" + id + "/activities",
  preview: "/admin/bd/leads/import/preview",
  confirm: "/admin/bd/leads/import",
} as const;
