import { SME_QUIZ_PARAMS } from "./rate-quiz";

const KEY = "fundlok_hero_rate";
export const heroAmounts = SME_QUIZ_PARAMS.amountsVnd;
export type HeroRate = { amountVnd: number; months: number } & (
  { audience: "sme"; revenue: number } | { audience: "investor"; risk: number }
);

// Keep financial inputs out of query strings and referrer logs.
export function saveHeroRate(input: HeroRate) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(input));
  } catch {
    // The ordinary calculator still works when storage is blocked.
  }
}

export function readHeroRate() {
  try {
    const params = new URLSearchParams(window.location.search);
    if (params.get("from") !== "hero") return null;
    const data: HeroRate | null = JSON.parse(
      sessionStorage.getItem(KEY) ?? "null",
    );
    if (!data || data.audience !== params.get("for")) return null;
    const amountVnd = heroAmounts.find((value) => value === data.amountVnd);
    if (!amountVnd) return null;
    if (data.audience === "sme") {
      const months = SME_QUIZ_PARAMS.tenorsMonths.find(
        (value) => value === data.months,
      );
      if (
        !months ||
        !Number.isInteger(data.revenue) ||
        data.revenue < 100_000_000 ||
        data.revenue > 2_000_000_000 ||
        data.revenue % 50_000_000 !== 0
      )
        return null;
      return {
        audience: "sme",
        amountVnd,
        months,
        revenue: data.revenue,
      } as const;
    }
    if (
      data.audience === "investor" &&
      (data.months === 6 || data.months === 12) &&
      Number.isFinite(data.risk) &&
      data.risk >= 0 &&
      data.risk <= 10
    ) {
      return {
        audience: "investor",
        amountVnd,
        months: data.months,
        tier:
          data.risk < 4
            ? "conservative"
            : data.risk < 6
              ? "balanced"
              : "growth",
      } as const;
    }
  } catch {
    // Ignore invalid or unavailable session data.
  }
  return null;
}

// Consume after mount since React may run initializers twice.
export function clearHeroRate(audience: HeroRate["audience"]) {
  if (readHeroRate()?.audience === audience) sessionStorage.removeItem(KEY);
}
