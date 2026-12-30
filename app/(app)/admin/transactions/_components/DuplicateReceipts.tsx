"use client";

import { useState } from "react";

import { Badge } from "@/components/ui/badge";
import { useAdminDuplicateReceipts } from "@/hooks/use-admin-funding";
import { useTranslations } from "@/lib/i18n";
import { formatCurrency } from "@/lib/format-currency";
import { formatDateTime } from "@/lib/format-date";
import type {
  AdminDuplicateOriginal,
  AdminDuplicateReceipt,
} from "@/services/admin-funding.service";
import { DataTable, type Column } from "../../_components/DataTable";
import { DuplicateReceiptSheet } from "./DuplicateReceiptSheet";

const K = "admin.transactions.duplicates";

// Refused receipts FundLok had already seen, in the backend's order: ones
// first used by another investor come first (possibly someone else's receipt),
// then the oldest. A row opens both uses side by side, to close with a note.
export function DuplicateReceipts() {
  const { t, locale } = useTranslations();
  const { data, isLoading, isFetching, isError } = useAdminDuplicateReceipts();
  // Kept whole, so the panel stays put if a refresh drops the row under it.
  const [open, setOpen] = useState<AdminDuplicateReceipt | null>(null);

  const columns: Column<AdminDuplicateReceipt>[] = [
    {
      key: "occurred_at",
      header: t(`${K}.uploaded`),
      cellClassName: "whitespace-nowrap text-xs text-muted-foreground",
      sortValue: (row) => row.occurred_at,
      render: (row) => formatDateTime(row.occurred_at, locale),
    },
    {
      key: "reference_code",
      header: t(`${K}.uploadedFor`),
      cellClassName: "font-mono text-xs",
      render: (row) => row.reference_code,
    },
    {
      key: "amount_vnd",
      header: t(`${K}.amount`),
      cellClassName: "whitespace-nowrap text-xs tabular-nums",
      render: (row) => formatCurrency(row.amount_vnd, locale),
    },
    {
      key: "duplicate_type",
      header: t(`${K}.what`),
      cellClassName: "whitespace-nowrap text-xs",
      filterType: "select",
      filterValue: (row) => t(`${K}.type.${row.duplicate_type}`),
      render: (row) => t(`${K}.type.${row.duplicate_type}`),
    },
    {
      key: "original",
      header: t(`${K}.firstUsed`),
      cellClassName: "text-xs",
      sortValue: (row) => row.original?.reference_code,
      // The badge is its own component, so its words are given here.
      filterValue: (row) =>
        row.original
          ? `${row.original.reference_code} ${t(originLabelKey(row, row.original))}`
          : t(`${K}.originalUnknown`),
      render: (row) =>
        row.original ? (
          <span className="inline-flex flex-wrap items-center gap-2">
            <span className="font-mono">{row.original.reference_code}</span>
            <OriginBadge duplicate={row} />
          </span>
        ) : (
          <span className="text-muted-foreground">
            {t(`${K}.originalUnknown`)}
          </span>
        ),
    },
  ];

  // Only with nothing to show: a failed refresh must not take down a loaded
  // list, or the open panel and the note being typed in it.
  if (isError && !data) {
    return (
      <p role="alert" className="p-6 text-sm text-destructive">
        {t(`${K}.loadFailed`)}
      </p>
    );
  }

  return (
    <>
      {isError && (
        <p role="alert" className="border-b px-4 py-2 text-xs text-destructive">
          {t(`${K}.refreshFailed`)}
        </p>
      )}
      <DataTable
        columns={columns}
        rows={data ?? []}
        getRowKey={(row) => row.duplicate_event_id}
        isLoading={isLoading}
        isFetching={isFetching}
        emptyMessage={t(`${K}.empty`)}
        onRowClick={setOpen}
        getRowLabel={(row) => t(`${K}.rowLabel`, { memo: row.reference_code })}
      />
      <DuplicateReceiptSheet
        duplicate={open}
        onClose={() => setOpen(null)}
        // A late reply closes its own item, never one opened since.
        onReviewed={(id) =>
          setOpen((current) =>
            current?.duplicate_event_id === id ? null : current,
          )
        }
      />
    </>
  );
}

function originLabelKey(
  duplicate: AdminDuplicateReceipt,
  original: AdminDuplicateOriginal,
): string {
  if (original.kind !== "DISBURSEMENT") return `${K}.kind.${original.kind}`;
  return duplicate.same_investor ? `${K}.sameInvestor` : `${K}.otherInvestor`;
}

/** How the first use relates to this one. Plain only for the harmless case,
 *  the same investor's own investment; a repayment or refund receipt says so
 *  instead, since "same investor" there only means the same ticket owner. */
export function OriginBadge({
  duplicate,
}: {
  duplicate: AdminDuplicateReceipt;
}) {
  const { t } = useTranslations();
  const { original } = duplicate;
  if (!original) return null;
  const harmless = original.kind === "DISBURSEMENT" && duplicate.same_investor;
  return (
    <Badge
      variant="outline"
      className={
        harmless
          ? undefined
          : "border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300"
      }
    >
      {t(originLabelKey(duplicate, original))}
    </Badge>
  );
}
