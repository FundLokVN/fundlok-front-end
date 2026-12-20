"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Clock3, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { INDUSTRY_OPTIONS } from "@/lib/constants/industries";
import { OPERATING_BANDS, SME_QUIZ_PARAMS as params } from "@/lib/rate-quiz";
import { AmountInput, groupDigits } from "../../amount-input";
import styles from "../../rate.module.css";
import { QuizResult } from "./QuizResult";
import { SmeQuizProvider, useSmeQuizContext } from "./SmeQuizContext";
import { RESULT_STEP, quizAmountLabel, termLabel } from "./use-sme-quiz";
import { RequestSummary } from "./RequestSummary";

export function SmeQuiz({ getSessionId }: { getSessionId: () => string }) {
  return (
    <SmeQuizProvider getSessionId={getSessionId}>
      <QuizCard />
    </SmeQuizProvider>
  );
}

function QuizCard() {
  const {
    state: { step },
    result,
    t,
  } = useSmeQuizContext();
  const card = useRef<HTMLDivElement>(null);
  const previous = useRef(step);
  useEffect(() => {
    if (previous.current === step) return;
    previous.current = step;
    const node = card.current;
    if (!node) return;
    node.focus({ preventScroll: true });
    if (
      window.matchMedia("(max-width:880px)").matches ||
      node.getBoundingClientRect().top < 80
    )
      node.scrollIntoView({ block: "start" });
  }, [step]);
  const progress = t("ratePage.quiz.progress", {
    n: step + 1,
    total: RESULT_STEP,
  });
  return (
    <div
      className={styles.card}
      ref={card}
      tabIndex={-1}
      role="group"
      aria-label={
        step === RESULT_STEP
          ? t(
              result?.outcome === "DECLINED"
                ? "ratePage.quiz.adjust"
                : "ratePage.quiz.resultHeading",
            )
          : progress
      }
    >
      {step !== RESULT_STEP && (
        <>
          <div className="flex items-center justify-between gap-2 text-xs sm:text-[13px]">
            <span className="font-semibold text-(--green)">
              <span>{progress}</span> ·{" "}
              {t(step === 0 ? "ratePage.quiz.needs" : "ratePage.quiz.details")}
            </span>
            <span className="flex shrink-0 items-center gap-1 text-(--quiet)">
              <Clock3 size={16} aria-hidden />
              {t("ratePage.quiz.seconds", { n: step === 0 ? 30 : 20 })}
            </span>
          </div>
          <div aria-hidden="true" className="mt-3 mb-6 flex gap-2 sm:mb-8">
            {[0, 1].map((n) => (
              <span
                key={n}
                className={`h-1.5 flex-1 rounded-full ${n <= step ? "bg-(--green)" : "bg-(--track)"}`}
              />
            ))}
          </div>
        </>
      )}
      {step === 0 ? (
        <FundingNeeds />
      ) : step === 1 ? (
        <BusinessDetails />
      ) : (
        <QuizResult />
      )}
    </div>
  );
}

function FundingNeeds() {
  const { state, t, locale, update, goTo } = useSmeQuizContext();
  return (
    <>
      <h2 id="rate-amount">{t("ratePage.quiz.q1")}</h2>
      <p
        aria-live="polite"
        className="mt-3 mb-5 text-[clamp(1.9rem,9vw,3.25rem)] leading-tight font-semibold tracking-[-0.055em] text-(--green) tabular-nums"
      >
        {groupDigits(String(state.amountVnd), locale)}{" "}
        <span className="text-sm font-medium tracking-normal text-(--quiet) sm:text-lg">
          VND
        </span>
      </p>
      <div
        role="group"
        aria-labelledby="rate-amount"
        className="grid grid-cols-5 gap-1 sm:gap-2"
      >
        {params.amountsVnd.map((amountVnd) => (
          <button
            type="button"
            className={styles.choice}
            key={amountVnd}
            onClick={() => update({ amountVnd })}
            aria-pressed={state.amountVnd === amountVnd}
          >
            {quizAmountLabel(amountVnd, locale)}
          </button>
        ))}
      </div>
      <div className="mt-6 mb-3 flex items-center justify-between font-semibold sm:mt-8">
        <h3 id="rate-term">{t("ratePage.quiz.q2")}</h3>
        <span className="text-(--green)">
          {termLabel(state.tenorMonths, t)}
        </span>
      </div>
      <div
        role="group"
        aria-labelledby="rate-term"
        className="mb-6 grid grid-cols-6 gap-1 sm:mb-8 sm:gap-2"
      >
        {params.tenorsMonths.map((tenorMonths) => (
          <button
            type="button"
            className={styles.choice}
            key={tenorMonths}
            onClick={() => update({ tenorMonths })}
            aria-pressed={state.tenorMonths === tenorMonths}
            aria-label={termLabel(tenorMonths, t)}
          >
            <span className="text-base">{tenorMonths}</span>
          </button>
        ))}
      </div>
      <button type="button" className={styles.primary} onClick={() => goTo(1)}>
        {t("ratePage.quiz.continue")} <ArrowRight size={19} aria-hidden />
      </button>
      <p className="mt-4 flex items-center justify-center gap-2 text-center text-xs text-(--quiet) sm:text-[13px]">
        <ShieldCheck
          size={16}
          className="shrink-0 text-(--green)"
          aria-hidden
        />
        {t("ratePage.quiz.noApplication")}
      </p>
    </>
  );
}

