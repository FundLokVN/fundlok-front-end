"use client";

import { useMemo, useState } from "react";
import { AnimatePresence, m } from "framer-motion";
import { EASE_OUT } from "@/lib/motion";
import Link from "next/link";
import { History, RefreshCw, Search, SlidersHorizontal } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useRequireAuth } from "@/hooks/use-authentication";
import {
  useBusinessTransactions,
  useMyTransactions,
} from "@/hooks/use-portfolio";
import { pageTransitionProps } from "@/lib/animations";
import { useTranslations } from "@/lib/i18n";
import { TransactionSummaryCards } from "./_components/TransactionSummaryCards";
import { TransactionsTable } from "./_components/TransactionsTable";
import { SmeTransactionSummaryCards } from "./_components/sme/SmeTransactionSummaryCards";
import {
  SME_TYPE_FILTERS,
  summarizeSme,
} from "./_components/sme/mock-sme-transactions";
import { transactionStatusLabelKey } from "./_components/TransactionStatusBadge";
import { transactionTypeLabelKey } from "./_components/TransactionTypeCell";
import { summarize } from "./_components/mock-transactions";
import type {
  Transaction,
  TransactionStatus,
  TransactionType,
} from "@/services/portfolio.service";
import { CONTROL_HOVER, CONTROL_IDLE } from "@/lib/ui-tokens";

// Nothing yet. Module-level so its identity is stable across renders (the
// useMemos below depend on it).
const NO_TRANSACTIONS: Transaction[] = [];

// No DEPOSIT or WITHDRAWAL filter: FundLok holds no money (ADR-009), so there
// is no platform balance to pay into or take out of.
const TYPE_FILTERS: TransactionType[] = [
  "INVESTMENT",
  "RETURN",
  "REPAYMENT",
  "FEE",
];

const STATUS_FILTERS: TransactionStatus[] = ["COMPLETED", "PENDING", "FAILED"];

function TransactionsSkeleton() {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className="bg-card border border-border rounded-xl p-5 space-y-2 shadow-xs"
          >
            <Skeleton className="h-3 w-20 rounded-sm" />
            <Skeleton className="h-7 w-28 rounded-md" />
            <Skeleton className="h-3 w-24 rounded-sm" />
          </div>
        ))}
      </div>
      <div className="bg-card border border-border rounded-xl p-5 space-y-4 shadow-xs">
        {[1, 2, 3, 4, 5, 6].map((i) => (
          <div key={i} className="flex items-center gap-4">
            <Skeleton className="h-9 w-9 rounded-full shrink-0" />
            <Skeleton className="h-4 flex-1 rounded-sm" />
            <Skeleton className="h-4 w-24 rounded-sm hidden sm:block" />
            <Skeleton className="h-5 w-20 rounded-full" />
          </div>
        ))}
      </div>
    </div>
  );
}

