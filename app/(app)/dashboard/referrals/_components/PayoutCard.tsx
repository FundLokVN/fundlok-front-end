"use client";

import Link from "next/link";
import { AlertTriangle, CheckCircle2, Clock, Landmark } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { formatCurrency } from "@/lib/format-currency";
import { useTranslations } from "@/lib/i18n";
import { CONTROL_HOVER } from "@/lib/ui-tokens";
import { cn } from "@/lib/utils";
import type { ReferralMe } from "@/services/referrals.service";

const K = "referrals.payout";

// How the referrer is paid, and what still stands in the way. The amount is
// the latest unpaid statement's closing total only, so it never moves with a
// single customer's investment (commission.md rule 15).
export function PayoutCard({ me }: { me: ReferralMe }) {
  const { t, locale } = useTranslations();
  const { payout } = me;
  const negative = payout.balance_vnd < 0;

  return (
    <Card className="p-6 md:p-8">
      <div className="space-y-1">
        <h2 className="flex items-center gap-2.5 text-lg font-semibold text-foreground">
          <Landmark className="h-5 w-5 text-primary" />
          {t(`${K}.title`)}
        </h2>
        <p className="max-w-xl text-sm text-muted-foreground">
          {payout.channel === "PAYROLL"
            ? t(`${K}.channelPayroll`)
            : t(`${K}.channelBank`)}
        </p>
      </div>

      <div className="mt-6 space-y-1">
        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
          {t(`${K}.amountLabel`)}
        </p>
        <p
          className={cn(
            "text-3xl font-bold tracking-tight",
            negative ? "text-destructive" : "text-foreground",
          )}
        >
          {negative ? "−" : ""}
          {formatCurrency(payout.balance_vnd, locale)}
        </p>
        <p className="max-w-xl text-xs text-muted-foreground">
          {negative ? t(`${K}.amountNegativeHint`) : t(`${K}.amountHint`)}
        </p>
      </div>

      <div className="mt-6">
        {payout.blocker === "NO_ACCOUNT" && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4">
            <p className="flex items-start gap-2 text-sm text-amber-700 dark:text-amber-400">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              {t(`${K}.blocker.NO_ACCOUNT`)}
            </p>
            <Button
              asChild
              variant="outline"
              size="sm"
              className={cn("rounded-full", CONTROL_HOVER)}
            >
              <Link href="/dashboard/settings/profile#bank-account">
                {t(`${K}.addBankAccount`)}
              </Link>
            </Button>
          </div>
        )}
        {(payout.blocker === "ACCOUNT_SUSPENDED" ||
          payout.blocker === "TAX_PENDING") && (
          <p className="flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-700 dark:text-amber-400">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            {t(`${K}.blocker.${payout.blocker}`)}
          </p>
        )}
        {!payout.blocker && payout.payable && (
          <p className="flex items-start gap-2 text-sm text-muted-foreground">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
            {t(`${K}.payable`)}
          </p>
        )}
        {!payout.blocker && !payout.payable && (
          <p className="flex items-start gap-2 text-sm text-muted-foreground">
            <Clock className="mt-0.5 h-4 w-4 shrink-0" />
            {t(`${K}.nothingYet`)}
          </p>
        )}
      </div>
    </Card>
  );
}
