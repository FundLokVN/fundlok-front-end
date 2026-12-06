import { apiClient } from "@/lib/api-client";
import { PROJECT_ENDPOINTS } from "@/lib/endpoints";
import type { CompanySize } from "@/lib/constants/company-size";
import type { ApplicationDocument } from "@/services/uploads.service";

export interface ProjectAddress {
  street: string;
  city: string;
  state?: string;
  postal_code?: string;
  country: string;
}

// Mirrors backend ProjectLoanApplicationOut (nested under the project).
export interface ProjectLoanApplication {
  id: string;
  project_id: string;
  // Decimal on the backend — serialized as a JSON string by FastAPI.
  requested_amount: string | number;
  /**
   * Loan term in months. Optional because the backend has no column for it yet
   * — the SME form collects it and the API drops it (grading-input-sources spec
   * §3.3). The marketplace card shows "pending" until the column lands.
   */
  duration_months?: number | null;
  /**
   * Expected return for an investor, from the grading engine's priced rate.
   * Absent until POST /underwriting/score-runs actually calls grade() — today
   * it returns a hardcoded mock, so the card shows "pending grading" rather
   * than inventing a number.
   */
  interest_rate_pct?: number | null;
  purpose: string | null;
  repayment_preference: string | null;
  status: string;
  submitted_at: string | null;
  created_at: string | null;
  /**
   * The operator's reason for the decision, shown to the applicant once the
   * application is decided. Null while it is still under review, and null on
   * a decision the operator left unexplained.
   */
  decision_note: string | null;
  decided_at: string | null;
  documents: ApplicationDocument[];
  /**
   * Present once an operator has approved the request (status stays
   * UNDER_REVIEW: approval is one half of the two-approval gate). Carries the
   * stored score and rate the decision rests on. Optional: older responses
   * omit it.
   */
  approval?: LoanApproval | null;
  /**
   * Investor listing (GET /projects/public) only: the document types the
   * FundLok team reviewed before approving the request. Types alone — the
   * files themselves are never shared with investors.
   */
  verified_documents?: string[];
  /**
   * Investor listing only: the 0-100 business score of the locked score run
   * the request was approved on (2dp, the figure the SME's approval summary
   * shows). Never a credit rating. Null until a run is locked.
   */
  business_score?: number | null;
  /**
   * Investor listing only: the funding round, from the request's listing.
   * Absent or null until the request has a contract and an open listing.
   */
  listing?: MarketplaceListing | null;
  /**
   * Investor listing only: the marketplace's target return, FundLok's bank
   * rate in force (bank_rate_config.rate_pct), e.g. 12 for 12%. A target, not
   * a promise.
   */
  bank_rate_pct?: number | null;
  /**
   * Investor listing only: DRR, the locked assessment's daily repayment rate —
   * the daily instalment over the average daily revenue, as a fraction (0.085
   * = 8.5%). Null until a run is locked.
   */
  daily_repayment_rate?: number | null;
  /**
   * Investor listing only: s, the revenue share for extensions that the
   * Standing Offer prints, as a fraction. Today the same figure as DRR; the
   * backend keeps it as its own field so the screen never assumes that.
   */
  revenue_share?: number | null;
  /**
   * Investor listing only: the Personal Guarantor the signed Standing Offer
   * names (the name only). Null until the Offer is on file.
   */
  guarantor_name?: string | null;
}

/** Backend MarketplaceListingOut: real funding figures for a marketplace card. */
export interface MarketplaceListing {
  id: string;
  status: "OPEN" | "FUNDED" | "CLOSED" | string;
  /** VND. */
  target_amount: number;
  /** VND. */
  funded_amount: number;
  is_pledge_progress?: boolean;
  /** VND; null when the listing sets no minimum. */
  min_ticket: number | null;
  /** Distinct investors counted in this progress figure. */
  investor_count: number;
  open_at: string | null;
  /** Null when the listing has no closing date. */
  close_at: string | null;
}

