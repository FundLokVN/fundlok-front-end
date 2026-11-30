import { describe, it, expect } from "vitest";
import {
  LOAN_DURATIONS_MONTHS,
  isAllowedLoanDuration,
} from "@/lib/constants/loan-constraints";

describe("Loan term constraints", () => {
  it("guards a term the engine rejects", () => {
    // Proves the assertion above can actually fail: 10 months is the value
    // that shipped on the investment KPI card before SCRUM-150.
    expect(isAllowedLoanDuration(10)).toBe(false);
    expect(LOAN_DURATIONS_MONTHS).toEqual([1, 2, 3, 4, 5, 6]);
  });
});
