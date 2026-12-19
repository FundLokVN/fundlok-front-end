"use client";

import { useState } from "react";
import { AlertTriangle, Download, ExternalLink, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  useReferralPayrollExport,
  useReferralReport,
} from "@/hooks/use-admin-referrals";
import { formatCurrency } from "@/lib/format-currency";
import { useTranslations } from "@/lib/i18n";
import { adminReferralErrorMessage } from "@/lib/referral-errors";
import { cn } from "@/lib/utils";
import type { PayrollLine } from "@/services/admin-referrals.service";
import { bpsLabel, previousPeriod } from "./period";

const K = "admin.referrals.reports";

const CSV_COLUMNS: [keyof PayrollLine, string][] = [
  ["full_name", "full_name"],
  ["payroll_ref", "payroll_ref"],
  ["kind", "kind"],
  ["id_number", "id_number"],
  ["gross_vnd", "gross_vnd"],
  ["pit_withheld_vnd", "pit_withheld_vnd"],
  ["net_vnd", "net_vnd"],
  ["bank_name", "bank_name"],
  ["account_number", "account_number"],
  ["account_name", "account_name"],
  ["statement_id", "statement_id"],
];

function csvCell(value: unknown): string {
  const text = value === null || value === undefined ? "" : String(value);
  // Quote everything and neutralise a leading formula character, so a name
  // like "=HYPERLINK(...)" stays text in a spreadsheet.
  const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
  return `"${safe.replace(/"/g, '""')}"`;
}

