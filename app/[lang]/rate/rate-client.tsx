"use client";

import { useState, useSyncExternalStore } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { ArrowUpRight, ChartNoAxesCombined, Store } from "lucide-react";
import { RATE_FAQ_NUMBERS } from "./rate-faq";
import styles from "./rate.module.css";
import SiteHeader from "@/components/site-header";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { useTranslations } from "@/lib/i18n";
import { cn } from "@/lib/utils";

/**
 * The public rate page.
 *
 * SME TAB
 * A two-step quiz that shows an ILLUSTRATIVE rate, computed in the
 * browser from a short published formula (lib/rate-quiz.ts). It is not the
 * underwriting engine and is never carried into an application. Name and
 * phone are asked on the same screen as the result and saved to the admin
 * "Rate inquiries" list. Spec: backend repo docs/specs/rates/sme-rate-quiz.md.
 *
 * INVESTOR TAB
 * The target-yield estimate computed on the server
 * (investor-panel.tsx).
 *
 * WHAT IT MAY SAY
 * An illustration with a not-an-offer line. Anything here that reads as a
 * quote is a compliance defect, not a copy preference.
 */

function ResultSkeleton() {
  const bar = "bg-muted";
  return (
    <div aria-hidden className="space-y-5">
      <div className="flex items-start justify-between gap-3">
        <Skeleton className={cn("h-6 w-40", bar)} />
        <Skeleton className={cn("h-5 w-24", bar)} />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {[0, 1].map((i) => (
          <div key={i} className="space-y-2">
            <Skeleton className={cn("h-3 w-24", bar)} />
            <Skeleton className={cn("h-8 w-32", bar)} />
          </div>
        ))}
      </div>

      <div className="space-y-2">
        <Skeleton className={cn("h-3 w-full", bar)} />
        <Skeleton className={cn("h-3 w-4/5", bar)} />
      </div>

      <div className="space-y-2 border-t border-border/60 pt-3">
        <Skeleton className={cn("h-3 w-36", bar)} />
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className={cn("h-3 w-full", bar)} />
        ))}
      </div>
    </div>
  );
}

const InvestorPanel = dynamic(
  () => import("./investor-panel").then((mod) => mod.InvestorPanel),
  {
    ssr: false,
    loading: () => <ResultSkeleton />,
  },
);

// Client-only, like the investor panel: the quiz restores its answers from
// sessionStorage on first render, which must not run on the server.
const SmeQuiz = dynamic(
  () => import("./_components/sme-quiz/SmeQuiz").then((mod) => mod.SmeQuiz),
  {
    ssr: false,
    loading: () => (
      <div className="mx-auto w-full max-w-xl rounded-2xl border border-border bg-card p-8">
        <ResultSkeleton />
      </div>
    ),
  },
);

function getClientSessionId(): string {
  if (typeof window === "undefined") return "";
  try {
    let id = window.sessionStorage.getItem("fundlok_rate_session");
    if (!id) {
      id =
        "sess_" +
        Math.random().toString(36).substring(2, 10) +
        "_" +
        Date.now().toString(36);
      window.sessionStorage.setItem("fundlok_rate_session", id);
    }
    return id;
  } catch {
    return "";
  }
}

type Audience = "sme" | "investor";

// /rate?for=investor opens the investor tab. The page is prerendered, so the
// query is unknown on the server: hydrate as "sme", then read it from the URL.
// Not useSearchParams(): in a static page that bails the whole calculator out
// of the prerendered HTML.
const noSubscribe = () => () => {};
const linkedToInvestor = () =>
  new URLSearchParams(window.location.search).get("for") === "investor";

