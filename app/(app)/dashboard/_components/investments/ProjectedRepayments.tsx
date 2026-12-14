"use client";

import { useState } from "react";
import { ChevronDown, ChevronUp, Loader2 } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useMyTranches } from "@/hooks/use-funding";
import { useRepaymentProjection } from "@/hooks/use-repayment";
import { formatCurrency } from "@/lib/format-currency";
import { formatDate } from "@/lib/format-date";
import { useTranslations } from "@/lib/i18n";
import type { TrancheProjectionSummary } from "@/services/funding.service";
import type { ProjectedSchedule } from "@/services/repayment.service";
import { Breakdown } from "../funding/Breakdown";

const K = "dashboard.investor.investments.projected";

/**
 * A whole projection at a glance, in the shape the list sends
 * (GET /funding/me/tranches `projection`). For a backend that does not send
 * it yet; the backend works it out the same way (projection_summary).
 */
export function projectionSummary(
  projection: ProjectedSchedule,
): TrancheProjectionSummary {
  const instalments = projection.days.filter((d) => d.kind === "INSTALMENT");
  const stub = projection.days.find((d) => d.kind === "STUB");
  // The first-period interest is paid with the first instalment, on the start date.
  const first = projection.days.filter(
    (d) => d.due_date === projection.start_date,
  );
  const nets = instalments.map((d) => d.net_vnd);
  const grosses = instalments.map((d) => d.gross_vnd);
  return {
    assumed_close_date: projection.assumed_close_date,
    start_date: projection.start_date,
    end_date: instalments[instalments.length - 1].due_date,
    business_day_count: projection.business_day_count,
    daily_net_low_vnd: Math.min(...nets),
    daily_net_high_vnd: Math.max(...nets),
    daily_gross_low_vnd: Math.min(...grosses),
    daily_gross_high_vnd: Math.max(...grosses),
    first_net_vnd: first.reduce((sum, d) => sum + d.net_vnd, 0),
    first_gross_vnd: first.reduce((sum, d) => sum + d.gross_vnd, 0),
    stub_net_vnd: stub ? stub.net_vnd : null,
    total_gross_vnd: projection.totals.gross_vnd,
    total_tax_withheld_vnd: projection.totals.tax_withheld_vnd,
    total_net_vnd: projection.totals.net_vnd,
  };
}