export default function TransactionsClient() {
  const { user, isLoading: isAuthLoading } = useRequireAuth();
  const { t } = useTranslations();

  // FE-013: a borrower's ledger is the other half of the omnibus flow —
  // disbursement in, repayments and fees out. Investments, returns and
  // distributions describe an investor, so the SME gets its own dataset,
  // summary tiles and filter chips rather than the investor screen relabelled.
  const isSme = user?.role === "SME";
  // Each side's real money in and out. An investor: each investment sent to a
  // business, and each day it repaid them. A business: each investment it
  // received, each day it repaid an investor, and FundLok's fee invoices.
  const isInvestor = user?.role === "INVESTOR";
  const mine = useMyTransactions(isInvestor);
  const business = useBusinessTransactions(isSme);
  const ledger = isSme ? business : mine;
  const transactions =
    ((isSme || isInvestor) && ledger.data) || NO_TRANSACTIONS;
  const typeFilters = isSme ? SME_TYPE_FILTERS : TYPE_FILTERS;

  // All local UI state: none of this round-trips to the server, so it stays in
  // useState rather than React Query.
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedType, setSelectedType] = useState<TransactionType | "ALL">(
    "ALL",
  );
  const [selectedStatus, setSelectedStatus] = useState<
    TransactionStatus | "ALL"
  >("ALL");

  const filteredTransactions = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();

    return transactions.filter((txn) => {
      const matchesSearch =
        query === "" ||
        txn.counterparty.toLowerCase().includes(query) ||
        txn.reference.toLowerCase().includes(query) ||
        (txn.method_ref ?? "").toLowerCase().includes(query);
      const matchesType = selectedType === "ALL" || txn.type === selectedType;
      const matchesStatus =
        selectedStatus === "ALL" || txn.status === selectedStatus;

      return matchesSearch && matchesType && matchesStatus;
    });
  }, [transactions, searchTerm, selectedType, selectedStatus]);

  // Totals reflect what is on screen, so they stay consistent with the filters.
  const summary = useMemo(
    () => summarize(filteredTransactions),
    [filteredTransactions],
  );
  const smeSummary = useMemo(
    () => summarizeSme(filteredTransactions),
    [filteredTransactions],
  );

  return (
    <m.div {...pageTransitionProps} className="space-y-6 md:space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-3xl font-bold tracking-tight">
            {t(
              isSme
                ? "dashboard.transactions.smeTitle"
                : "dashboard.transactions.title",
            )}
          </h2>
          <p className="text-sm text-muted-foreground mt-2">
            {t(
              isSme
                ? "dashboard.transactions.smeSubtitle"
                : "dashboard.transactions.subtitle",
            )}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {transactions.length > 0 && (
            <div className="flex items-center gap-2 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 px-3 py-1.5 rounded-full text-xs font-semibold w-fit border border-emerald-500/20">
              <History className="h-4 w-4" />
              <span>
                {t("dashboard.transactions.count", {
                  count: transactions.length,
                })}
              </span>
            </div>
          )}
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void ledger.refetch?.()}
            disabled={Boolean(ledger.isFetching)}
            className="h-8 gap-1.5 text-xs font-medium cursor-pointer"
            aria-label={t("common.refresh")}
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${ledger.isFetching ? "animate-spin" : ""}`}
            />
            <span>{t("common.refresh")}</span>
          </Button>
        </div>
      </div>

      {isAuthLoading || ((isSme || isInvestor) && ledger.isLoading) ? (
        <TransactionsSkeleton />
      ) : transactions.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-card/40 py-20 px-4 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-muted text-muted-foreground mb-4">
            <History className="h-6 w-6" />
          </div>
          <h3 className="text-lg font-semibold text-foreground">
            {t(
              isSme
                ? "dashboard.transactions.smeEmptyTitle"
                : "dashboard.transactions.emptyTitle",
            )}
          </h3>
          <p className="text-sm text-muted-foreground mt-1 max-w-sm">
            {t(
              isSme
                ? "dashboard.transactions.smeEmptyDescription"
                : "dashboard.transactions.emptyDescription",
            )}
          </p>
          <Button asChild className="mt-6 px-6">
            <Link href={isSme ? "/project-application" : "/dashboard/projects"}>
              {t(
                isSme
                  ? "dashboard.transactions.smeEmptyAction"
                  : "dashboard.transactions.emptyAction",
              )}
            </Link>
          </Button>
        </div>
      ) : (
        <>
          {isSme ? (
            <SmeTransactionSummaryCards summary={smeSummary} />
          ) : (
            <TransactionSummaryCards summary={summary} />
          )}

          <div className="flex flex-col md:flex-row gap-4 items-start md:items-center justify-between">
            <div className="relative w-full md:max-w-md">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder={t("dashboard.transactions.searchPlaceholder")}
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="p-1 rounded-xl bg-muted/50 border border-border/60 w-fit flex items-center gap-1">
                {(["ALL", ...STATUS_FILTERS] as const).map((status) => (
                  <button
                    key={status}
                    type="button"
                    onClick={() => setSelectedStatus(status)}
                    className={`px-3 py-2 rounded-lg text-xs font-semibold uppercase transition duration-200 cursor-pointer ${
                      selectedStatus === status
                        ? "bg-card text-foreground shadow-xs border border-border/40"
                        : `${CONTROL_IDLE} bg-transparent border border-transparent`
                    }`}
                  >
                    {status === "ALL"
                      ? t("common.all")
                      : t(transactionStatusLabelKey(status))}
                  </button>
                ))}
              </div>

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void ledger.refetch?.()}
                disabled={Boolean(ledger.isFetching)}
                className="h-9 gap-1.5 text-xs font-medium cursor-pointer"
                aria-label={t("common.refresh")}
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${ledger.isFetching ? "animate-spin" : ""}`}
                />
                <span>{t("common.refresh")}</span>
              </Button>
            </div>
          </div>

          <div className="flex flex-wrap gap-2 items-center">
            <span className="text-sm font-medium text-muted-foreground flex items-center gap-1.5 mr-1">
              <SlidersHorizontal className="h-3.5 w-3.5" />
              {t("dashboard.transactions.filterByType")}
            </span>
            {(["ALL", ...typeFilters] as const).map((type) => (
              <Badge
                key={type}
                variant={selectedType === type ? "default" : "outline"}
                className={`cursor-pointer rounded-full transition ${
                  selectedType === type
                    ? "bg-primary text-primary-foreground hover:bg-primary/90"
                    : CONTROL_HOVER
                }`}
                onClick={() => setSelectedType(type)}
              >
                {type === "ALL"
                  ? t("common.all")
                  : t(transactionTypeLabelKey(type))}
              </Badge>
            ))}
          </div>

          <div className="flex items-center justify-between gap-2">
            <div className="text-xs font-semibold text-muted-foreground tracking-wide">
              {t("dashboard.transactions.showing", {
                shown: filteredTransactions.length,
                total: transactions.length,
              })}
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void ledger.refetch?.()}
              disabled={Boolean(ledger.isFetching)}
              className="h-7 gap-1 px-2.5 text-xs font-medium cursor-pointer"
              aria-label={t("common.refresh")}
            >
              <RefreshCw
                className={`h-3 w-3 ${ledger.isFetching ? "animate-spin" : ""}`}
              />
              <span>{t("common.refresh")}</span>
            </Button>
          </div>

          <AnimatePresence mode="wait">
            {filteredTransactions.length > 0 ? (
              <m.div
                key="table"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2, ease: EASE_OUT }}
              >
                <TransactionsTable transactions={filteredTransactions} />
              </m.div>
            ) : (
              <m.div
                key="empty"
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.25, ease: EASE_OUT }}
                className="text-center py-16 bg-muted/30 rounded-lg border border-dashed flex flex-col items-center justify-center p-6"
              >
                <History className="h-10 w-10 text-muted-foreground/60 mb-4" />
                <h3 className="text-lg font-semibold text-foreground mb-2">
                  {t("dashboard.transactions.empty.title")}
                </h3>
                <p className="text-muted-foreground max-w-md">
                  {t("dashboard.transactions.empty.description")}
                </p>
              </m.div>
            )}
          </AnimatePresence>
        </>
      )}
    </m.div>
  );
}
