// Locale-aware numeric date formatting. Vietnamese uses DD/MM/YYYY; English
// (and any other/default locale) uses MM/DD/YYYY. We format explicitly rather
// than relying on toLocaleDateString so the order and zero-padding are exact
// and identical across browsers/OSes.

type DateInput = string | number | Date | null | undefined;

function toDate(value: DateInput): Date | null {
  if (value === null || value === undefined || value === "") return null;
  let input = value;
  if (typeof input === "string") {
    if (/^\d{4}-\d{2}-\d{2}$/.test(input)) {
      // A calendar date starts at midnight in Vietnam.
      input += "T00:00:00+07:00";
    } else if (
      /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?$/.test(input)
    ) {
      // Treat ISO timestamps with no offset as UTC so SSR and browsers agree.
      input = input.replace(" ", "T") + "Z";
    }
  }
  const d = input instanceof Date ? input : new Date(input);
  return Number.isNaN(d.getTime()) ? null : d;
}

// The parts of an instant as a clock in Vietnam shows them, whatever the
// browser's own time zone. The Day-14 cut-offs (14:45, 15:30) are Vietnam
// times and must read the same for an investor abroad.
const ictFormatter = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Ho_Chi_Minh",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});
function ictParts(d: Date): Record<string, string> {
  return Object.fromEntries(
    ictFormatter.formatToParts(d).map((p) => [p.type, p.value]),
  );
}

// 24-hour HH:mm in Vietnam, e.g. "14:45". Returns "" for empty/invalid input.
export function formatTimeIct(value: DateInput): string {
  const d = toDate(value);
  if (!d) return "";
  const { hour, minute } = ictParts(d);
  return `${hour}:${minute}`;
}

// Numeric date and 24-hour time in Vietnam, e.g. "02/12/2026 14:45".
export function formatDateTime(value: DateInput, locale?: string): string {
  const d = toDate(value);
  if (!d) return "";
  const { year, month, day, hour, minute } = ictParts(d);
  const date =
    locale === "vi" ? `${day}/${month}/${year}` : `${month}/${day}/${year}`;
  return `${date} ${hour}:${minute}`;
}

// Numeric date in Vietnam, e.g. "02/12/2026" in Vietnamese.
export function formatDate(value: DateInput, locale?: string): string {
  const d = toDate(value);
  if (!d) return "";
  const { year, month, day } = ictParts(d);
  return locale === "vi"
    ? `${day}/${month}/${year}`
    : `${month}/${day}/${year}`;
}

// The Vietnam calendar date of an instant as YYYY-MM-DD ("" if invalid).
export function dateIct(value: DateInput): string {
  const d = toDate(value);
  if (!d) return "";
  const { year, month, day } = ictParts(d);
  return `${year}-${month}-${day}`;
}

// Today in Vietnam as YYYY-MM-DD, the form the API's due dates take.
export function todayIct(): string {
  // eslint-disable-next-line no-restricted-syntax -- the sanctioned helper itself: a fixed ISO date in ICT
  return new Date().toLocaleDateString("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
  });
}
