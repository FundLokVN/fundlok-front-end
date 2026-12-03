import { describe, expect, it } from "vitest";

import { presetDays, signupRange } from "./signup-range";

describe("signup-range", () => {
  const now = new Date(2026, 11, 4, 15, 30); // 4 Dec 2026, local time

  it("counts today as one of the preset's days", () => {
    expect(presetDays("today", now)).toEqual({
      from: "2026-12-04",
      to: "2026-12-04",
    });
    expect(presetDays("last7", now)).toEqual({
      from: "2026-11-28",
      to: "2026-12-04",
    });
    expect(presetDays("last30", now)).toEqual({
      from: "2026-11-05",
      to: "2026-12-04",
    });
  });

  it("sends whole local days as inclusive instants", () => {
    const range = signupRange("2026-12-01", "2026-12-04");
    expect(range.ok).toBe(true);
    if (!range.ok) return;
    expect(new Date(range.from).getTime()).toBe(
      new Date(2026, 11, 1).getTime(),
    );
    expect(new Date(range.to).getTime()).toBe(
      new Date(2026, 11, 4, 23, 59, 59, 999).getTime(),
    );
  });

  it("refuses a missing, impossible or reversed range", () => {
    expect(signupRange("", "2026-12-04")).toEqual({
      ok: false,
      reason: "missing",
    });
    expect(signupRange("2026-02-31", "2026-03-01")).toEqual({
      ok: false,
      reason: "missing",
    });
    expect(signupRange("2026-12-05", "2026-12-04")).toEqual({
      ok: false,
      reason: "order",
    });
  });
});
