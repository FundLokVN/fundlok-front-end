// Date helpers for "Add by sign-up date". The admin picks calendar days in
// their own time zone (ICT for the team); the backend compares instants, so a
// day range becomes [00:00:00.000 on `from`, 23:59:59.999 on `to`] local time,
// sent as ISO timestamps.

export type SignupPreset = "today" | "last7" | "last30" | "custom";

export const SIGNUP_PRESETS: Exclude<SignupPreset, "custom">[] = [
  "today",
  "last7",
  "last30",
];

/** YYYY-MM-DD for a local date, as <input type="date"> reads and writes it. */
export function isoDay(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/** The from/to days a preset stands for, counting today as one of the days. */
export function presetDays(
  preset: Exclude<SignupPreset, "custom">,
  now = new Date(),
): { from: string; to: string } {
  const back = preset === "today" ? 0 : preset === "last7" ? 6 : 29;
  const start = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() - back,
  );
  return { from: isoDay(start), to: isoDay(now) };
}

function localDay(day: string, end: boolean): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day);
  if (!match) return null;
  const [, y, m, d] = match.map(Number);
  const date = end
    ? new Date(y, m - 1, d, 23, 59, 59, 999)
    : new Date(y, m - 1, d, 0, 0, 0, 0);
  // Rejects 2026-02-31 and the like, which Date would roll over.
  return date.getMonth() === m - 1 && date.getDate() === d ? date : null;
}

/** The instants to send for a from/to day pair, or why there are none. */
export function signupRange(
  from: string,
  to: string,
):
  | { ok: true; from: string; to: string }
  | { ok: false; reason: "missing" | "order" } {
  const start = localDay(from, false);
  const end = localDay(to, true);
  if (!start || !end) return { ok: false, reason: "missing" };
  if (start > end) return { ok: false, reason: "order" };
  return { ok: true, from: start.toISOString(), to: end.toISOString() };
}
