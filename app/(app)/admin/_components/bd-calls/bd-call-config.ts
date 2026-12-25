import { humanizeEnum } from "@/lib/enum-labels";
import type { BdCallOutcome } from "@/services/admin.service";

type Translate = (
  key: string,
  values?: Record<string, string | number>,
) => string;

// One meaning per colour: emerald = reached and positive, amber = follow up,
// red = do not ring this number again, muted = no signal either way.
const POSITIVE =
  "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400";
const FOLLOW_UP =
  "border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-400";
const STOP = "border-destructive/40 bg-destructive/10 text-destructive";
const NEUTRAL = "border-border bg-muted/30 text-muted-foreground";

export const BD_CALL_TONE: Record<BdCallOutcome, string> = {
  INTERESTED: POSITIVE,
  ALREADY_ACTIVE: POSITIVE,
  CALL_BACK: FOLLOW_UP,
  NO_ANSWER: NEUTRAL,
  NOT_INTERESTED: NEUTRAL,
  WRONG_NUMBER: STOP,
  DO_NOT_CALL: STOP,
};

/** The tone for an outcome, neutral for one the backend added later. */
export function bdCallTone(outcome: string): string {
  return BD_CALL_TONE[outcome as BdCallOutcome] ?? NEUTRAL;
}

/**
 * The label for an outcome. One this build does not know yet (the backend
 * added it) reads as a humanised code rather than a raw key.
 */
export function bdCallOutcomeLabel(t: Translate, outcome: string): string {
  const key = `admin.bdCall.outcomes.${outcome}`;
  const label = t(key);
  return label === key ? humanizeEnum(outcome) : label;
}

export function isStaffRole(role: string | null | undefined): boolean {
  return role === "ADMIN" || role === "SYSTEM_ADMIN";
}

/** Who a call is being logged with: what the dialog shows about them. */
export interface BdCallTarget {
  id: string;
  name: string;
  phone: string | null;
  lastOutcome: string | null;
}
