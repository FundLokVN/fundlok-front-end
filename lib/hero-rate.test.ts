import { afterEach, expect, it } from "vitest";
import { saveHeroRate, readHeroRate, clearHeroRate } from "./hero-rate";

afterEach(() => {
  sessionStorage.clear();
  history.replaceState(null, "", "/");
});

it("only restores a matching hero navigation and consumes it once", () => {
  const input = {
    audience: "sme",
    amountVnd: 30_000_000,
    months: 4,
    revenue: 150_000_000,
  } as const;
  saveHeroRate(input);
  for (const query of ["?for=sme", "?from=hero&for=investor"]) {
    history.replaceState(null, "", "/rate" + query);
    expect(readHeroRate()).toBeNull();
  }
  history.replaceState(null, "", "/rate?from=hero&for=sme");
  clearHeroRate("investor");
  expect(readHeroRate()).toEqual(input);
  clearHeroRate("sme");
  expect(readHeroRate()).toBeNull();
  for (const patch of [
    { amountVnd: 500_000_000 },
    { months: 7 },
    { revenue: 0 },
  ]) {
    saveHeroRate({ ...input, ...patch });
    expect(readHeroRate()).toBeNull();
  }
});

it.each([
  [0, "conservative"],
  [3.5, "conservative"],
  [4, "balanced"],
  [5.5, "balanced"],
  [6, "growth"],
  [10, "growth"],
] as const)("maps risk %s to %s", (risk, tier) => {
  history.replaceState(null, "", "/en/rate?from=hero&for=investor");
  saveHeroRate({
    audience: "investor",
    amountVnd: 100_000_000,
    months: 12,
    risk,
  });
  expect(readHeroRate()).toEqual({
    audience: "investor",
    amountVnd: 100_000_000,
    months: 12,
    tier,
  });
});
