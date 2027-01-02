import { describe, expect, it } from "vitest";

import { LOAN_EXAMPLE, loanCost } from "./loan-example";
import { computeQuizRate } from "./rate-quiz";

const { principal, annualRatePct, months, monthlyRevenue } = LOAN_EXAMPLE;

describe("the worked example on /rate", () => {
  it("uses the rate the quiz on the same page gives that shop", () => {
    expect(
      computeQuizRate({
        amountVnd: principal,
        tenorMonths: months,
        operatingBand: "Y1_3",
        industry: "Retail Trade",
        monthlyRevenueVnd: monthlyRevenue,
      }),
    ).toMatchObject({ outcome: "QUOTED", annualRatePct });
  });

  it("follows the contract: flat interest, remainder on the last day", () => {
    const loan = loanCost(principal, annualRatePct, months);
    expect(loan).toMatchObject({
      interest: 1_875_000,
      total: 51_875_000,
      days: 63,
      daily: 823_412,
      lastDay: 823_456,
      fee: 1_500_000,
      cost: 3_375_000,
      deadlineDays: 84,
    });
    expect(loan.daily * 62 + loan.lastDay).toBe(loan.total);
    expect(loan.schedule).toEqual([
      { day: 21, paid: 17_291_652, left: 34_583_348 },
      { day: 42, paid: 34_583_304, left: 17_291_696 },
      { day: 63, paid: 51_875_000, left: 0 },
    ]);
  });
});
