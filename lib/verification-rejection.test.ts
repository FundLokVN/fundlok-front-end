import { expect, it } from "vitest";
import { localField, rejectionHint } from "./verification-rejection";
import vi from "./i18n/vi.json";
import en from "./i18n/en.json";

it("points applicants at the right capture in both languages", () => {
  for (const [field, reason] of Object.entries(en.kyc.localCheck)) {
    if (field === "source" || field === "newQr") continue;
    expect(localField(reason)).toBe(field);
    expect(rejectionHint(reason, "vi", (key) => key)).toBe(
      `kyc.localCheck.${field}`,
    );
    expect(
      vi.kyc.localCheck[field as keyof typeof vi.kyc.localCheck],
    ).toBeTruthy();
  }
});
it("keeps the existing fallback for vendor and manual decisions", () => {
  expect(rejectionHint("Other", "vi", (key) => key)).toBe("kyc.declinedHint");
  expect(rejectionHint("Other", "en", (key) => key)).toBe("Other");
  expect(localField(null)).toBeNull();
});