/** The applicant-facing summary of an approval (backend LoanApprovalOut). */
export interface LoanApproval {
  approved_at: string | null;
  /** 0-100 business score — a reference input, never a credit rating. */
  business_score: number | null;
  /** All-in annual reference rate, % per year. */
  reference_rate_pct: number | null;
  duration_months: number | null;
  /** Principal plus flat interest, charged once (INV-2). */
  total_repayment_vnd: number | null;
  /** An estimate until the business-day calendar exists. */
  estimated_daily_repayment_vnd: number | null;
  engine_version: string | null;
  params_version: string | null;
  daily_repayment_rate?: number | null;
  revenue_share?: number | null;
  guarantor_name?: string | null;
}

export interface Project {
  id: string;
  is_demo?: boolean;
  legal_name: string;
  tax_id: string;
  industry: string;
  address: Record<string, unknown>;
  incorporation_date: string;
  status: string;
  created_at?: string;
  updated_at?: string;
  loan_application?: ProjectLoanApplication | null;
}

/**
 * Still in progress. The backend sets CLOSED once a request ends (repaid in
 * full, its round failed or was cancelled, or it was refused) and staff set
 * ARCHIVED; the business may then start a new request.
 */
export function isProjectOpen(project: Pick<Project, "status">): boolean {
  return project.status !== "CLOSED" && project.status !== "ARCHIVED";
}

/**
 * The earlier request a business borrowing again copies (POST /projects/repeat):
 * none while one of its requests is still open, otherwise its newest request
 * staff approved (`approval` is set only then). Projects arrive newest first.
 */
export function repeatSource(projects: Project[]): Project | undefined {
  if (projects.some(isProjectOpen)) return undefined;
  return projects.find((project) => project.loan_application?.approval);
}

// A repeat request asks only for these; the company, its documents and figures
// are copied from the last approved request and it goes straight to review.
export interface RepeatProjectPayload {
  requested_amount: number;
  duration_months: number;
}

// Mirrors backend LoanApplicationCreateInline: a DRAFT loan application is
// created in the same request as the project.
export interface CreateLoanApplicationPayload {
  requested_amount: number;
  /**
   * Loan term in months, one of 3 / 6 / 9 / 12 — the grading engine's
   * `allowed_durations_months`. The backend has no column for this yet
   * (`loan_applications` stores amount, purpose and repayment_preference only)
   * and Pydantic drops unknown fields, so this is sent but not yet persisted.
   * See lib/constants/loan-constraints.ts.
   */
  duration_months: number;
  purpose?: string | null;
  repayment_preference?: string | null;
}

export interface CreateProjectPayload {
  legal_name: string;
  tax_id: string;
  industry: string;
  /**
   * Headcount as entered by the SME, and the band derived from it. The grading
   * engine takes `company_size` (one of micro / small / medium, per
   * `company_sizes` in grading_params_v1.yaml) and never a raw count, but the
   * count is what the applicant actually knows — so both are sent.
   *
   * Neither is persisted yet: `projects` has no column for either and Pydantic
   * drops unknown fields. See lib/constants/company-size.ts.
   */
  employee_count: number;
  company_size: CompanySize;
  incorporation_date: string;
  address: ProjectAddress;
  loan_application?: CreateLoanApplicationPayload | null;
}

export const projectsService = {
  getMyProjects() {
    return apiClient.get<Project[]>(PROJECT_ENDPOINTS.list);
  },

  getPublicProjects() {
    return apiClient.get<Project[]>(PROJECT_ENDPOINTS.public);
  },

  createProject(payload: CreateProjectPayload) {
    return apiClient.post<Project>(PROJECT_ENDPOINTS.create, payload);
  },

  repeatProject(payload: RepeatProjectPayload) {
    return apiClient.post<Project>(PROJECT_ENDPOINTS.repeat, payload);
  },
};
