import type { StatementStatus } from "@/services/referrals.service";

// Shared by the referrer's statements and the admin statement screens.
export const STATEMENT_STATUS_CLASSES: Record<StatementStatus, string> = {
  DRAFT: "bg-muted text-muted-foreground border-border hover:bg-muted",
  APPROVED:
    "bg-amber-500/10 text-amber-600 border-amber-500/20 hover:bg-amber-500/10",
  PAID: "bg-primary/10 text-primary border-primary/20 hover:bg-primary/10",
  CARRIED: "bg-muted text-muted-foreground border-border hover:bg-muted",
};

// "2026-12-01" or "2026-12" → "12/2026": the statement month, without a Date
// round trip (and so without a time-zone shift).
export function periodLabel(period: string): string {
  const [year, month] = period.split("-");
  return year && month ? `${month}/${year}` : period;
}
