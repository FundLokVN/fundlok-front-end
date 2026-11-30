import { describe, expect, it } from "vitest";
import { formatDate, formatDateTime } from "./format-date";

describe("Vietnam date formatting", () => {
  it("formats the same instant on the server and on a device abroad", () => {
    const instant = "2026-11-30T17:05:00Z";
    expect(formatDate(instant, "vi")).toBe("01/12/2026");
    expect(formatDateTime(instant, "en")).toBe("12/01/2026 00:05");
    expect(formatDateTime("2026-12-01T14:45:00+07:00", "vi")).toBe(
      "01/12/2026 14:45",
    );
  });

  it("preserves calendar dates at local midnight", () => {
    expect(formatDate("2026-12-01", "en")).toBe("12/01/2026");
    expect(formatDateTime("2026-12-01", "vi")).toBe("01/12/2026 00:00");
  });

  it("returns an empty string for absent or invalid input", () => {
    expect(formatDate(null)).toBe("");
    expect(formatDateTime("invalid")).toBe("");
  });
});
