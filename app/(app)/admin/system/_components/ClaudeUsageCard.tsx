"use client";

import { Loader2, Sparkles } from "lucide-react";
import { Bar, BarChart, XAxis } from "recharts";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { useClaudeUsageBreakdown } from "@/hooks/use-admin-assistant";
import { formatUsd } from "@/lib/admin-assistant";
import { formatDate } from "@/lib/format-date";
import { useTranslations } from "@/lib/i18n";
import { BudgetMeter } from "../../_components/assistant/BudgetMeter";

const chartConfig = {
  spent_usd: {
    label: "US$",
    theme: { light: "#475569", dark: "#94a3b8" },
  },
} satisfies ChartConfig;

/**
 * What every Claude feature cost this month (Ask FundLok, blog SEO
 * suggestions, email drafts) against the monthly budget: by feature, model,
 * day and admin. SYSTEM_ADMIN only; the read is audited (it names staff).
 */
export function ClaudeUsageCard() {
  const { t, locale } = useTranslations();
  const { data, isLoading, isError } = useClaudeUsageBreakdown();

  const featureLabel = (feature: string) => {
    const key = `admin.system.claudeUsage.features.${feature}`;
    const label = t(key);
    return label === key ? feature : label;
  };

  return (
    <div className="rounded-lg border bg-card p-6">
      <div className="flex flex-col gap-1">
        <h2 className="flex items-center gap-2 text-lg font-semibold text-foreground">
          <Sparkles className="h-4 w-4 text-primary" />
          {t("admin.system.claudeUsage.title")}
        </h2>
        <p className="text-sm text-muted-foreground">
          {t("admin.system.claudeUsage.description")}
        </p>
      </div>

      {isLoading ? (
        <div className="mt-4 flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" />
          {t("admin.assistant.loading")}
        </div>
      ) : isError || !data ? (
        <p className="mt-4 text-sm text-destructive">
          {t("admin.system.claudeUsage.loadError")}
        </p>
      ) : (
        <div className="mt-4 space-y-5">
          <BudgetMeter budget={data.budget} className="max-w-xl" />
          <p className="text-xs text-muted-foreground">
            {t("admin.system.claudeUsage.consoleNote", {
              budget: formatUsd(data.budget.budget_usd),
            })}
          </p>

          {data.by_feature.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              {t("admin.system.claudeUsage.empty")}
            </p>
          ) : (
            <>
              {data.by_day.length > 1 && (
                <figure className="space-y-1.5">
                  <figcaption className="text-xs font-medium text-muted-foreground">
                    {t("admin.system.claudeUsage.byDay")}
                  </figcaption>
                  <ChartContainer
                    config={chartConfig}
                    className="aspect-auto h-32 w-full"
                  >
                    <BarChart data={data.by_day} margin={{ left: 4, right: 4 }}>
                      <XAxis
                        dataKey="date"
                        tickLine={false}
                        axisLine={false}
                        fontSize={10}
                        tickFormatter={(value: string) =>
                          formatDate(value, locale).slice(0, 5)
                        }
                      />
                      <ChartTooltip
                        content={(props) => (
                          <ChartTooltipContent
                            active={props.active}
                            payload={props.payload}
                            label={props.label}
                            coordinate={props.coordinate}
                            accessibilityLayer={props.accessibilityLayer}
                            activeIndex={props.activeIndex}
                            labelFormatter={(value) =>
                              formatDate(String(value), locale)
                            }
                            formatter={(value) => formatUsd(Number(value))}
                          />
                        )}
                      />
                      <Bar
                        dataKey="spent_usd"
                        fill="var(--color-spent_usd)"
                        radius={[3, 3, 0, 0]}
                      />
                    </BarChart>
                  </ChartContainer>
                </figure>
              )}

              <div className="grid gap-5 md:grid-cols-3">
                <UsageList title={t("admin.system.claudeUsage.byFeature")}>
                  {data.by_feature.map((row) => (
                    <UsageRow
                      key={row.feature}
                      label={featureLabel(row.feature)}
                      hint={t("admin.system.claudeUsage.requests", {
                        count: row.requests,
                      })}
                      value={formatUsd(row.spent_usd)}
                    />
                  ))}
                </UsageList>
                <UsageList title={t("admin.system.claudeUsage.byModel")}>
                  {data.by_model.map((row) => (
                    <UsageRow
                      key={row.model}
                      label={row.model}
                      hint={t("admin.system.claudeUsage.tokens", {
                        input: row.input_tokens.toLocaleString(
                          locale === "en" ? "en-US" : "vi-VN",
                        ),
                        output: row.output_tokens.toLocaleString(
                          locale === "en" ? "en-US" : "vi-VN",
                        ),
                      })}
                      value={formatUsd(row.spent_usd)}
                    />
                  ))}
                </UsageList>
                <UsageList title={t("admin.system.claudeUsage.byAdmin")}>
                  {data.top_admins.map((row) => (
                    <UsageRow
                      key={row.actor_id}
                      label={row.name}
                      value={formatUsd(row.spent_usd)}
                    />
                  ))}
                </UsageList>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}

function UsageList({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-2">
      <h3 className="text-xs font-medium text-muted-foreground">{title}</h3>
      <ul className="divide-y rounded-md border">{children}</ul>
    </div>
  );
}

function UsageRow({
  label,
  hint,
  value,
}: {
  label: string;
  hint?: string;
  value: string;
}) {
  return (
    <li className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
      <span className="min-w-0">
        <span className="block truncate text-foreground">{label}</span>
        {hint && (
          <span className="block text-[11px] text-muted-foreground">
            {hint}
          </span>
        )}
      </span>
      <span className="shrink-0 font-medium tabular-nums">{value}</span>
    </li>
  );
}
