"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  XAxis,
  YAxis,
} from "recharts";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { useTranslations } from "@/lib/i18n";
import type { AssistantChart as Chart } from "@/services/admin-assistant.service";
import { formatFigure } from "./assistant-format";

// Up to three series. Neutral slate first; the others are distinguishable on
// both themes and carry no meaning of their own (one meaning per colour).
const SERIES = [
  { light: "#475569", dark: "#94a3b8" },
  { light: "#0891b2", dark: "#22d3ee" },
  { light: "#d97706", dark: "#fbbf24" },
];

/** The chart an answer asked for, with a hidden table for screen readers. */
export function AssistantChart({ chart }: { chart: Chart }) {
  const { t, locale } = useTranslations();
  const config = Object.fromEntries(
    chart.series.map((series, i) => [
      `s${i}`,
      { label: series.name, theme: SERIES[i % SERIES.length] },
    ]),
  ) satisfies ChartConfig;
  const data = chart.x.map((label, row) => ({
    label,
    ...Object.fromEntries(
      chart.series.map((series, i) => [`s${i}`, series.values[row]]),
    ),
  }));
  const unit = chart.series[0]?.unit ?? "count";
  const tick = (value: number) =>
    formatFigure(value, unit, locale, t, { compact: true });

  const body = (
    <>
      <CartesianGrid vertical={false} strokeDasharray="3 3" />
      <XAxis
        dataKey="label"
        tickLine={false}
        axisLine={false}
        tickMargin={6}
        fontSize={10}
        interval="preserveStartEnd"
      />
      <YAxis
        tickLine={false}
        axisLine={false}
        width={56}
        fontSize={10}
        tickFormatter={tick}
      />
      <ChartTooltip
        // Recharts' injected props are forwarded one by one: spreading them
        // clashes with the div attributes ChartTooltipContent also takes
        // (see dashboard/analytics/_components/CurrencyChartTooltip.tsx).
        content={(props) => (
          <ChartTooltipContent
            active={props.active}
            payload={props.payload}
            label={props.label}
            coordinate={props.coordinate}
            accessibilityLayer={props.accessibilityLayer}
            activeIndex={props.activeIndex}
            formatter={(value, name) => {
              const index = Number(String(name).slice(1));
              const series = chart.series[index];
              return (
                <span className="flex w-full justify-between gap-3">
                  <span className="text-muted-foreground">{series?.name}</span>
                  <span className="font-mono tabular-nums">
                    {typeof value === "number"
                      ? formatFigure(value, series?.unit ?? unit, locale, t)
                      : "—"}
                  </span>
                </span>
              );
            }}
          />
        )}
      />
    </>
  );

  return (
    <figure className="space-y-1.5 rounded-md border p-3">
      <figcaption className="text-xs font-medium text-foreground">
        {chart.title}
      </figcaption>
      <ChartContainer config={config} className="aspect-[16/9] w-full">
        {chart.kind === "bar" ? (
          <BarChart data={data} margin={{ left: 0, right: 4, top: 4 }}>
            {body}
            {chart.series.map((_, i) => (
              <Bar
                key={i}
                dataKey={`s${i}`}
                fill={`var(--color-s${i})`}
                radius={[3, 3, 0, 0]}
              />
            ))}
          </BarChart>
        ) : (
          <LineChart data={data} margin={{ left: 0, right: 4, top: 4 }}>
            {body}
            {chart.series.map((_, i) => (
              <Line
                key={i}
                dataKey={`s${i}`}
                stroke={`var(--color-s${i})`}
                strokeWidth={2}
                dot={false}
                connectNulls
              />
            ))}
          </LineChart>
        )}
      </ChartContainer>
      {chart.series.length > 1 && (
        <div className="flex flex-wrap gap-3 text-[11px] text-muted-foreground">
          {chart.series.map((series, i) => (
            <span key={i} className="flex items-center gap-1.5">
              <span
                className="h-2 w-2 rounded-full"
                style={{ background: `var(--color-s${i})` }}
                aria-hidden
              />
              {series.name}
            </span>
          ))}
        </div>
      )}
      <table className="sr-only">
        <caption>{chart.title}</caption>
        <thead>
          <tr>
            <th />
            {chart.series.map((series, i) => (
              <th key={i}>{series.name}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {chart.x.map((label, row) => (
            <tr key={row}>
              <th>{label}</th>
              {chart.series.map((series, i) => (
                <td key={i}>
                  {series.values[row] == null
                    ? "—"
                    : formatFigure(
                        series.values[row] as number,
                        series.unit,
                        locale,
                        t,
                      )}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}