function downloadCsv(period: string, lines: PayrollLine[]) {
  const header = CSV_COLUMNS.map(([, name]) => name).join(",");
  const rows = lines.map((line) =>
    CSV_COLUMNS.map(([key]) => csvCell(line[key])).join(","),
  );
  // A BOM so Excel reads the Vietnamese names as UTF-8.
  const blob = new Blob([`\uFEFF${[header, ...rows].join("\r\n")}`], {
    type: "text/csv;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `referral-payroll-${period}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

/**
 * The monthly guardrail report (commission against money disbursed), for
 * every admin; and for SYSTEM_ADMIN the payroll export of approved
 * statements: bank details, ID numbers and an ID-card link valid 15 minutes,
 * so it is fetched only on request and never cached.
 */
export function ReportsTab({ canEdit }: { canEdit: boolean }) {
  const { t, locale } = useTranslations();
  const [period, setPeriod] = useState(previousPeriod);
  const report = useReferralReport(period || null);
  const [exportPeriod, setExportPeriod] = useState<string | null>(null);
  const payroll = useReferralPayrollExport(exportPeriod);

  // A replaced bank account or a paid statement can disappear between
  // preview and export. Use only the response to this download request.
  const downloadPayroll = async () => {
    const result = await payroll.refetch();
    if (result.isSuccess && result.data.lines.length > 0) {
      downloadCsv(result.data.period, result.data.lines);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-1 rounded-lg border bg-card p-4">
        <Label htmlFor="referral-report-period" className="text-xs">
          {t(`${K}.period`)}
        </Label>
        <Input
          id="referral-report-period"
          type="month"
          disabled={payroll.isFetching}
          value={period}
          onChange={(event) => {
            setPeriod(event.target.value);
            setExportPeriod(null);
          }}
          className="h-8 w-full sm:w-44"
        />
      </div>

      <section className="space-y-3 rounded-lg border bg-card p-4">
        <div>
          <h2 className="text-base font-semibold text-foreground">
            {t(`${K}.guardrailTitle`)}
          </h2>
          <p className="text-xs text-muted-foreground">
            {t(`${K}.guardrailHint`)}
          </p>
        </div>
        {report.isLoading && (
          <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
        )}
        {report.isError && (
          <p role="alert" className="text-sm text-destructive">
            {adminReferralErrorMessage(report.error, t, locale)}
          </p>
        )}
        {report.data && (
          <>
            <dl className="grid gap-3 text-sm sm:grid-cols-3">
              <Stat
                label={t(`${K}.disbursed`)}
                value={formatCurrency(report.data.disbursed_vnd, locale)}
              />
              <Stat
                label={t(`${K}.commission`)}
                value={formatCurrency(
                  report.data.commission_earned_vnd,
                  locale,
                )}
              />
              <Stat
                label={t(`${K}.commissionRate`)}
                value={bpsLabel(report.data.commission_bps)}
              />
              <Stat
                label={t(`${K}.loansFormed`)}
                value={String(report.data.loans_formed)}
              />
              <Stat
                label={t(`${K}.loansWithEntry`)}
                value={`${report.data.loans_with_entry} (${bpsLabel(report.data.share_with_entry_bps)})`}
                tone={report.data.above_guardrail ? "warn" : undefined}
              />
              <Stat
                label={t(`${K}.guardrail`)}
                value={bpsLabel(report.data.guardrail_bps)}
              />
            </dl>
            {report.data.above_guardrail && (
              <p className="flex items-start gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-amber-700 dark:text-amber-400">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                {t(`${K}.aboveGuardrail`)}
              </p>
            )}
          </>
        )}
      </section>

      {canEdit && (
        <section className="space-y-3 rounded-lg border bg-card p-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-foreground">
                {t(`${K}.payrollTitle`)}
              </h2>
              <p className="max-w-2xl text-xs text-muted-foreground">
                {t(`${K}.payrollHint`)}
              </p>
            </div>
            <div className="flex gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={!period || payroll.isFetching}
                onClick={() =>
                  exportPeriod === period
                    ? void payroll.refetch()
                    : setExportPeriod(period)
                }
              >
                {payroll.isFetching && (
                  <Loader2 className="h-4 w-4 animate-spin" />
                )}
                {t(`${K}.loadPayroll`)}
              </Button>
              {payroll.isSuccess && payroll.data.lines.length > 0 && (
                <Button
                  type="button"
                  size="sm"
                  className="gap-1.5"
                  disabled={payroll.isFetching}
                  onClick={downloadPayroll}
                >
                  <Download className="h-4 w-4" />
                  {t(`${K}.downloadCsv`)}
                </Button>
              )}
            </div>
          </div>
          {payroll.isError && (
            <p role="alert" className="text-sm text-destructive">
              {adminReferralErrorMessage(payroll.error, t, locale)}
            </p>
          )}
          {payroll.isSuccess && payroll.data.lines.length === 0 && (
            <p className="text-sm text-muted-foreground">
              {t(`${K}.payrollEmpty`)}
            </p>
          )}
          {payroll.isSuccess && payroll.data.lines.length > 0 && (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t(`${K}.columns.name`)}</TableHead>
                    <TableHead>{t(`${K}.columns.payrollRef`)}</TableHead>
                    <TableHead className="text-right">
                      {t(`${K}.columns.gross`)}
                    </TableHead>
                    <TableHead className="text-right">
                      {t(`${K}.columns.tax`)}
                    </TableHead>
                    <TableHead className="text-right">
                      {t(`${K}.columns.net`)}
                    </TableHead>
                    <TableHead>{t(`${K}.columns.bank`)}</TableHead>
                    <TableHead>{t(`${K}.columns.idCard`)}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {payroll.data.lines.map((line) => (
                    <TableRow key={line.statement_id}>
                      <TableCell className="font-medium">
                        {line.full_name ?? line.user_id.slice(0, 8)}
                        {line.id_number && (
                          <span className="block font-mono text-xs text-muted-foreground">
                            {line.id_number}
                          </span>
                        )}
                      </TableCell>
                      <TableCell>{line.payroll_ref ?? "—"}</TableCell>
                      <TableCell className="text-right">
                        {formatCurrency(line.gross_vnd, locale)}
                      </TableCell>
                      <TableCell className="text-right">
                        {formatCurrency(line.pit_withheld_vnd, locale)}
                      </TableCell>
                      <TableCell className="text-right font-medium">
                        {formatCurrency(line.net_vnd, locale)}
                      </TableCell>
                      <TableCell className="text-xs">
                        {line.bank_name}
                        <span className="block font-mono">
                          {line.account_number}
                        </span>
                        <span className="block text-muted-foreground">
                          {line.account_name}
                        </span>
                      </TableCell>
                      <TableCell>
                        {line.id_card_url ? (
                          <a
                            href={line.id_card_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-xs text-primary underline-offset-2 hover:underline"
                          >
                            {t(`${K}.openIdCard`)}
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        ) : (
                          <span className="text-xs text-muted-foreground">
                            {t(`${K}.noIdCard`)}
                          </span>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              <p className="mt-2 text-xs text-muted-foreground">
                {t(`${K}.idCardExpiry`)}
              </p>
            </div>
          )}
        </section>
      )}
    </div>
  );
}

function Stat({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone?: "warn";
}) {
  return (
    <div className="rounded-lg border border-border/60 bg-muted/20 p-3">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd
        className={cn(
          "mt-0.5 text-lg font-semibold text-foreground",
          tone === "warn" && "text-amber-600 dark:text-amber-400",
        )}
      >
        {value}
      </dd>
    </div>
  );
}
