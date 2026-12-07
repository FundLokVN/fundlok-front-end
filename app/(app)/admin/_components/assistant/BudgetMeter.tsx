"use client";

import { AlertTriangle } from "lucide-react";
import { budgetTone, formatUsd } from "@/lib/admin-assistant";
import { useTranslations } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import type { ClaudeBudget } from "@/services/admin-assistant.service";
import { resetLabel } from "./assistant-format";

/**
 * The month's Claude spend against the budget, every assistant together:
 * green, amber from the warning threshold, red once it is used up.
 */
export function BudgetMeter({
  budget,
  className,
}: {
  budget: ClaudeBudget;
  className?: string;
}) {
  const { t, locale } = useTranslations();
  const tone = budgetTone(budget.state);
  const percent = Math.min(100, Math.max(0, budget.percent_used));
  const resets = resetLabel(budget, locale);

  return (
    <div className={cn("space-y-1.5", className)}>
      <div className="flex items-baseline justify-between gap-2 text-xs">
        <span className="text-muted-foreground">
          {t("admin.assistant.budget.used", {
            spent: formatUsd(budget.spent_usd),
            budget: formatUsd(budget.budget_usd),
          })}
        </span>
        <span className={cn("font-medium tabular-nums", tone.text)}>
          {t("admin.assistant.budget.left", {
            remaining: formatUsd(budget.remaining_usd),
          })}
        </span>
      </div>
      <div
        role="meter"
        aria-label={t("admin.assistant.budget.title")}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(percent)}
        aria-valuetext={`${Math.round(percent)}%`}
        className="h-1.5 overflow-hidden rounded-full bg-muted"
      >
        <div
          className={cn("h-full rounded-full transition-[width]", tone.bar)}
          style={{ width: `${percent}%` }}
        />
      </div>
      {budget.state === "ok" ? (
        <p className="text-[11px] text-muted-foreground">
          {t("admin.assistant.budget.resets", { date: resets })}
        </p>
      ) : (
        <p className={cn("flex items-start gap-1.5 text-[11px]", tone.text)}>
          <AlertTriangle className="mt-px h-3 w-3 shrink-0" />
          {budget.state === "warning"
            ? t("admin.assistant.budget.warning", {
                percent: Math.floor(percent),
                date: resets,
              })
            : budget.state === "exhausted"
              ? t("admin.assistant.budget.exhausted", { date: resets })
              : t("admin.assistant.budget.off")}
        </p>
      )}
    </div>
  );
}
