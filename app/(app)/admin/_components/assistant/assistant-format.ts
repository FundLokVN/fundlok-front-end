import { formatCompactCurrency, formatCurrency } from "@/lib/format-currency";
import { formatDate, formatDateTime } from "@/lib/format-date";
import type {
  ClaudeBudget,
  EmailProposalAudience,
  HighlightUnit,
} from "@/services/admin-assistant.service";

export type Translate = (
  key: string,
  values?: Record<string, string | number>,
) => string;

function number(value: number, locale: string, digits = 0): string {
  return new Intl.NumberFormat(locale === "en" ? "en-US" : "vi-VN", {
    maximumFractionDigits: digits,
  }).format(value);
}

/** A key figure in its unit: 1.250.000.000 ₫, 42, 12,5 %, 3 ngày, US$1.20. */
export function formatFigure(
  value: number,
  unit: HighlightUnit,
  locale: string,
  t: Translate,
  { compact = false } = {},
): string {
  const sign = value < 0 ? "−" : "";
  const magnitude = Math.abs(value);
  switch (unit) {
    case "VND":
      return (
        sign +
        (compact
          ? formatCompactCurrency(magnitude, locale)
          : formatCurrency(magnitude, locale))
      );
    case "percent":
      return `${sign}${number(magnitude, locale, 1)}%`;
    case "days":
      return t("admin.assistant.units.days", {
        value: sign + number(magnitude, locale, 1),
      });
    case "USD":
      return `${sign}US$${magnitude.toFixed(2)}`;
    default:
      return sign + number(magnitude, locale, 2);
  }
}

/** "Resets 01/01/2027 07:00" in the admin's own date format, ICT. */
export function resetLabel(budget: ClaudeBudget, locale: string): string {
  return formatDateTime(budget.resets_at, locale);
}

/** "investors who signed up 01/12/2026 – 07/12/2026", in the admin's language. */
export function describeAudience(
  audience: EmailProposalAudience,
  locale: string,
  t: Translate,
): string {
  const who = t(`admin.assistant.audience.${audience.role ?? "everyone"}`);
  const day = (iso: string | null) => (iso ? formatDate(iso, locale) : "");
  const from = day(audience.created_from);
  const to = day(audience.created_to);
  const parts = [who];
  if (from && to)
    parts.push(t("admin.assistant.audience.between", { from, to }));
  else if (from) parts.push(t("admin.assistant.audience.from", { date: from }));
  else if (to) parts.push(t("admin.assistant.audience.to", { date: to }));
  if (audience.name_check === "ANY")
    parts.push(t("admin.assistant.audience.nameCheck"));
  else if (audience.name_check)
    parts.push(
      t("admin.assistant.audience.nameCheckReason", {
        reason: t(`admin.nameCheck.reasons.${audience.name_check}`),
      }),
    );
  if (audience.fundlok_only)
    parts.push(t("admin.assistant.audience.fundlokOnly"));
  return parts.join(" ");
}
