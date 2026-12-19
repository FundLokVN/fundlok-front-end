"use client";

import { FileText, Loader2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useMyReferralStatements } from "@/hooks/use-referrals";
import { formatCurrency } from "@/lib/format-currency";
import { formatDate } from "@/lib/format-date";
import { useTranslations } from "@/lib/i18n";
import { periodLabel, STATEMENT_STATUS_CLASSES } from "@/lib/referral-ui";
import { cn } from "@/lib/utils";
import type { MyStatement } from "@/services/referrals.service";

const K = "referrals.statements";

function Money({ value, locale }: { value: number; locale: string }) {
  return (
    <span className={cn(value < 0 && "text-destructive")}>
      {value < 0 ? "−" : ""}
      {formatCurrency(value, locale)}
    </span>
  );
}

// The referrer's monthly statements: totals only, never a customer or a
// per-customer line (brief rule 9). A paid one shows the tax withheld and the
// net received (agreement clause 6.5).
export function StatementsCard() {
  const { t, locale } = useTranslations();
  const statements = useMyReferralStatements();
  const list = statements.data ?? [];

  return (
    <Card className="p-6 md:p-8">
      <div className="mb-5 space-y-1">
        <h2 className="flex items-center gap-2.5 text-lg font-semibold text-foreground">
          <FileText className="h-5 w-5 text-primary" />
          {t(`${K}.title`)}
        </h2>
        <p className="max-w-2xl text-sm text-muted-foreground">
          {t(`${K}.description`)}
        </p>
      </div>

      {statements.isLoading && (
        <div className="flex justify-center py-6">
          <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
        </div>
      )}
      {statements.isError && (
        <p role="alert" className="text-sm text-destructive">
          {t(`${K}.loadFailed`)}
        </p>
      )}
      {statements.isSuccess && list.length === 0 && (
        <p className="rounded-xl border border-dashed border-border p-5 text-center text-sm text-muted-foreground">
          {t(`${K}.empty`)}
        </p>
      )}

      {list.length > 0 && (
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t(`${K}.columns.month`)}</TableHead>
                <TableHead className="text-right">
                  {t(`${K}.columns.opening`)}
                </TableHead>
                <TableHead className="text-right">
                  {t(`${K}.columns.earned`)}
                </TableHead>
                <TableHead className="text-right">
                  {t(`${K}.columns.deducted`)}
                </TableHead>
                <TableHead className="text-right">
                  {t(`${K}.columns.held`)}
                </TableHead>
                <TableHead className="text-right">
                  {t(`${K}.columns.closing`)}
                </TableHead>
                <TableHead>{t(`${K}.columns.status`)}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {list.map((row) => (
                <StatementRow
                  key={row.period_month}
                  row={row}
                  t={t}
                  locale={locale}
                />
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </Card>
  );
}

function StatementRow({
  row,
  t,
  locale,
}: {
  row: MyStatement;
  t: (key: string, values?: Record<string, string | number>) => string;
  locale: string;
}) {
  return (
      <TableRow className="align-top">
        <TableCell className="font-medium">
          {periodLabel(row.period_month)}
        </TableCell>
        <TableCell className="text-right">
          <Money value={row.opening_balance_vnd} locale={locale} />
        </TableCell>
        <TableCell className="text-right">
          <Money value={row.earned_vnd} locale={locale} />
        </TableCell>
        <TableCell className="text-right">
          {/* Stored as zero or below: REVERSAL and CLAWBACK lines. */}
          <Money value={row.deducted_vnd} locale={locale} />
        </TableCell>
        <TableCell className="text-right text-muted-foreground">
          <Money value={row.held_vnd} locale={locale} />
        </TableCell>
        <TableCell className="text-right font-semibold">
          <Money value={row.closing_balance_vnd} locale={locale} />
        </TableCell>
        <TableCell className="min-w-48 space-y-1">
          <Badge
            className={cn(
              "rounded-full border",
              STATEMENT_STATUS_CLASSES[row.status],
            )}
          >
            {t(`${K}.status.${row.status}`)}
          </Badge>
          {row.status === "CARRIED" && row.carry_reason && (
            <p className="text-xs text-muted-foreground">
              {t(`${K}.carryReason.${row.carry_reason}`)}
            </p>
          )}
          {row.status === "PAID" && (
            <div className="space-y-0.5 text-xs text-muted-foreground">
              {row.paid_at && (
                <p>
                  {t(`${K}.paidOn`, {
                    date: formatDate(row.paid_at, locale),
                  })}
                </p>
              )}
              {row.pit_withheld_vnd !== null && (
                <p>
                  {t(`${K}.taxWithheld`, {
                    amount: formatCurrency(row.pit_withheld_vnd, locale),
                  })}
                </p>
              )}
              {row.net_vnd !== null && (
                <p className="font-medium text-foreground">
                  {t(`${K}.netReceived`, {
                    amount: formatCurrency(row.net_vnd, locale),
                  })}
                </p>
              )}
            </div>
          )}
        </TableCell>
      </TableRow>
  );
}
