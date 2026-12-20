"use client";

import React, { useState } from "react";
import { m } from "framer-motion";
import { heroAmounts, saveHeroRate, type HeroRate } from "@/lib/hero-rate";
import Link from "next/link";
import { ArrowRight, TrendingUp, Lock } from "lucide-react";
import { useTranslations } from "@/lib/i18n";
import { formatCompactCurrency } from "@/lib/format-currency";
import { indicativeFigures } from "@/lib/indicative-figures";

type MockupProps = {
  onMouseMove: (e: React.MouseEvent<HTMLDivElement>) => void;
  onMouseLeave: () => void;
  rotateX: number;
  rotateY: number;
  shineX: number;
  shineY: number;
  activePartner: {
    id: string;
    name: string;
    category: string;
  };
};

function ResultActions({
  draft,
  onAdjust,
}: {
  draft: HeroRate;
  onAdjust: () => void;
}) {
  const { t, localize } = useTranslations();
  const investor = draft.audience === "investor";
  return (
    <div className="flex shrink-0 flex-col items-center gap-1 text-center font-sans">
      <p role="status" className="text-xs leading-4 text-zinc-300">
        {t(investor ? "mockup.investorCallback" : "mockup.smeCallback")}
      </p>
      <Link
        href={localize("/rate?for=" + draft.audience + "&from=hero")}
        onNavigate={() => saveHeroRate(draft)}
        className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-emerald-400 px-2 py-2.5 text-xs font-bold text-zinc-950 transition-colors hover:bg-emerald-300 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-white"
      >
        {t(investor ? "mockup.estimateYield" : "mockup.estimateRate")}
        <ArrowRight className="size-4" aria-hidden />
      </Link>
      <button
        type="button"
        onClick={onAdjust}
        className="w-full cursor-pointer rounded-lg py-1 text-xs font-semibold text-zinc-300 hover:bg-zinc-800 hover:text-white focus-visible:outline-2 focus-visible:outline-white"
      >
        {t("mockup.adjustShort")}
      </button>
    </div>
  );
}