function BusinessDetails() {
  const { state, t, locale, update, revenueVnd, goTo, showRate } =
    useSmeQuizContext();
  const [attempted, setAttempted] = useState(false);
  const bandRef = useRef<HTMLButtonElement>(null);
  return (
    <form
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault();
        setAttempted(true);
        if (!state.operatingBand) bandRef.current?.focus();
        else if (!revenueVnd) document.getElementById("rate-revenue")?.focus();
        else showRate();
      }}
    >
      <RequestSummary />
      <div>
        <label
          className="mb-2 block text-sm font-semibold"
          htmlFor="rate-industry"
        >
          {t("ratePage.quiz.q4")}
        </label>
        <select
          id="rate-industry"
          className="h-12 w-full rounded-xl border border-(--line) bg-card px-3"
          value={state.industry ?? ""}
          required
          onChange={(e) => update({ industry: e.target.value || null })}
        >
          <option value="">{t("ratePage.quiz.selectIndustry")}</option>
          {INDUSTRY_OPTIONS.map(({ value, labelKey }) => (
            <option key={value} value={value}>
              {t(`projectApplication.industries.${labelKey}`)}
            </option>
          ))}
          <option value="Other">{t("ratePage.quiz.industryOther")}</option>
        </select>
      </div>
      <fieldset>
        <legend className="mb-2 text-sm font-semibold">
          {t("ratePage.quiz.q3")}
        </legend>
        <div className="grid grid-cols-3 gap-1 sm:gap-2">
          {OPERATING_BANDS.map((operatingBand, i) => (
            <button
              ref={i === 0 ? bandRef : undefined}
              type="button"
              key={operatingBand}
              aria-pressed={state.operatingBand === operatingBand}
              onClick={() => update({ operatingBand })}
              className={styles.choice}
            >
              {t(`ratePage.quiz.band${operatingBand}`)}
            </button>
          ))}
        </div>
        {attempted && !state.operatingBand && (
          <p className="mt-1 text-sm text-destructive" role="alert">
            {t("ratePage.quiz.bandRequired")}
          </p>
        )}
      </fieldset>
      <div>
        <label
          className="mb-2 block text-sm font-semibold"
          htmlFor="rate-revenue"
        >
          {t("ratePage.quiz.q5")} (VND)
        </label>
        <AmountInput
          id="rate-revenue"
          value={state.revenueDigits}
          locale={locale}
          invalid={attempted && !revenueVnd}
          placeholder={t("ratePage.quiz.q5Placeholder")}
          onChange={(revenueDigits) => update({ revenueDigits })}
        />
        <div
          className="mt-2 grid grid-cols-5 gap-1 sm:gap-2"
          role="group"
          aria-label={t("ratePage.quiz.revenuePresets")}
        >
          {params.revenuePresetsVnd.map((value) => (
            <button
              type="button"
              key={value}
              className={styles.choice}
              aria-pressed={value === revenueVnd}
              onClick={() => update({ revenueDigits: String(value) })}
            >
              {quizAmountLabel(value, locale)}
            </button>
          ))}
        </div>
        <p className="mt-2 text-xs leading-relaxed text-(--quiet)">
          {t("ratePage.quiz.q5Hint")}
        </p>
        {attempted && !revenueVnd && (
          <p className="text-sm text-destructive" role="alert">
            {t(
              state.revenueDigits.length > 15
                ? "ratePage.quiz.tooLong"
                : "ratePage.quiz.revenueRequired",
            )}
          </p>
        )}
      </div>
      <div className="flex items-center gap-3">
        <Button
          type="button"
          variant="outline"
          className="h-12"
          onClick={() => goTo(0)}
        >
          <ArrowLeft />
          {t("ratePage.quiz.back")}
        </Button>
        <button type="submit" className={styles.primary}>
          {t("ratePage.quiz.seeRate")}
          <ArrowRight size={19} aria-hidden />
        </button>
      </div>
    </form>
  );
}
