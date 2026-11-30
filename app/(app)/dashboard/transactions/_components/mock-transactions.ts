// The types now live with the real data, in services/portfolio.service.ts;
// re-exported here so the components reading them did not have to move.
import type { Transaction } from "@/services/portfolio.service";

export type {
  Transaction,
  TransactionStatus,
  TransactionType,
} from "@/services/portfolio.service";

// Money formatting is shared with every other dashboard surface — see
// lib/format-currency.ts. Re-exported here so the transactions components keep
// importing from one place, rather than half of them switching import paths.
export { formatCurrency } from "@/lib/format-currency";
import { formatCurrency } from "@/lib/format-currency";

// Signed amounts render with an explicit +/- so an outflow is readable without
// relying on colour alone.
export function formatAmount(amount: number, locale?: string) {
  const formatted = formatCurrency(amount, locale);
  return amount < 0 ? `−${formatted}` : `+${formatted}`;
}

export interface TransactionSummary {
  totalIn: number;
  totalOut: number;
  net: number;
  pendingCount: number;
}

// Failed transactions never moved money, so they are excluded from the totals
// but still listed in the table.
export function summarize(transactions: Transaction[]): TransactionSummary {
  return transactions.reduce<TransactionSummary>(
    (acc, txn) => {
      if (txn.status === "PENDING") acc.pendingCount += 1;
      if (txn.status !== "COMPLETED") return acc;

      if (txn.amount >= 0) acc.totalIn += txn.amount;
      else acc.totalOut += Math.abs(txn.amount);
      acc.net += txn.amount;
      return acc;
    },
    { totalIn: 0, totalOut: 0, net: 0, pendingCount: 0 },
  );
}
