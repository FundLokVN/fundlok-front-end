import {
  backstopDate,
  BUSINESS_DAYS_PER_PERIOD,
  RATE_CEILING_PCT,
  type TermMonths,
} from "@/lib/facility-terms";

export { RATE_CEILING_PCT };

// The types now live with the real data, in services/portfolio.service.ts;
// re-exported here so the components reading them did not have to move.
import type {
  RepaymentMonth,
  ScoreFactor,
  SmeFacility,
} from "@/services/portfolio.service";

export type {
  RepaymentMonth,
  ScoreFactor,
  SmeFacility,
} from "@/services/portfolio.service";

/** The affordability ceiling the engine's gate 8 enforces. */
export const REVENUE_SHARE_CEILING = 0.3;

export { BUSINESS_DAYS_PER_PERIOD };

export interface SmeRepaymentSummary {
  repaid: number;
  outstanding: number;
  /** Repaid as a share of the total obligation, 0-100. */
  progress_pct: number;
  /** Total cost of the facility across the term, VND. */
  cost_of_capital: number;
  /** Latest month's revenue share, decimal. */
  latest_revenue_share: number;
  /** The hard deadline at 1.33x the declared term. */
  backstop_date: string;
}

export function deriveRepaymentSummary(
  facility: SmeFacility,
  months: RepaymentMonth[],
): SmeRepaymentSummary {
  const repaid = months.length
    ? months[months.length - 1].repaid_cumulative
    : 0;
  const latest = months.length ? months[months.length - 1].revenue_share : 0;
  return {
    repaid,
    // From the fixed total — relief changes how long collection runs, never
    // how much is owed.
    outstanding: facility.total_obligation - repaid,
    progress_pct:
      facility.total_obligation === 0
        ? 0
        : (repaid / facility.total_obligation) * 100,
    cost_of_capital: facility.total_obligation - facility.principal,
    latest_revenue_share: latest,
    backstop_date: backstopDate(
      facility.disbursed_at,
      facility.term_months as TermMonths,
    ),
  };
}

/** The weakest group premium — the one an SME should work on first. */
export function weakestFactor(factors: ScoreFactor[]): ScoreFactor | null {
  if (!factors.length) return null;
  return factors.reduce((worst, item) =>
    item.score < worst.score ? item : worst,
  );
}
