import { BUSINESS_DAYS_PER_PERIOD } from "@/lib/facility-terms";

/**
 * The worked example on /rate: what a shop borrowing 50 million for 3 months
 * pays. The rate is the one the quiz on the same page gives a retailer with
 * 100 million a month in revenue (checked in loan-example.test.ts).
 *
 * The sums follow the loan contract, as the backend's compute_origination
 * does: interest flat on the original principal (Art. 7.1), the daily amount
 * rounded down with the remainder on the last day (Art. 7.2), and a final
 * deadline at 4/3 of the working days.
 */
export const LOAN_EXAMPLE = {
  principal: 50_000_000,
  annualRatePct: 15,
  months: 3,
  monthlyRevenue: 100_000_000,
} as const;

/** Terms of Service 3.6: 3% of the disbursed amount, before VAT. */
export const ACTIVATION_FEE_PCT = 3;

export function loanCost(
  principal: number,
  annualRatePct: number,
  months: number,
) {
  const interest = Math.round((principal * annualRatePct * months) / 1200);
  const total = principal + interest;
  const days = months * BUSINESS_DAYS_PER_PERIOD;
  const daily = Math.floor(total / days);
  const fee = Math.round((principal * ACTIVATION_FEE_PCT) / 100);
  return {
    interest,
    total,
    days,
    daily,
    lastDay: total - daily * (days - 1),
    fee,
    cost: interest + fee,
    deadlineDays: Math.ceil((days * 4) / 3),
    // What has been paid, and what is left, at the end of each month.
    schedule: Array.from({ length: months }, (_, index) => {
      const day = (index + 1) * BUSINESS_DAYS_PER_PERIOD;
      const paid = day === days ? total : daily * day;
      return { day, paid, left: total - paid };
    }),
  };
}
