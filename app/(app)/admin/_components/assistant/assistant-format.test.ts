import { describe, expect, it } from "vitest";

import { testTranslator } from "@/lib/i18n/test-translator";
import { describeAudience } from "./assistant-format";

const everyone = {
  role: null,
  fundlok_only: false,
  created_from: null,
  created_to: null,
};

describe("describeAudience", () => {
  it.each([
    [{ ...everyone, name_check: "ANY" }, "all users whose name needs checking"],
    [
      { ...everyone, role: "INVESTOR", name_check: "TEST_WORD" },
      "investors whose name needs checking (Test word)",
    ],
    // An older backend sends no name filter.
    [{ ...everyone, role: "SME" }, "businesses"],
  ] as const)("%o", (audience, text) => {
    expect(describeAudience(audience, "en", testTranslator("en"))).toBe(text);
  });
});
