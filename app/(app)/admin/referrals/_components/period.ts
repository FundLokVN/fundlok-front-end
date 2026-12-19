// Statement periods are "YYYY-MM" on the wire and "YYYY-MM-01" on a
// statement. Statements for a month are built on the 1st of the next month,
// so the month just closed is the one staff usually want.
export function previousPeriod(now: Date = new Date()): string {
  const year = now.getMonth() === 0 ? now.getFullYear() - 1 : now.getFullYear();
  const month = now.getMonth() === 0 ? 12 : now.getMonth();
  return `${year}-${String(month).padStart(2, "0")}`;
}

// Basis points as a percentage: 50 → "0.5%".
export function bpsLabel(bps: number): string {
  return `${(bps / 100).toLocaleString("en-US", { maximumFractionDigits: 2 })}%`;
}
