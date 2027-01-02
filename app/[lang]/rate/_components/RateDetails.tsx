import type { ReactNode } from "react";

import { formatCurrency } from "@/lib/format-currency";
import { createServerTranslator } from "@/lib/i18n/server";
import { ACTIVATION_FEE_PCT, LOAN_EXAMPLE, loanCost } from "@/lib/loan-example";
import type { SeoLocale } from "@/lib/seo";

/**
 * What a loan costs, under the quiz on the business tab of /rate. Rendered on
 * the server, so the text is in the page's HTML for search engines.
 *
 * Every figure and rule here comes from the Terms of Service (Art. 3) and the
 * loan contract (Art. 7, 9, 10, 11 and 12); change them together.
 */
export function RateDetails({ locale }: { locale: SeoLocale }) {
  const t = createServerTranslator(locale);
  const d = (key: string, values?: Record<string, string | number>) =>
    t(`ratePage.details.${key}`, values);
  const vnd = (amount: number) => formatCurrency(amount, locale);
  const { principal, annualRatePct, months, monthlyRevenue } = LOAN_EXAMPLE;
  const loan = loanCost(principal, annualRatePct, months);
  const values = {
    amount: vnd(principal),
    revenue: vnd(monthlyRevenue),
    rate: annualRatePct,
    months,
    days: loan.days,
    daily: vnd(loan.daily),
    lastDay: vnd(loan.lastDay),
    fee: ACTIVATION_FEE_PCT,
    deadline: loan.deadlineDays,
  };
  const list = (group: string, keys: readonly string[]) => (
    <ul className="list-disc space-y-2 pl-5">
      {keys.map((key) => (
        <li key={key}>{d(`${group}.${key}`, values)}</li>
      ))}
    </ul>
  );

  return (
    <div className="mx-auto w-[min(89%,72rem)] divide-y border-b">
      <Section id="rate-example" title={d("example.title", values)}>
        <p>{d("example.intro", values)}</p>
        <dl className="divide-y border-y text-foreground">
          {(
            [
              ["principal", vnd(principal)],
              ["interest", vnd(loan.interest)],
              ["total", vnd(loan.total)],
              ["fee", vnd(loan.fee)],
              ["cost", vnd(loan.cost)],
            ] as const
          ).map(([key, value]) => (
            <div
              key={key}
              className="flex flex-wrap justify-between gap-x-6 gap-y-1 py-3 last:font-semibold"
            >
              <dt>{d(`example.${key}`, values)}</dt>
              <dd className="tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
        <p>{d("example.flat")}</p>
        <p>{d("example.note")}</p>
      </Section>

      <Section id="rate-schedule" title={d("schedule.title")}>
        <p>{d("schedule.intro", values)}</p>
        <table className="w-full text-foreground">
          <thead>
            <tr className="border-b text-left text-muted-foreground">
              <th scope="col" className="py-3 pr-3 font-medium">
                {d("schedule.when")}
              </th>
              <th scope="col" className="py-3 pr-3 text-right font-medium">
                {d("schedule.paid")}
              </th>
              <th scope="col" className="py-3 text-right font-medium">
                {d("schedule.left")}
              </th>
            </tr>
          </thead>
          <tbody>
            {loan.schedule.map(({ day, paid, left }) => (
              <tr key={day} className="border-b tabular-nums">
                <th scope="row" className="py-3 pr-3 text-left font-normal">
                  {d("schedule.day", { day })}
                </th>
                <td className="py-3 pr-3 text-right">{vnd(paid)}</td>
                <td className="py-3 text-right">{vnd(left)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p>{d("schedule.early")}</p>
      </Section>

      <Section id="rate-factors" title={d("factors.title")}>
        <p>{d("factors.intro")}</p>
        {list("factors", ["revenue", "burden", "profit", "debt", "industry"])}
      </Section>

      <Section id="rate-fees" title={d("fees.title")}>
        {list("fees", ["interest", "activation", "extension", "late", "early"])}
        <p>{d("fees.separate")}</p>
      </Section>

      <Section id="rate-conditions" title={d("conditions.title")}>
        {list("conditions", [
          "business",
          "amount",
          "documents",
          "guarantor",
          "excluded",
        ])}
        <p>{d("conditions.decision")}</p>
      </Section>

      <Section id="rate-late" title={d("late.title")}>
        {list("late", ["interest", "default", "deadline"])}
        <p>{d("late.relief")}</p>
      </Section>
    </div>
  );
}

function Section({
  id,
  title,
  children,
}: {
  id: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <section
      aria-labelledby={id}
      className="grid gap-5 py-10 lg:grid-cols-[.8fr_1.2fr] lg:gap-20 lg:py-14"
    >
      <h2
        id={id}
        className="text-2xl font-semibold tracking-tight text-balance text-emerald-950 lg:text-3xl dark:text-emerald-50"
      >
        {title}
      </h2>
      <div className="min-w-0 space-y-4 text-sm leading-relaxed text-muted-foreground md:text-base">
        {children}
      </div>
    </section>
  );
}
