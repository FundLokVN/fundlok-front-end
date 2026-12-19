"use client";

import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useReferralStatements } from "@/hooks/use-admin-referrals";
import { formatCurrency } from "@/lib/format-currency";
import { useTranslations } from "@/lib/i18n";
import { periodLabel, STATEMENT_STATUS_CLASSES } from "@/lib/referral-ui";
import { cn } from "@/lib/utils";
import type { AdminStatement } from "@/services/admin-referrals.service";
import type { StatementStatus } from "@/services/referrals.service";
import { DataTable, type Column } from "../../_components/DataTable";
import { previousPeriod } from "./period";
import { StatementSheet } from "./StatementSheet";

const K = "admin.referrals.statements";
const STATUSES: readonly StatementStatus[] = [
  "DRAFT",
  "APPROVED",
  "PAID",
  "CARRIED",
];

// Monthly statements for one period: approve, carry or mark paid from the
// side panel. Lines are loaded with the list so the panel opens at once.
export function StatementsTab({ canEdit }: { canEdit: boolean }) {
  const { t, locale } = useTranslations();
  const [period, setPeriod] = useState(previousPeriod);
  const [status, setStatus] = useState<StatementStatus | "ALL">("ALL");
  const [openId, setOpenId] = useState<string | null>(null);
  const statements = useReferralStatements({
    period: period || undefined,
    status: status === "ALL" ? undefined : status,
    include: "lines",
  });
  const rows = statements.data ?? [];
  // Read from the list so the panel follows the row after approve or carry.
  const open = rows.find((row) => row.id === openId) ?? null;

  const columns: Column<AdminStatement>[] = [
    {
      key: "referrer",
      header: t(`${K}.columns.referrer`),
      render: (row) => (
        <div className="min-w-0">
          <p className="font-medium text-foreground">
            {row.referrer.full_name ?? row.referrer.user_id.slice(0, 8)}
          </p>
          {row.referrer.is_staff && (
            <p className="text-xs text-muted-foreground">
              {t(`${K}.staffKind.${row.referrer.kind ?? "OTHER"}`)}
            </p>
          )}
        </div>
      ),
      sortable: true,
      sortValue: (row) => row.referrer.full_name ?? "",
    },
    {
      key: "period",
      header: t(`${K}.columns.period`),
      render: (row) => periodLabel(row.period_month),
    },
    {
      key: "closing",
      header: t(`${K}.columns.closing`),
      headClassName: "text-right",
      cellClassName: "text-right font-medium",
      render: (row) => (
        <span className={cn(row.closing_balance_vnd < 0 && "text-destructive")}>
          {row.closing_balance_vnd < 0 ? "−" : ""}
          {formatCurrency(row.closing_balance_vnd, locale)}
        </span>
      ),
      sortable: true,
      sortValue: (row) => row.closing_balance_vnd,
    },
    {
      key: "channel",
      header: t(`${K}.columns.channel`),
      render: (row) =>
        row.channel ? t(`${K}.channel.${row.channel}`) : "—",
    },
    {
      key: "status",
      header: t(`${K}.columns.status`),
      render: (row) => (
        <div className="space-y-1">
          <Badge
            className={cn(
              "rounded-full border",
              STATEMENT_STATUS_CLASSES[row.status],
            )}
          >
            {t(`${K}.status.${row.status}`)}
          </Badge>
          {row.blocker && (
            <p className="text-xs text-amber-600 dark:text-amber-400">
              {t(`${K}.blocker.${row.blocker}`)}
            </p>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="rounded-lg border bg-card">
      <div className="flex flex-col gap-3 border-b p-4 sm:flex-row sm:items-end">
        <div className="space-y-1">
          <Label htmlFor="referral-statement-period" className="text-xs">
            {t(`${K}.period`)}
          </Label>
          <Input
            id="referral-statement-period"
            type="month"
            value={period}
            onChange={(event) => setPeriod(event.target.value)}
            className="h-8 w-full sm:w-44"
          />
        </div>
        <div className="space-y-1">
          <Label className="text-xs">{t("admin.table.status")}</Label>
          <Select
            value={status}
            onValueChange={(value) =>
              setStatus(value as StatementStatus | "ALL")
            }
          >
            <SelectTrigger
              size="sm"
              className="w-full sm:w-44"
              aria-label={t("admin.table.status")}
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">{t(`${K}.allStatuses`)}</SelectItem>
              {STATUSES.map((value) => (
                <SelectItem key={value} value={value}>
                  {t(`${K}.status.${value}`)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
      {statements.isError && (
        <p role="alert" className="p-4 text-sm text-destructive">
          {t(`${K}.loadFailed`)}
        </p>
      )}
      <DataTable
        columns={columns}
        rows={rows}
        getRowKey={(row) => row.id}
        isLoading={statements.isLoading}
        isFetching={statements.isFetching}
        emptyMessage={t(`${K}.empty`)}
        onRowClick={(row) => setOpenId(row.id)}
        getRowLabel={(row) =>
          t(`${K}.openRow`, {
            name: row.referrer.full_name ?? row.referrer.user_id,
          })
        }
      />
      <StatementSheet
        statement={open}
        canEdit={canEdit}
        onOpenChange={(value) => {
          if (!value) setOpenId(null);
        }}
      />
    </div>
  );
}
