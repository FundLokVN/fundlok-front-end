"use client";

import { readHeroRate, clearHeroRate } from "@/lib/hero-rate";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  computeQuizRate,
  OPERATING_BANDS,
  QUIZ_INDUSTRIES,
  SME_QUIZ_PARAMS,
  type OperatingBand,
  type QuizAnswers,
  type QuizResult,
} from "@/lib/rate-quiz";
import type { QuizTracking } from "@/services/rates.service";

/**
 * All local UI state for the SME quiz. Nothing here is server data: the rate
 * is derived in the browser by lib/rate-quiz.ts, so this is useState, not
 * React Query (see the fundlok-frontend skill).
 *
 * The component that uses this is rendered client-only (dynamic, ssr:false),
 * which is what lets the initial state come straight from sessionStorage
 * without a hydration mismatch.
 */

export const RESULT_STEP = 2;

const STORAGE_KEY = "fundlok_rate_quiz_v1";
const TRACKING_KEYS = [
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_content",
  "utm_term",
  "fbclid",
] as const;

export interface QuizState {
  step: number;
  amountVnd: number;
  tenorMonths: number;
  operatingBand: OperatingBand | null;
  industry: string | null;
  /** Digits as typed, so the field shows exactly what the visitor entered. */
  revenueDigits: string;
  /** Set once the lead is sent; the quiz is then finished. */
  sentInquiryId: string | null;
  /** First-touch ad parameters from the landing URL. */
  tracking: QuizTracking | null;
}

const EMPTY: QuizState = {
  step: 0,
  amountVnd: 50_000_000,
  tenorMonths: 3,
  operatingBand: null,
  industry: null,
  revenueDigits: "",
  sentInquiryId: null,
  tracking: null,
};

function readTrackingFromUrl(): QuizTracking | null {
  try {
    const params = new URLSearchParams(window.location.search);
    const tracking: QuizTracking = {};
    let found = false;
    for (const key of TRACKING_KEYS) {
      const value = params.get(key);
      if (value) {
        tracking[key] = value;
        found = true;
      }
    }
    return found ? tracking : null;
  } catch {
    return null;
  }
}

function loadSavedState(): QuizState {
  const fromUrl = readTrackingFromUrl();
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    if (raw) {
      const { layout, ...saved } = JSON.parse(raw) as Partial<QuizState> & {
        layout?: number;
      };
      // Older tabs saved one index per question, with the result at 5.
      const previous = saved.step ?? 0;
      const step =
        layout === 2
          ? previous
          : previous >= 5
            ? RESULT_STEP
            : previous >= 2
              ? 1
              : 0;
      const amountVnd = SME_QUIZ_PARAMS.amountsVnd.find(
        (v) => v === saved.amountVnd,
      );
      const tenorMonths = SME_QUIZ_PARAMS.tenorsMonths.find(
        (v) => v === saved.tenorMonths,
      );
      const operatingBand =
        OPERATING_BANDS.find((v) => v === saved.operatingBand) ?? null;
      const industry =
        QUIZ_INDUSTRIES.find((v) => v === saved.industry) ?? null;
      const revenueDigits =
        typeof saved.revenueDigits === "string" &&
        /^\d{1,15}$/.test(saved.revenueDigits)
          ? saved.revenueDigits
          : "";
      const complete =
        amountVnd &&
        tenorMonths &&
        operatingBand &&
        industry &&
        Number(revenueDigits) > 0;
      const resume =
        step === RESULT_STEP && complete
          ? RESULT_STEP
          : step > 0 && amountVnd && tenorMonths
            ? 1
            : 0;
      // First touch wins: keep the parameters of the ad that brought them.
      return {
        step: resume,
        amountVnd: amountVnd ?? EMPTY.amountVnd,
        tenorMonths: tenorMonths ?? EMPTY.tenorMonths,
        operatingBand,
        industry,
        revenueDigits,
        sentInquiryId:
          resume === RESULT_STEP && typeof saved.sentInquiryId === "string"
            ? saved.sentInquiryId
            : null,
        tracking: saved.tracking ?? fromUrl,
      };
    }
  } catch {
    // Private mode, blocked storage or a corrupt value: start fresh.
  }
  return { ...EMPTY, tracking: fromUrl };
}

