import type { Transaction, TransactionType } from "../mock-transactions";

/** Filter chips for the SME view — the four flows a borrower actually sees. */
export const SME_TYPE_FILTERS: TransactionType[] = [
  "DISBURSEMENT",
  "REPAYMENT",
  "EARLY_REPAYMENT",
  "FEE",
];

export interface SmeTransactionSummary {
  /** Disbursed to the SME, VND. */
  disbursed: number;
  /** Repaid, including early repayments, VND. */
  repaid: number;
  /** Platform fees taken, VND. */
  fees: number;
  /** Instalments not yet settled. */
  pendingCount: number;
}

/**
 * Failed transfers never moved money, so they are excluded from the totals but
 * still listed in the table — same rule as the investor summary.
 */
export function summarizeSme(
  transactions: Transaction[],
): SmeTransactionSummary {
  return transactions
    .filter((txn) => txn.status !== "FAILED")
    .reduce<SmeTransactionSummary>(
      (acc, txn) => {
        if (txn.type === "DISBURSEMENT") acc.disbursed += txn.amount;
        else if (txn.type === "FEE") acc.fees += Math.abs(txn.amount);
        else if (txn.type === "REPAYMENT" || txn.type === "EARLY_REPAYMENT")
          acc.repaid += Math.abs(txn.amount);
        if (txn.status === "PENDING") acc.pendingCount += 1;
        return acc;
      },
      { disbursed: 0, repaid: 0, fees: 0, pendingCount: 0 },
    );
}