export default function RateClient({
  details,
  articles,
  footer,
}: {
  /** Loan costs and conditions: the business tab only. */
  details: React.ReactNode;
  articles: React.ReactNode;
  footer: React.ReactNode;
}) {
  const linkedInvestor = useSyncExternalStore(
    noSubscribe,
    linkedToInvestor,
    () => false,
  );
  // The tab the visitor picked; until they pick one, the link decides.
  const [chosen, setAudience] = useState<Audience | null>(null);
  const audience: Audience = chosen ?? (linkedInvestor ? "investor" : "sme");
  // Mounted on first visit, then kept (hidden) so switching back and forth
  // keeps what the visitor typed, the lead, and the live estimate.
  const [investorVisited, setInvestorMounted] = useState(false);
  const investorMounted = investorVisited || audience === "investor";
  const switchAudience = (next: Audience) => {
    setAudience(next);
    // Also when leaving it: a tab opened by the link was never "chosen", and
    // must stay mounted like one that was.
    if (next === "investor" || audience === "investor") {
      setInvestorMounted(true);
    }
    // Shareable and back-button friendly without a navigation: the tab is
    // presentation state, so replaceState rather than a router push.
    const url = new URL(window.location.href);
    if (next === "investor") url.searchParams.set("for", "investor");
    else url.searchParams.delete("for");
    window.history.replaceState(null, "", url);
  };

  const { t, localize } = useTranslations();
  const intro = audience === "investor" ? "ratePage.investor" : "ratePage";

  return (
    <div className="min-h-dvh bg-card text-foreground">
      <SiteHeader />
      <main>
        <div className={styles.hero}>
          <div className={styles.stage}>
            <div className={styles.intro}>
              <div
                role="tablist"
                aria-label={t("ratePage.audience.label")}
                className={styles.tabs}
              >
                {(["sme", "investor"] as const).map((option) => {
                  const Icon = option === "sme" ? Store : ChartNoAxesCombined;
                  return (
                    <button
                      key={option}
                      type="button"
                      role="tab"
                      id={`rate-tab-${option}`}
                      aria-selected={audience === option}
                      aria-controls={`rate-panel-${option}`}
                      tabIndex={option === audience ? 0 : -1}
                      onClick={() => switchAudience(option)}
                      onKeyDown={(e) => {
                        if (
                          !["ArrowRight", "ArrowLeft", "Home", "End"].includes(
                            e.key,
                          )
                        )
                          return;
                        e.preventDefault();
                        const next =
                          e.key === "Home"
                            ? "sme"
                            : e.key === "End"
                              ? "investor"
                              : option === "sme"
                                ? "investor"
                                : "sme";
                        switchAudience(next);
                        document.getElementById(`rate-tab-${next}`)?.focus();
                      }}
                    >
                      <Icon size={19} aria-hidden="true" />
                      {t(`ratePage.audience.${option}`)}
                    </button>
                  );
                })}
              </div>
              <h1>
                {t(`${intro}.title`)} <span>{t(`${intro}.titleAccent`)}</span>
              </h1>
              <p>{t(`${intro}.subtitle`)}</p>
              <div className={styles.scene} aria-hidden="true" />
            </div>
            <div
              id="rate-panel-sme"
              role="tabpanel"
              aria-labelledby="rate-tab-sme"
              hidden={audience !== "sme"}
              className="min-w-0"
            >
              <SmeQuiz getSessionId={getClientSessionId} />
            </div>
            <div
              id="rate-panel-investor"
              role="tabpanel"
              aria-labelledby="rate-tab-investor"
              hidden={audience !== "investor"}
              className="min-w-0"
            >
              {investorMounted && (
                <InvestorPanel getSessionId={getClientSessionId} />
              )}
            </div>
          </div>
        </div>
        <div hidden={audience !== "sme"}>{details}</div>
        <section
          aria-labelledby="rate-faq-heading"
          className="mx-auto grid w-[min(89%,72rem)] gap-6 py-10 lg:grid-cols-[.8fr_1.2fr] lg:gap-20 lg:py-16"
        >
          <div>
            <h2
              id="rate-faq-heading"
              className="mb-3 text-3xl font-semibold tracking-tight text-emerald-950 lg:text-4xl dark:text-emerald-50"
            >
              {t("ratePage.faqHeading")}
            </h2>
            <Link
              href={localize("/faq")}
              className="inline-flex items-center gap-2 text-sm font-semibold text-emerald-700 underline underline-offset-4 dark:text-emerald-300"
            >
              {t("ratePage.allQuestions")}
              <ArrowUpRight size={16} />
            </Link>
          </div>
          <Accordion type="single" collapsible className="border-t">
            {RATE_FAQ_NUMBERS.map((n) => (
              <AccordionItem key={n} value={`rate-faq-${n}`}>
                <AccordionTrigger className="min-h-16 text-left text-base font-semibold text-emerald-950 lg:min-h-18 dark:text-emerald-50">
                  {t(`seo.rateFaqQ${n}`)}
                </AccordionTrigger>
                <AccordionContent className="text-sm leading-relaxed text-muted-foreground md:text-base">
                  {t(`seo.rateFaqA${n}`)}
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </section>
        {articles}
      </main>
      {footer}
    </div>
  );
}