function loadInitialState(): QuizState {
  const saved = loadSavedState();
  const draft = readHeroRate();
  if (draft?.audience !== "sme") return saved;
  const base = saved.sentInquiryId ? EMPTY : saved;
  return {
    ...base,
    tracking: saved.tracking,
    step: base.industry && base.operatingBand ? RESULT_STEP : 1,
    amountVnd: draft.amountVnd,
    tenorMonths: draft.months,
    revenueDigits: String(draft.revenue),
  };
}

export function useSmeQuiz() {
  useEffect(() => clearHeroRate("sme"), []);
  const [state, setState] = useState<QuizState>(loadInitialState);
  // Keep contact details across edits in this tab, never in sessionStorage.
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");

  // Persist on every change so a reload (common in in-app browsers when the
  // visitor switches apps) resumes at the same question. Writing to storage is
  // a side effect, not a state update, so an effect is the right place.
  useEffect(() => {
    try {
      window.sessionStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ ...state, layout: 2 }),
      );
    } catch {
      // Storage unavailable: the quiz still works, it just won't resume.
    }
  }, [state]);

  const revenueVnd = useMemo(() => {
    const value = Number(state.revenueDigits);
    return state.revenueDigits &&
      state.revenueDigits.length <= 15 &&
      Number.isSafeInteger(value) &&
      value > 0
      ? value
      : null;
  }, [state.revenueDigits]);

  const answers: QuizAnswers | null = useMemo(() => {
    if (
      state.operatingBand === null ||
      state.industry === null ||
      revenueVnd === null
    ) {
      return null;
    }
    return {
      amountVnd: state.amountVnd,
      tenorMonths: state.tenorMonths,
      operatingBand: state.operatingBand,
      industry: state.industry,
      monthlyRevenueVnd: revenueVnd,
    };
  }, [state, revenueVnd]);

  const result: QuizResult | null = useMemo(
    () => (answers ? computeQuizRate(answers) : null),
    [answers],
  );

  const update = (patch: Partial<QuizState>) =>
    setState((prev) => ({ ...prev, ...patch }));
  const goTo = (step: 0 | 1) => update({ step });
  const showRate = () => {
    if (answers) update({ step: RESULT_STEP });
  };

  /** Declined-screen suggestions: change one answer and stay on the result. */
  const applySuggestion = (patch: {
    amountVnd?: number;
    tenorMonths?: number;
  }) => setState((prev) => ({ ...prev, ...patch, step: RESULT_STEP }));

  const markSent = (inquiryId: string) => {
    setFullName("");
    setPhone("");
    update({ sentInquiryId: inquiryId });
  };

  const restart = useCallback(() => {
    setFullName("");
    setPhone("");
    setState((prev) => ({ ...EMPTY, tracking: prev.tracking }));
  }, []);

  return {
    state,
    fullName,
    setFullName,
    phone,
    setPhone,
    answers,
    result,
    revenueVnd,
    update,
    goTo,
    showRate,
    applySuggestion,
    markSent,
    restart,
  };
}

export type SmeQuizState = ReturnType<typeof useSmeQuiz>;

/** "1 tháng" / "3 tháng", "1 month" / "3 months". */
export function termLabel(months: number, t: (key: string) => string): string {
  return months === 1
    ? t("ratePage.quiz.monthsOne")
    : t("ratePage.quiz.monthsMany").replace("{n}", String(months));
}

/** "50 tr" / "1 tỷ" in Vietnamese, "50M" / "1B" in English. */
export function quizAmountLabel(amountVnd: number, locale: string): string {
  const vi = locale === "vi";
  if (amountVnd >= 1_000_000_000 && amountVnd % 100_000_000 === 0) {
    const b = amountVnd / 1_000_000_000;
    const text = vi ? String(b).replace(".", ",") : String(b);
    return vi ? `${text} tỷ` : `${text}B`;
  }
  const m = Math.round(amountVnd / 1_000_000);
  return vi ? `${m} tr` : `${m}M`;
}