export default function Mockup(props: MockupProps) {
  const { t, locale } = useTranslations();
  const [view, setView] = useState<"investor" | "sme">("sme");

  // SME Calculator states. VND, matching lib/constants/loan-constraints.ts —
  // there is no USD anywhere in the product (see lib/format-currency.ts).
  const [smeRevenue, setSmeRevenue] = useState<number>(500_000_000);
  const [smeIndex, setSmeIndex] = useState(2);
  const smeLoanSize = heroAmounts[smeIndex];
  const [smeDuration, setSmeDuration] = useState<number>(6);

  // Investor Calculator states
  const [invIndex, setInvIndex] = useState(2);
  const invSize = heroAmounts[invIndex];
  const [invRisk, setInvRisk] = useState<number>(5.0);
  const [invDuration, setInvDuration] = useState<number>(6);

  // Show results calculation states
  const [smeShowResults, setSmeShowResults] = useState(false);
  const [invShowResults, setInvShowResults] = useState(false);

  const smeDraft: HeroRate = {
    audience: "sme",
    amountVnd: smeLoanSize,
    months: smeDuration,
    revenue: smeRevenue,
  };
  const investorDraft: HeroRate = {
    audience: "investor",
    amountVnd: invSize,
    months: invDuration,
    risk: invRisk,
  };
  const partner = props.activePartner;

  // Illustrative figures only — see lib/indicative-figures.ts for why this is
  // deliberately NOT our pricing model, and for the test that pins the
  // statutory ceiling so it cannot regress.
  const { coverage, businessScore, indicativeRate, isSmeIneligible } = (() => {
    const figures = indicativeFigures({
      monthlyRevenue: smeRevenue,
      amount: smeLoanSize,
      termMonths: smeDuration,
    });
    return { ...figures, isSmeIneligible: figures.isIneligible };
  })();

  const indicativeRateText = indicativeRate.toFixed(1) + "%";

  // Investor calculations. A RANGE, never a single figure — a bare percent on
  // a marketing page reads as the return the investor will receive (§3).
  let targetCentre = 13.5;
  if (invRisk < 2) targetCentre = 11;
  else if (invRisk < 4) targetCentre = 12;
  else if (invRisk < 6) targetCentre = 13.5;
  else if (invRisk < 8) targetCentre = 15;
  else targetCentre = 16;

  const targetMinPct = targetCentre - 1.5;
  const targetMaxPct = targetCentre + 1.5;
  const targetRangeText = `${targetMinPct.toFixed(1)}-${targetMaxPct.toFixed(1)}%`;

  const scenarioLow = ((invSize * (targetMinPct / 100)) / 12) * invDuration;
  const scenarioHigh = ((invSize * (targetMaxPct / 100)) / 12) * invDuration;
  const scenarioText = `${formatCompactCurrency(scenarioLow, locale)} - ${formatCompactCurrency(scenarioHigh, locale)}`;

  const coverageText = coverage.toFixed(2) + "x";

  const matrixSme = (showResults: boolean, phone = false) => (
    <>
      <table className="w-full text-left text-[10px] md:text-[11px] matrix-table">
        <tbody>
          <tr className="border-b border-zinc-900/40">
            <td className="py-1.5 font-semibold text-zinc-400">
              {t("mockup.monthlyRevenue")}
            </td>
            <td className="py-1.5 text-right font-bold tabular-nums text-white">
              {formatCompactCurrency(smeRevenue, locale)}
            </td>
          </tr>
          <tr className="border-b border-zinc-900/40">
            <td className="py-1.5 font-semibold text-zinc-400">
              {t("mockup.desiredLoanSize")}
            </td>
            <td className="py-1.5 text-right font-bold tabular-nums text-white">
              {formatCompactCurrency(smeLoanSize, locale)}
            </td>
          </tr>
          <tr className="border-b border-zinc-900/40">
            <td className="py-1.5 font-semibold text-zinc-400">
              {t("mockup.loanDuration")}
            </td>
            <td className="py-1.5 text-right font-bold tabular-nums text-zinc-300">
              {t("mockup.durationMonths", { months: smeDuration })}
            </td>
          </tr>
          {/* On the phone these values already appear in the result header and gauge. */}
          {!(phone && showResults) && (
            <>
              <tr className="border-b border-zinc-900/40">
                <td className="py-1.5 font-semibold text-zinc-400">
                  {t("mockup.indicativeRate")}
                </td>
                <td className="py-1.5 text-right font-bold tabular-nums">
                  {showResults ? (
                    <span className="text-emerald-400">
                      {indicativeRateText}
                    </span>
                  ) : (
                    <span className="text-zinc-400 font-sans text-[10px] whitespace-nowrap flex items-center justify-end gap-1">
                      <Lock className="w-2.5 h-2.5 text-zinc-400" />{" "}
                      {t("mockup.pending")}
                    </span>
                  )}
                </td>
              </tr>
              <tr>
                <td className="py-1.5 font-semibold text-zinc-400">
                  {t("mockup.indicativeStatus")}
                </td>
                <td className="py-1.5 text-right font-sans font-extrabold uppercase tracking-wide">
                  {showResults ? (
                    <span
                      className={
                        isSmeIneligible ? "text-red-400" : "text-emerald-400"
                      }
                    >
                      {isSmeIneligible
                        ? t("mockup.notEligible")
                        : t("mockup.indicativeFit")}
                    </span>
                  ) : (
                    <span className="text-zinc-400 text-[10px] font-bold">
                      {t("mockup.locked")}
                    </span>
                  )}
                </td>
              </tr>
            </>
          )}
        </tbody>
      </table>
    </>
  );

  const matrixInvestor = (showResults: boolean) => (
    <>
      <table className="w-full text-left text-[10px] md:text-[11px] matrix-table">
        <tbody>
          <tr className="border-b border-zinc-900/40">
            <td className="py-1.5 font-semibold text-zinc-400">
              {t("mockup.investmentSize")}
            </td>
            <td className="py-1.5 text-right font-bold tabular-nums text-white">
              {formatCompactCurrency(invSize, locale)}
            </td>
          </tr>
          <tr className="border-b border-zinc-900/40">
            <td className="py-1.5 font-semibold text-zinc-400">
              {t("mockup.riskTolerance")}
            </td>
            <td className="py-1.5 text-right font-bold tabular-nums text-white">
              {invRisk.toFixed(1)} / 10
            </td>
          </tr>
          <tr className="border-b border-zinc-900/40">
            <td className="py-1.5 font-semibold text-zinc-400">
              {t("mockup.durationTerms")}
            </td>
            <td className="py-1.5 text-right font-bold tabular-nums text-zinc-300">
              {t("mockup.durationMonths", { months: invDuration })}
            </td>
          </tr>
          <tr className="border-b border-zinc-900/40">
            <td className="py-1.5 font-semibold text-zinc-400">
              {t("mockup.targetYieldRange")}
            </td>
            <td className="py-1.5 text-right font-bold tabular-nums">
              {showResults ? (
                <span className="text-emerald-400">{targetRangeText}</span>
              ) : (
                <span className="text-zinc-400 font-sans text-[10px] whitespace-nowrap flex items-center justify-end gap-1">
                  <Lock className="w-2.5 h-2.5 text-zinc-400" />{" "}
                  {t("mockup.pending")}
                </span>
              )}
            </td>
          </tr>
          <tr>
            <td className="py-1.5 font-semibold text-zinc-400">
              {t("mockup.scenarioRange")}
            </td>
            <td className="py-1.5 text-right font-bold tabular-nums">
              {showResults ? (
                <span className="text-emerald-400">{scenarioText}</span>
              ) : (
                <span className="text-zinc-400 text-[10px] font-bold">
                  {t("mockup.locked")}
                </span>
              )}
            </td>
          </tr>
        </tbody>
      </table>
    </>
  );

  const laptopMockup = (
    <div className="w-full flex justify-center mb-6 z-20 select-none">
      {/* The frame stays at its 800px design width so the internal terminal
          UI never reflows (shrinking the width made the tabs and table text
          wrap and break). Instead the WHOLE frame is scaled with `zoom` —
          see .hero-laptop-zoom in globals.css — in height-based tiers, so
          the one-viewport hero keeps the "our solution" scroll button above
          the fold on shorter laptop screens. */}
      <div className="hero-laptop-zoom relative w-[800px] aspect-[2528/1684] shrink-0">
        {/* MacBook Pro Model Image. Intrinsic dimensions are declared so the
              frame reserves its box before the bytes land; `fetchPriority` is
              high because on a wide viewport this is the largest thing above
              the fold, i.e. the LCP element. */}
        {/* eslint-disable-next-line @next/next/no-img-element -- plain file from public/, edge-cached; see components/logo.tsx */}
        <img
          src="/images/macbook.webp"
          // Decorative frame around the product screenshot.
          alt=""
          width={612}
          height={408}
          fetchPriority="high"
          decoding="async"
          className="w-full h-full object-contain pointer-events-none select-none"
        />

        {/* Screen Glass Inner Box */}
        <div
          className="absolute overflow-hidden bg-slate-950 border border-black/30 shadow-inner flex flex-col justify-between"
          style={{
            top: "10.7%",
            left: "14.5%",
            width: "71.6%",
            height: "73.3%",
            borderRadius: "1rem 1rem 0.1rem 0.1rem",
          }}
        >
          {/* Web Browser Header */}
          {/* eslint-disable-next-line no-restricted-syntax -- decorative browser mockup: fixed window-chrome colour */}
          <div className="bg-[#141517] border-b border-zinc-950 px-4 py-2 flex items-center justify-between shrink-0 select-none">
            {/* macOS Dot Window Controls */}
            <div className="flex items-center gap-1.5 w-1/4">
              {/* eslint-disable no-restricted-syntax -- macOS window controls in a decorative mockup */}
              <span className="w-2.5 h-2.5 rounded-full bg-[#ff5f56] border border-[#e0443e] opacity-80" />
              <span className="w-2.5 h-2.5 rounded-full bg-[#ffbd2e] border border-[#dea123] opacity-80" />
              <span className="w-2.5 h-2.5 rounded-full bg-[#27c93f] border border-[#1aab29] opacity-80" />
              {/* eslint-enable no-restricted-syntax */}
            </div>

            {/* URL Search bar */}
            <div className="w-2/4 max-w-sm flex items-center justify-center gap-1.5 bg-black/40 border border-zinc-800/80 px-4 py-1.5 rounded-lg text-[10px] text-zinc-400 font-mono tracking-wide">
              <Lock className="w-2.5 h-2.5 text-emerald-500 shrink-0" />
              <span className="truncate">
                app.fundlok.com/portal/{partner.id}
              </span>
            </div>

            {/* Secure Badge */}
            <div className="w-1/4 flex justify-end items-center gap-2 text-[10px] text-zinc-400 font-bold">
              <span className="px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 uppercase tracking-wider">
                {t("mockup.live")}
              </span>
            </div>
          </div>

          {/* Portal Dashboard App */}
          <div className="bg-gradient-to-br from-slate-950 via-zinc-900 to-slate-950 flex-1 text-white px-5 py-4 overflow-hidden flex flex-col justify-between">
            {/* Nav & Header */}
            <div className="flex items-center justify-between border-b border-zinc-900 pb-2">
              <div className="flex items-center gap-2">
                <div className="w-5.5 h-5.5 rounded bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center">
                  <TrendingUp className="h-3 w-3 text-emerald-400" />
                </div>
                <span className="font-sans font-bold text-[10px] uppercase tracking-wider text-zinc-300">
                  {partner.name}
                </span>
              </div>

              {/* Portal Selectors */}
              <div className="flex items-center gap-1.5 bg-zinc-950 border border-zinc-900 p-0.5 rounded-lg">
                <button
                  onClick={() => setView("sme")}
                  className={`text-xs tracking-wide px-3 py-1.5 rounded-md font-bold transition duration-300 cursor-pointer ${view === "sme" ? "bg-emerald-600 text-white shadow-md" : "text-zinc-400 hover:text-zinc-200"}`}
                >
                  {t("mockup.smePortal")}
                </button>
                <button
                  onClick={() => setView("investor")}
                  className={`text-xs tracking-wide px-3 py-1.5 rounded-md font-bold transition duration-300 cursor-pointer ${view === "investor" ? "bg-emerald-600 text-white shadow-md" : "text-zinc-400 hover:text-zinc-200"}`}
                >
                  {t("mockup.investorPortal")}
                </button>
              </div>
            </div>

            {/* Dashboard grid */}
            <div className="grid grid-cols-12 gap-5 flex-1 min-h-0 pt-3 items-stretch">
              {/* Left Column: table parameters */}
              <div className="col-span-6 bg-zinc-950/45 border border-zinc-900/60 rounded-xl p-3 flex flex-col justify-between h-full shadow-lg backdrop-blur-sm">
                <div className="flex items-center justify-between border-b border-zinc-900/60 pb-1.5 mb-1">
                  <span className="text-[10px] tracking-wider font-bold text-emerald-400 uppercase">
                    {view === "sme"
                      ? t("mockup.borrowerSpecs")
                      : t("mockup.investmentSpecs")}
                  </span>
                  <span className="text-[10px] font-sans font-bold text-zinc-400 uppercase bg-zinc-900/60 px-2 py-0.5 rounded">
                    {partner.category}
                  </span>
                </div>
                {view === "sme"
                  ? matrixSme(smeShowResults)
                  : matrixInvestor(invShowResults)}
              </div>

              {/* Right Column: Visual Charts & Controls */}
              <div className="col-span-6 flex flex-col justify-between h-full gap-3">
                {view === "sme" ? (
                  !smeShowResults ? (
                    <>
                      {/* SME Sliders controls */}
                      <div className="bg-zinc-950/45 border border-zinc-900/50 rounded-xl p-2.5 flex flex-col gap-2 shadow-lg backdrop-blur-sm flex-1 justify-center">
                        {/* Slider 1: Loan Size */}
                        <div className="flex flex-col gap-1">
                          <div className="flex justify-between items-center gap-2 text-[10px] text-zinc-400 font-bold">
                            <span>{t("mockup.desiredLoanSize")}</span>
                            <span className="shrink-0 text-emerald-400 font-semibold tabular-nums">
                              {formatCompactCurrency(smeLoanSize, locale)}
                            </span>
                          </div>
                          <input
                            type="range"
                            min="0"
                            max={heroAmounts.length - 1}
                            step="1"
                            aria-label={t("mockup.desiredLoanSize")}
                            aria-valuetext={formatCompactCurrency(
                              smeLoanSize,
                              locale,
                            )}
                            value={smeIndex}
                            onChange={(e) =>
                              setSmeIndex(Number(e.target.value))
                            }
                            className="w-full h-1 bg-zinc-800 rounded-lg appearance-none cursor-pointer accent-emerald-500 focus:outline-none thumb-sm"
                          />
                        </div>

                        {/* Slider 2: Monthly Revenue */}
                        <div className="flex flex-col gap-1">
                          <div className="flex justify-between items-center gap-2 text-[10px] text-zinc-400 font-bold">
                            <span>{t("mockup.monthlyRevenue")}</span>
                            <span className="shrink-0 text-emerald-400 font-semibold tabular-nums">
                              {formatCompactCurrency(smeRevenue, locale)}
                            </span>
                          </div>
                          <input
                            type="range"
                            min="100000000"
                            max="2000000000"
                            step="50000000"
                            value={smeRevenue}
                            onChange={(e) =>
                              setSmeRevenue(Number(e.target.value))
                            }
                            className="w-full h-1 bg-zinc-800 rounded-lg appearance-none cursor-pointer accent-emerald-500 focus:outline-none thumb-sm"
                          />
                        </div>

                        {/* Slider 3: Duration */}
                        <div className="flex flex-col gap-1">
                          <div className="flex justify-between items-center gap-2 text-[10px] text-zinc-400 font-bold">
                            <span>{t("mockup.loanDuration")}</span>
                            <span className="shrink-0 text-emerald-400 font-semibold tabular-nums">
                              {t("mockup.durationMonths", {
                                months: smeDuration,
                              })}
                            </span>
                          </div>
                          <input
                            type="range"
                            min="1"
                            max="6"
                            step="1"
                            value={smeDuration}
                            onChange={(e) =>
                              setSmeDuration(Number(e.target.value))
                            }
                            className="w-full h-1 bg-zinc-800 rounded-lg appearance-none cursor-pointer accent-emerald-500 focus:outline-none thumb-sm"
                          />
                        </div>
                      </div>

                      <button
                        onClick={() => setSmeShowResults(true)}
                        className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 active:scale-98 transition text-xs font-sans font-semibold text-white shadow-lg shadow-emerald-900/20 cursor-pointer flex items-center justify-center gap-1.5"
                      >
                        {t("mockup.calculateSmeNew")}
                      </button>
                    </>
                  ) : (
                    <div className="bg-zinc-950/45 border border-zinc-900/50 rounded-xl p-3 flex flex-col justify-between shadow-lg backdrop-blur-sm flex-1 h-full">
                      <div className="flex justify-between items-start gap-2 text-[10px] text-zinc-400 font-bold border-b border-zinc-900/40 pb-1.5">
                        <span>{t("mockup.indicativeCheck")}</span>
                        <span
                          className={
                            isSmeIneligible
                              ? "text-red-400"
                              : "text-emerald-400"
                          }
                        >
                          {isSmeIneligible
                            ? t("mockup.notEligible")
                            : t("mockup.indicativeFit")}
                        </span>
                      </div>

                      <div className="flex items-center justify-around flex-1 py-1">
                        {/* SVG Gauges */}
                        <div className="relative w-18 h-18">
                          <svg className="w-full h-full transform -rotate-90">
                            {/* Track circle */}
                            <circle
                              cx="36"
                              cy="36"
                              r="30"
                              className="stroke-zinc-800"
                              strokeWidth="5"
                              fill="transparent"
                            />
                            {/* Progress circle */}
                            <circle
                              cx="36"
                              cy="36"
                              r="30"
                              className={`transition-[stroke,stroke-dashoffset] ease-out duration-500 ${
                                isSmeIneligible
                                  ? "stroke-red-500"
                                  : businessScore >= 70
                                    ? "stroke-emerald-500"
                                    : "stroke-amber-500"
                              }`}
                              strokeWidth="5"
                              fill="transparent"
                              strokeDasharray={188.4}
                              strokeDashoffset={
                                188.4 - (businessScore / 100) * 188.4
                              }
                              strokeLinecap="round"
                            />
                          </svg>
                          <div className="absolute inset-0 flex flex-col items-center justify-center -translate-y-0.5">
                            <span className="text-sm font-bold tabular-nums text-white leading-none">
                              {businessScore}
                            </span>
                            <span className="text-[10px] text-zinc-400 font-sans font-bold mt-0.5">
                              {t("mockup.scoreLabel")}
                            </span>
                          </div>
                        </div>

                        {/* Metric readout */}
                        <div className="flex min-w-0 max-w-[60%] flex-col gap-1.5 text-xs">
                          <div className="flex flex-col">
                            <span className="text-zinc-400 text-[10px] leading-tight font-sans font-bold">
                              {t("mockup.revenueCoverage")}
                            </span>
                            <span className="tabular-nums text-white font-bold">
                              {coverageText}
                            </span>
                          </div>
                          <div className="flex flex-col">
                            <span className="text-zinc-400 text-[10px] leading-tight font-sans font-bold">
                              {t("mockup.indicativeRate")}
                            </span>
                            <span className="tabular-nums text-emerald-400 font-bold">
                              {indicativeRateText}
                            </span>
                          </div>
                        </div>
                      </div>

                      <ResultActions
                        draft={smeDraft}
                        onAdjust={() => setSmeShowResults(false)}
                      />
                    </div>
                  )
                ) : !invShowResults ? (
                  <>
                    {/* Investor Sliders controls */}
                    <div className="bg-zinc-950/45 border border-zinc-900/50 rounded-xl p-2.5 flex flex-col gap-2 shadow-lg backdrop-blur-sm flex-1 justify-center">
                      {/* Slider 1: Investment Size */}
                      <div className="flex flex-col gap-1">
                        <div className="flex justify-between items-center gap-2 text-[10px] text-zinc-400 font-bold">
                          <span>{t("mockup.investmentShort")}</span>
                          <span className="shrink-0 text-emerald-400 font-semibold tabular-nums">
                            {formatCompactCurrency(invSize, locale)}
                          </span>
                        </div>
                        <input
                          type="range"
                          min="0"
                          max={heroAmounts.length - 1}
                          step="1"
                          aria-label={t("mockup.investmentSize")}
                          aria-valuetext={formatCompactCurrency(
                            invSize,
                            locale,
                          )}
                          value={invIndex}
                          onChange={(e) => setInvIndex(Number(e.target.value))}
                          className="w-full h-1 bg-zinc-800 rounded-lg appearance-none cursor-pointer accent-emerald-500 focus:outline-none thumb-sm"
                        />
                      </div>

                      {/* Slider 2: Risk Tolerance */}
                      <div className="flex flex-col gap-1">
                        <div className="flex justify-between items-center gap-2 text-[10px] text-zinc-400 font-bold">
                          <span>{t("mockup.riskTolerance")}</span>
                          <span className="shrink-0 text-emerald-400 font-semibold tabular-nums">
                            {invRisk.toFixed(1)} / 10
                          </span>
                        </div>
                        <input
                          type="range"
                          min="0"
                          max="10"
                          step="0.5"
                          value={invRisk}
                          onChange={(e) => setInvRisk(Number(e.target.value))}
                          className="w-full h-1 bg-zinc-800 rounded-lg appearance-none cursor-pointer accent-emerald-500 focus:outline-none thumb-sm"
                        />
                      </div>

                      {/* Slider 3: Duration */}
                      <div className="flex flex-col gap-1">
                        <div className="flex justify-between items-center gap-2 text-[10px] text-zinc-400 font-bold">
                          <span>{t("mockup.durationTerms")}</span>
                          <span className="shrink-0 text-emerald-400 font-semibold tabular-nums">
                            {t("mockup.durationMonths", {
                              months: invDuration,
                            })}
                          </span>
                        </div>
                        <input
                          type="range"
                          min="6"
                          max="12"
                          step="6"
                          value={invDuration}
                          onChange={(e) =>
                            setInvDuration(Number(e.target.value))
                          }
                          className="w-full h-1 bg-zinc-800 rounded-lg appearance-none cursor-pointer accent-emerald-500 focus:outline-none thumb-sm"
                        />
                      </div>
                    </div>

                    <button
                      onClick={() => setInvShowResults(true)}
                      className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 active:scale-98 transition text-xs font-sans font-semibold text-white shadow-lg shadow-emerald-900/20 cursor-pointer flex items-center justify-center gap-1.5"
                    >
                      {t("mockup.calculateInvNew")}
                    </button>
                  </>
                ) : (
                  <div className="bg-zinc-950/45 border border-zinc-900/50 rounded-xl p-3 flex flex-col justify-between shadow-lg backdrop-blur-sm flex-1 h-full">
                    <div className="flex justify-between items-start gap-2 text-[10px] text-zinc-400 font-bold border-b border-zinc-900/40 pb-1.5">
                      <span>{t("mockup.yieldReturnProjection")}</span>
                      <span className="shrink-0 text-emerald-400 font-bold tabular-nums">
                        {targetRangeText}
                      </span>
                    </div>

                    {/* Chart bars */}
                    <div className="h-20 flex items-end justify-between gap-1.5 px-1 py-1">
                      {[6, 12].map((dur) => {
                        // Midpoint of the target range, only to size the
                        // bar. The figure printed under it is the range.
                        const profit =
                          ((invSize * (targetCentre / 100)) / 12) * dur;
                        const maxProfit = invSize * (17.5 / 100);
                        const heightPct = Math.min(
                          100,
                          Math.max(15, (profit / maxProfit) * 60),
                        );

                        const isHighlighted = dur === invDuration;

                        return (
                          <div
                            key={dur}
                            className="flex-1 h-full flex flex-col items-center justify-end"
                          >
                            <span
                              className={`text-[10px] tabular-nums mb-0.5 ${isHighlighted ? "text-emerald-400 font-bold" : "text-zinc-400"}`}
                            >
                              {formatCompactCurrency(
                                Math.round(profit),
                                locale,
                              )}
                            </span>
                            <div
                              className={`w-full rounded-t-sm transition-[height,background-color,box-shadow] ease-out duration-300 ${isHighlighted ? "bg-emerald-400 shadow-[0_0_5px_#10b981]" : "bg-emerald-500/25"}`}
                              style={{ height: `${heightPct}%` }}
                            />
                            <span
                              className={`text-[10px] tabular-nums mt-1 ${isHighlighted ? "text-emerald-400 font-bold" : "text-zinc-400"}`}
                            >
                              {t("mockup.durationMos", { months: dur })}
                            </span>
                          </div>
                        );
                      })}
                    </div>

                    <ResultActions
                      draft={investorDraft}
                      onAdjust={() => setInvShowResults(false)}
                    />
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  // Mobile / Tablet: Tactile Phone Mockup
  const phoneMockup = (
    <div
      onMouseMove={props.onMouseMove}
      onMouseLeave={props.onMouseLeave}
      style={{ perspective: 1000 }}
      className="w-[300px] h-[550px] relative mb-6 shrink-0 z-20 cursor-grab active:cursor-grabbing select-none"
    >
      <div className="absolute inset-0 bg-emerald-500/15 rounded-[3rem] blur-3xl pointer-events-none animate-pulse" />

      <m.div
        style={{
          rotateX: props.rotateX,
          rotateY: props.rotateY,
          transformStyle: "preserve-3d",
        }}
        className="w-full h-full rounded-[2.8rem] border-8 border-zinc-800 dark:border-zinc-800 bg-zinc-950 p-2 relative flex flex-col justify-between overflow-hidden shadow-2xl ring-1 ring-zinc-700/50"
      >
        {/* Phone Notch */}
        {/* eslint-disable-next-line no-restricted-syntax -- phone notch in a decorative device mockup */}
        <div className="absolute top-3.5 left-1/2 -translate-x-1/2 w-40 h-6 bg-black rounded-full z-30 flex items-center justify-between px-3">
          <div className="w-1.5 h-1.5 rounded-full bg-zinc-900 border border-zinc-800 flex items-center justify-center">
            <span className="w-0.5 h-0.5 rounded-full bg-blue-500" />
          </div>
          <div className="w-2.5 h-2.5 rounded-full bg-zinc-900" />
        </div>

        {/* Inner Screen Content */}
        <div className="w-full h-full rounded-[2.2rem] bg-zinc-950 text-white overflow-hidden relative flex flex-col justify-between p-3.5 pt-12.5 border border-zinc-900">
          <div className="flex items-center justify-between mb-3 px-1">
            <div className="flex items-center gap-2">
              <div className="w-4 h-4 rounded-md bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center">
                <TrendingUp className="h-2.5 w-2.5 text-emerald-400" />
              </div>
              <span className="text-[10px] font-bold tracking-wider text-zinc-300">
                FundLok
              </span>
            </div>
            <div className="flex bg-zinc-900 border border-zinc-800 p-0.5 rounded-lg">
              <button
                onClick={() => setView("sme")}
                className={`text-xs px-2.5 py-1 rounded-md transition duration-200 ${view === "sme" ? "bg-emerald-600 text-white font-bold" : "text-zinc-400"}`}
              >
                {t("mockup.smeShort")}
              </button>
              <button
                onClick={() => setView("investor")}
                className={`text-xs px-2.5 py-1 rounded-md transition duration-200 ${view === "investor" ? "bg-emerald-600 text-white font-bold" : "text-zinc-400"}`}
              >
                {t("mockup.invShort")}
              </button>
            </div>
          </div>

          <div className="flex-1 flex flex-col justify-between overflow-hidden">
            {/* Top: specs table */}
            <div className="bg-zinc-900/20 border border-zinc-900/60 rounded-xl p-2.5 mb-2">
              <div className="text-[10px] text-emerald-400 font-bold mb-1.5 uppercase tracking-wide border-b border-zinc-900 pb-1 flex flex-wrap justify-between gap-x-2">
                <span>
                  {view === "sme"
                    ? t("mockup.borrowerSpecs")
                    : t("mockup.investmentSpecs")}
                </span>
                {view === "sme"
                  ? smeShowResults && (
                      <span
                        className={
                          isSmeIneligible ? "text-red-400" : "text-emerald-400"
                        }
                      >
                        {isSmeIneligible
                          ? t("mockup.notEligible")
                          : t("mockup.indicativeFit")}
                      </span>
                    )
                  : invShowResults && (
                      <span className="text-emerald-400">
                        {targetRangeText}
                      </span>
                    )}
              </div>
              {view === "sme"
                ? matrixSme(smeShowResults, true)
                : matrixInvestor(invShowResults)}
            </div>

            {/* Bottom: sliders / charts / CTAs */}
            <div className="flex-1 flex flex-col justify-between gap-2 overflow-hidden">
              {view === "sme" ? (
                !smeShowResults ? (
                  <>
                    <div className="bg-zinc-900/20 border border-zinc-900/60 rounded-xl p-2 flex flex-col gap-2 justify-center flex-1">
                      {/* Slider 1: Loan Size */}
                      <div className="flex flex-col gap-0.5">
                        <div className="flex justify-between items-center gap-2 text-[10px] text-zinc-400 font-bold">
                          <span>{t("mockup.desiredLoanShort")}</span>
                          <span className="shrink-0 text-emerald-400 font-semibold tabular-nums">
                            {formatCompactCurrency(smeLoanSize, locale)}
                          </span>
                        </div>
                        <input
                          type="range"
                          min="0"
                          max={heroAmounts.length - 1}
                          step="1"
                          aria-label={t("mockup.desiredLoanSize")}
                          aria-valuetext={formatCompactCurrency(
                            smeLoanSize,
                            locale,
                          )}
                          value={smeIndex}
                          onChange={(e) => setSmeIndex(Number(e.target.value))}
                          className="w-full h-1 bg-zinc-800 rounded-lg appearance-none cursor-pointer accent-emerald-500 focus:outline-none thumb-sm"
                        />
                      </div>

                      {/* Slider 2: Monthly Revenue */}
                      <div className="flex flex-col gap-0.5">
                        <div className="flex justify-between items-center gap-2 text-[10px] text-zinc-400 font-bold">
                          <span>{t("mockup.monthlyRevShort")}</span>
                          <span className="shrink-0 text-emerald-400 font-semibold tabular-nums">
                            {formatCompactCurrency(smeRevenue, locale)}
                          </span>
                        </div>
                        <input
                          type="range"
                          min="100000000"
                          max="2000000000"
                          step="50000000"
                          value={smeRevenue}
                          onChange={(e) =>
                            setSmeRevenue(Number(e.target.value))
                          }
                          className="w-full h-1 bg-zinc-800 rounded-lg appearance-none cursor-pointer accent-emerald-500 focus:outline-none thumb-sm"
                        />
                      </div>

                      {/* Slider 3: Duration */}
                      <div className="flex flex-col gap-0.5">
                        <div className="flex justify-between items-center gap-2 text-[10px] text-zinc-400 font-bold">
                          <span>{t("mockup.loanDurationShort")}</span>
                          <span className="shrink-0 text-emerald-400 font-semibold tabular-nums">
                            {t("mockup.durationMos", { months: smeDuration })}
                          </span>
                        </div>
                        <input
                          type="range"
                          min="1"
                          max="6"
                          step="1"
                          value={smeDuration}
                          onChange={(e) =>
                            setSmeDuration(Number(e.target.value))
                          }
                          className="w-full h-1 bg-zinc-800 rounded-lg appearance-none cursor-pointer accent-emerald-500 focus:outline-none thumb-sm"
                        />
                      </div>
                    </div>

                    <button
                      onClick={() => setSmeShowResults(true)}
                      className="w-full py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 active:scale-98 transition text-xs font-sans font-semibold text-white shadow-lg cursor-pointer flex items-center justify-center"
                    >
                      {t("mockup.calculateSmeNew")}
                    </button>
                  </>
                ) : (
                  <>
                    <div className="bg-zinc-900/20 border border-zinc-900/60 rounded-xl p-2.5 flex items-center justify-around gap-3 flex-1">
                      {/* SVG Gauge. The label sits under the ring: at a
                          legible size it does not fit inside a 56px circle. */}
                      <div className="flex shrink-0 flex-col items-center gap-1">
                        <div className="relative w-14 h-14">
                          <svg className="w-full h-full transform -rotate-90">
                            <circle
                              cx="28"
                              cy="28"
                              r="23"
                              className="stroke-zinc-800"
                              strokeWidth="4"
                              fill="transparent"
                            />
                            <circle
                              cx="28"
                              cy="28"
                              r="23"
                              className={`transition-[stroke,stroke-dashoffset] ease-out duration-500 ${isSmeIneligible ? "stroke-red-500" : businessScore >= 70 ? "stroke-emerald-500" : "stroke-amber-500"}`}
                              strokeWidth="4"
                              fill="transparent"
                              strokeDasharray={144.4}
                              strokeDashoffset={
                                144.4 - (businessScore / 100) * 144.4
                              }
                              strokeLinecap="round"
                            />
                          </svg>
                          <div className="absolute inset-0 flex items-center justify-center">
                            <span className="text-xs font-bold tabular-nums text-white leading-none">
                              {businessScore}
                            </span>
                          </div>
                        </div>
                        <span className="text-[10px] text-zinc-400 font-sans font-bold">
                          {t("mockup.scoreLabel")}
                        </span>
                      </div>
                      {/* Metrics */}
                      <div className="flex min-w-0 flex-1 flex-col gap-1 text-xs">
                        <div className="flex flex-col">
                          <span className="text-zinc-400 text-[10px] leading-tight font-sans font-bold">
                            {t("mockup.revenueCoverage")}
                          </span>
                          <span className="tabular-nums text-white font-bold">
                            {coverageText}
                          </span>
                        </div>
                        <div className="flex flex-col">
                          <span className="text-zinc-400 text-[10px] leading-tight font-sans font-bold">
                            {t("mockup.indicativeRate")}
                          </span>
                          <span className="tabular-nums text-emerald-400 font-bold">
                            {indicativeRateText}
                          </span>
                        </div>
                      </div>
                    </div>

                    <ResultActions
                      draft={smeDraft}
                      onAdjust={() => setSmeShowResults(false)}
                    />
                  </>
                )
              ) : !invShowResults ? (
                <>
                  <div className="bg-zinc-900/20 border border-zinc-900/60 rounded-xl p-2 flex flex-col gap-2 justify-center flex-1">
                    {/* Slider 1: Investment Size */}
                    <div className="flex flex-col gap-0.5">
                      <div className="flex justify-between items-center gap-2 text-[10px] text-zinc-400 font-bold">
                        <span>{t("mockup.investmentShort")}</span>
                        <span className="shrink-0 text-emerald-400 font-semibold tabular-nums">
                          {formatCompactCurrency(invSize, locale)}
                        </span>
                      </div>
                      <input
                        type="range"
                        min="0"
                        max={heroAmounts.length - 1}
                        step="1"
                        aria-label={t("mockup.investmentSize")}
                        aria-valuetext={formatCompactCurrency(invSize, locale)}
                        value={invIndex}
                        onChange={(e) => setInvIndex(Number(e.target.value))}
                        className="w-full h-1 bg-zinc-800 rounded-lg appearance-none cursor-pointer accent-emerald-500 focus:outline-none thumb-sm"
                      />
                    </div>

                    {/* Slider 2: Risk */}
                    <div className="flex flex-col gap-0.5">
                      <div className="flex justify-between items-center gap-2 text-[10px] text-zinc-400 font-bold">
                        <span>{t("mockup.riskTolerance")}</span>
                        <span className="shrink-0 text-emerald-400 font-semibold tabular-nums">
                          {invRisk.toFixed(1)}/10
                        </span>
                      </div>
                      <input
                        type="range"
                        min="0"
                        max="10"
                        step="0.5"
                        value={invRisk}
                        onChange={(e) => setInvRisk(Number(e.target.value))}
                        className="w-full h-1 bg-zinc-800 rounded-lg appearance-none cursor-pointer accent-emerald-500 focus:outline-none thumb-sm"
                      />
                    </div>

                    {/* Slider 3: Duration */}
                    <div className="flex flex-col gap-0.5">
                      <div className="flex justify-between items-center gap-2 text-[10px] text-zinc-400 font-bold">
                        <span>{t("mockup.loanDurationShort")}</span>
                        <span className="shrink-0 text-emerald-400 font-semibold tabular-nums">
                          {t("mockup.durationMos", { months: invDuration })}
                        </span>
                      </div>
                      <input
                        type="range"
                        min="6"
                        max="12"
                        step="6"
                        value={invDuration}
                        onChange={(e) => setInvDuration(Number(e.target.value))}
                        className="w-full h-1 bg-zinc-800 rounded-lg appearance-none cursor-pointer accent-emerald-500 focus:outline-none thumb-sm"
                      />
                    </div>
                  </div>

                  <button
                    onClick={() => setInvShowResults(true)}
                    className="w-full py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 active:scale-98 transition text-xs font-sans font-semibold text-white shadow-lg cursor-pointer flex items-center justify-center"
                  >
                    {t("mockup.calculateInvNew")}
                  </button>
                </>
              ) : (
                <>
                  <div className="bg-zinc-900/20 border border-zinc-900/60 rounded-xl p-2 flex flex-col justify-between flex-1 overflow-hidden">
                    {/* Chart bars */}
                    <div className="h-24 flex items-end justify-between gap-1 px-0.5 pt-2">
                      {[6, 12].map((dur) => {
                        const profit =
                          ((invSize * (targetCentre / 100)) / 12) * dur;
                        const maxProfit = invSize * (17.5 / 100);
                        const heightPct = Math.min(
                          100,
                          Math.max(15, (profit / maxProfit) * 60),
                        );

                        const isHighlighted = dur === invDuration;

                        return (
                          <div
                            key={dur}
                            className="flex-1 h-full flex flex-col items-center justify-end"
                          >
                            <span
                              className={`text-[10px] tabular-nums mb-0.5 ${isHighlighted ? "text-emerald-400 font-bold" : "text-zinc-400"}`}
                            >
                              {formatCompactCurrency(
                                Math.round(profit),
                                locale,
                              )}
                            </span>
                            <div
                              className={`w-full rounded-t-sm transition-[height,background-color,box-shadow] ease-out duration-300 ${isHighlighted ? "bg-emerald-400 shadow-[0_0_3px_#10b981]" : "bg-emerald-500/20"}`}
                              style={{ height: `${heightPct}%` }}
                            />
                            <span
                              className={`text-[10px] tabular-nums mt-0.5 ${isHighlighted ? "text-emerald-400 font-bold" : "text-zinc-400"}`}
                            >
                              {t("mockup.durationMos", { months: dur })}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <ResultActions
                    draft={investorDraft}
                    onAdjust={() => setInvShowResults(false)}
                  />
                </>
              )}
            </div>
          </div>
        </div>
      </m.div>
    </div>
  );

  // Both chromes are rendered and the breakpoint is decided in CSS, not in an
  // effect. The previous `matchMedia` + `useState` gate meant NEITHER variant
  // existed in the server HTML, so on a wide screen the 800px MacBook frame —
  // the largest element above the fold, and therefore the LCP element — only
  // appeared once ~350KB of JS had downloaded, parsed and hydrated. Rendering
  // both costs a few KB of markup the other breakpoint never paints; that is
  // far cheaper than putting the LCP element behind hydration.
  //
  // The disclaimer sits outside both device frames, at body-text size: inside
  // the frame it had to shrink to 7px to fit, which is not a disclaimer anyone
  // can read. An indicative figure without "this is not an offer" beside it
  // reads as a quote, so it is always rendered, results or not.
  return (
    <div className="w-full flex flex-col items-center">
      <div className="w-full hidden lg:block">{laptopMockup}</div>
      <div className="w-full lg:hidden flex justify-center">{phoneMockup}</div>
      <p className="-mt-3 mb-6 max-w-xl px-4 text-center lg:-mt-10 text-xs leading-relaxed text-muted-foreground">
        {t("mockup.illustrationNote")}
      </p>
    </div>
  );
}