// What a received investment's repayment would look like, before the round
// closes and the loan forms: the same arithmetic the loan uses, assuming the
// round closes on its last day. Projected, never a promise (handbook: a range
// or an explicit qualifier, never a bare figure): the daily amount is shown as
// the range it spans, and the note says what can change it.
//
// The figures come with the list itself (`summary`), so a list of N
// investments makes no projection request per card (an N+1); the projected
// days are fetched only when the investor opens them, and from then on the
// figures are worked out from those days, so the two never disagree (the round
// can move to closing, and its dates with it, between the two requests).
export function ProjectedRepayments({
  trancheId,
  summary,
}: {
  trancheId: string;
  summary: TrancheProjectionSummary;
}) {
  const { t, locale } = useTranslations();
  const [open, setOpen] = useState(false);
  const days = useRepaymentProjection(trancheId, open);
  // Never fetches on its own: refreshes the list when the loan formed after it
  // loaded (409 NO_PROJECTION), so the card moves on to the real schedule.
  const tranches = useMyTranches(false);
  const loanFormed = days.error?.code === "NO_PROJECTION";
  const shown = days.data ? projectionSummary(days.data) : summary;
  const money = (vnd: number) => formatCurrency(vnd, locale);
  const range = (low: number, high: number) =>
    low === high
      ? money(low)
      : t(`${K}.range`, { low: money(low), high: money(high) });
  const withTax = shown.total_tax_withheld_vnd > 0;

  return (
    <div className="space-y-3" data-testid="projected-repayments">
      <div className="flex flex-wrap items-center gap-2">
        <p className="text-sm font-semibold text-foreground">
          {t(`${K}.heading`)}
        </p>
        <Badge
          variant="outline"
          className="border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300"
        >
          {t(`${K}.badge`)}
        </Badge>
      </div>

      <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
        <Figure label={t(`${K}.perDay`)}>
          {range(shown.daily_net_low_vnd, shown.daily_net_high_vnd)}
        </Figure>
        {withTax && (
          <Figure label={t(`${K}.perDayGross`)}>
            {range(shown.daily_gross_low_vnd, shown.daily_gross_high_vnd)}
          </Figure>
        )}
        <Figure label={t(`${K}.periods`)}>
          {t(`${K}.periodsValue`, {
            count: shown.business_day_count,
            start: formatDate(shown.start_date, locale),
            end: formatDate(shown.end_date, locale),
          })}
        </Figure>
        <Figure label={t(`${K}.first`)}>
          {t(`${K}.firstValue`, {
            amount: withTax
              ? t("dashboard.investor.investments.amountSplit", {
                  net: money(shown.first_net_vnd),
                  gross: money(shown.first_gross_vnd),
                })
              : money(shown.first_net_vnd),
            date: formatDate(shown.start_date, locale),
          })}
        </Figure>
        <Figure label={t(`${K}.total`)}>{money(shown.total_net_vnd)}</Figure>
        {withTax && (
          <Figure label={t(`${K}.totalGross`)}>
            {money(shown.total_gross_vnd)}
          </Figure>
        )}
        {shown.stub_net_vnd != null && (
          <Figure label={t(`${K}.stub`)}>{money(shown.stub_net_vnd)}</Figure>
        )}
      </dl>

      <p className="text-xs leading-relaxed text-muted-foreground">
        {t(`${K}.note`, {
          date: formatDate(shown.assumed_close_date, locale),
        })}
        {withTax && ` ${t("dashboard.investor.investments.taxNote")}`}
      </p>

      <Button
        type="button"
        size="sm"
        variant="ghost"
        className="-ml-2 gap-1.5"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        {open ? (
          <ChevronUp className="h-4 w-4" />
        ) : (
          <ChevronDown className="h-4 w-4" />
        )}
        {open ? t(`${K}.hide`) : t(`${K}.show`)}
      </Button>
      {open && days.data && (
        <ul
          className="max-h-96 divide-y overflow-y-auto rounded-lg border"
          data-testid="projected-days"
        >
          {days.data.days.map((day) => (
            <li
              key={`${day.kind}-${day.day_index}`}
              className="flex items-center justify-between gap-2 px-3 py-2 text-sm"
            >
              <span className="min-w-0">
                <span className="block text-foreground">
                  {formatDate(day.due_date, locale)}
                  <span className="ml-2 text-xs text-muted-foreground">
                    {t(`dashboard.investor.investments.kind.${day.kind}`)}
                  </span>
                </span>
                <Breakdown row={day} />
              </span>
              <span className="text-right">
                <span className="block tabular-nums text-foreground">
                  {money(day.net_vnd)}
                </span>
                {day.tax_withheld_vnd > 0 && (
                  <span className="block text-[11px] tabular-nums text-muted-foreground">
                    {t("dashboard.investor.investments.inclTax", {
                      gross: money(day.gross_vnd),
                    })}
                  </span>
                )}
              </span>
            </li>
          ))}
        </ul>
      )}
      {open && days.isLoading && (
        <div
          role="status"
          aria-label={t("common.loading")}
          className="flex justify-center py-4"
        >
          <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
        </div>
      )}
      {open && days.isError && (
        <div className="flex items-center gap-2 text-sm">
          <p role="alert">{t(`${K}.loadFailed`)}</p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={loanFormed ? tranches.isFetching : days.isFetching}
            onClick={() =>
              void (loanFormed ? tranches.refetch() : days.refetch())
            }
          >
            {t("common.refresh")}
          </Button>
        </div>
      )}
    </div>
  );
}

function Figure({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="font-medium tabular-nums text-foreground">{children}</dd>
    </div>
  );
}
