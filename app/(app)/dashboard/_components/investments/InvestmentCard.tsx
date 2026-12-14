"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, ChevronDown, ChevronUp, Loader2 } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  useRepaymentProjection,
  useRepaymentSchedule,
} from "@/hooks/use-repayment";
import { formatCurrency } from "@/lib/format-currency";
import { formatDate } from "@/lib/format-date";
import { useTranslations } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import type {
  Tranche,
  TrancheRepaymentSummary,
} from "@/services/funding.service";
import type { RepaymentRow } from "@/services/repayment.service";
import { InvestmentSchedule } from "./InvestmentSchedule";
import { ProjectedRepayments, projectionSummary } from "./ProjectedRepayments";
import { SignedContracts } from "./SignedContracts";

const K = "dashboard.investor.investments";

/** Confirmed and reported repayments, the schedule total, and the next day due. */
export function repaymentSummary(rows: RepaymentRow[]) {
  const total = rows.reduce((sum, row) => sum + row.net_vnd, 0);
  const paid = rows
    .filter((row) => row.status === "MATCHED")
    .reduce((sum, row) => sum + row.net_vnd, 0);
  const reported = rows
    .filter((row) => row.status === "PRESUMED_PAID")
    .reduce((sum, row) => sum + row.net_vnd, 0);
  const next = rows.find((row) => row.status === "DUE" && row.net_vnd > 0);
  return { total, paid, reported, next };
}

/** The list's own summary (GET /funding/me/tranches `repayment`), in the shape the card shows. */
function listSummary(repayment: TrancheRepaymentSummary) {
  return {
    total: repayment.total_net_vnd,
    paid: repayment.paid_net_vnd,
    reported: repayment.reported_net_vnd,
    next: repayment.next,
  };
}

// One investment. While the transfer is awaited it links back to it; once the
// money is received it shows the projected repayment (until the round closes);
// once repaying, what has been paid, the next payment and the real schedule.
//
// The figures come with the list itself, so a list of N investments makes no
// schedule or projection request per card (an N+1); the whole schedule, or
// the projected days, are fetched only when the investor opens them. A
// backend that does not send `repayment` or `projection` yet falls back to
// working them out from the schedule or the projection.
export function InvestmentCard({ tranche }: { tranche: Tranche }) {
  const { t, locale } = useTranslations();
  const repaying = tranche.status === "ACTIVE";
  const [open, setOpen] = useState(false);
  const fromList = tranche.repayment;
  const schedule = useRepaymentSchedule(
    tranche.id,
    repaying && (open || fromList === undefined),
  );
  const received = tranche.status === "CONFIRMED";
  const projectionFromList = tranche.projection;
  const projection = useRepaymentProjection(
    tranche.id,
    received && projectionFromList === undefined,
  );
  const projected =
    projectionFromList !== undefined
      ? projectionFromList
      : projection.data
        ? projectionSummary(projection.data)
        : null;
  const money = (vnd: number) => formatCurrency(vnd, locale);
  const awaitingTransfer =
    tranche.status === "RESERVED" || tranche.status === "SIGNED";
  const summary = fromList
    ? listSummary(fromList)
    : schedule.data
      ? repaymentSummary(schedule.data)
      : null;

  return (
    <article
      className="space-y-3 rounded-xl border bg-card p-4"
      data-testid="investment-card"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 space-y-0.5">
          <p className="truncate font-semibold text-foreground">
            {tranche.project_name ?? "—"}
          </p>
          <p className="text-xs text-muted-foreground">
            {t(`${K}.memo`)}{" "}
            <span className="font-mono">{tranche.reference_code}</span>
            {tranche.term_months != null && (
              <>
                {" · "}
                {t(`${K}.termMonths`, { count: tranche.term_months })}
              </>
            )}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-lg font-bold tabular-nums text-foreground">
            {money(tranche.amount_vnd)}
          </span>
          <Badge
            variant="outline"
            className={cn(
              (tranche.status === "CONFIRMED" || repaying) &&
                "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
              tranche.status === "VOID" &&
                "border-destructive/40 bg-destructive/10 text-destructive",
            )}
          >
            {t(`${K}.status.${tranche.status}`)}
          </Badge>
        </div>
      </div>

      {awaitingTransfer && tranche.project_id && (
        <Button asChild size="sm" variant="outline" className="gap-1.5">
          <Link href={`/dashboard/invest?projectId=${tranche.project_id}`}>
            {t(`${K}.continue`)}
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </Button>
      )}
      {received &&
        (projected ? (
          <ProjectedRepayments trancheId={tranche.id} summary={projected} />
        ) : (
          <p className="text-xs leading-relaxed text-muted-foreground">
            {t(`${K}.waitingClose`)}
          </p>
        ))}

      {repaying && summary && (
        <div className="space-y-2">
          <div className="grid gap-2 text-sm sm:grid-cols-2">
            <p className="text-foreground">
              {t(`${K}.received`, {
                paid: money(summary.paid),
                total: money(summary.total),
              })}
            </p>
            {summary.next && (
              <p className="text-foreground sm:text-right">
                {t(`${K}.next`, {
                  amount:
                    summary.next.tax_withheld_vnd > 0
                      ? t(`${K}.amountSplit`, {
                          net: money(summary.next.net_vnd),
                          gross: money(summary.next.gross_vnd),
                        })
                      : money(summary.next.net_vnd),
                  date: formatDate(summary.next.due_date, locale),
                })}
              </p>
            )}
          </div>
          {summary.reported > 0 && (
            <p className="text-xs text-muted-foreground">
              {t(`${K}.reported`, { amount: money(summary.reported) })}
            </p>
          )}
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
            {open ? t(`${K}.hideSchedule`) : t(`${K}.schedule`)}
          </Button>
          {open && schedule.data && (
            <InvestmentSchedule trancheId={tranche.id} rows={schedule.data} />
          )}
          {open && schedule.isLoading && (
            <div
              role="status"
              aria-label={t("common.loading")}
              className="flex justify-center py-4"
            >
              <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
            </div>
          )}
        </div>
      )}

      {repaying && (open || fromList === undefined) && schedule.isError && (
        <div className="flex items-center gap-2 text-sm">
          <p role="alert">{t(`${K}.scheduleLoadFailed`)}</p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={schedule.isFetching}
            onClick={() => void schedule.refetch()}
          >
            {t("common.refresh")}
          </Button>
        </div>
      )}

      {/* Signed on Day 14: both contracts can be reopened at any time. */}
      {tranche.signed_at && <SignedContracts trancheId={tranche.id} />}
    </article>
  );
}
