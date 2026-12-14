import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { checkDictionaries, type AllowlistEntry } from "./i18n-checks";

const rules = (en: object, vi: object, allowlist: AllowlistEntry[] = []) =>
  checkDictionaries({ en: { k: en }, vi: { k: vi } }, allowlist).errors.map(
    (e) => `${e.rule}|${e.locale ?? "-"}|${e.key}`,
  );

describe("i18n parity", () => {
  it("reports a key missing from either dictionary", () => {
    expect(rules({ a: "A", b: "B" }, { a: "A", c: "C" })).toEqual([
      "missing-key|vi|k.b",
      "missing-key|en|k.c",
    ]);
  });

  it("reports placeholders that differ between languages", () => {
    expect(
      rules({ a: "{done} of {total}" }, { a: "{done} trên {tong}" }),
    ).toEqual(["placeholder-mismatch|-|k.a"]);
    expect(rules({ a: "{done} of {total}" }, { a: "{total}: {done}" })).toEqual(
      [],
    );
  });
});

describe("Handbook wording", () => {
  it("bans chấm điểm even when negated", () => {
    expect(rules({ a: "Score" }, { a: "Không chấm điểm tín dụng" })).toEqual([
      "rating-cham-diem|vi|k.a",
    ]);
  });

  it("lets a negation clear a negatable rule", () => {
    expect(
      rules(
        {
          a: "FundLok is not a credit rating company.",
          b: "Fees are invoiced separately, never deducted from loan money.",
          c: "Nothing is guaranteed.",
          d: "Early repayment saves no money.",
        },
        {
          a: "Không phải công ty xếp hạng tín nhiệm.",
          b: "Phí được xuất hóa đơn riêng.",
          c: "Không có gì được đảm bảo.",
          d: "Trả sớm.",
        },
      ),
    ).toEqual([]);
  });

  it("flags the forbidden claims", () => {
    expect(
      rules(
        {
          a: "Guaranteed returns",
          b: "Deposit into your wallet",
          c: "The fee is deducted from your loan",
          d: "Repay early and get a discount",
          e: "The total stays the same",
        },
        { a: "A", b: "Nạp tiền", c: "C", d: "D", e: "Tổng số tiền giữ nguyên" },
      ),
    ).toEqual([
      "promised-return|en|k.a",
      "custody|en|k.b",
      "fee-deducted|en|k.c",
      "early-repayment-discount|en|k.d",
      "total-never-rises|en|k.e",
      "custody|vi|k.b",
      "total-never-rises|vi|k.e",
    ]);
  });

  it("treats withdraw as custody only next to money or as a bare label", () => {
    expect(
      rules(
        {
          a: "Withdraw a pledge",
          b: "Owner withdrawals",
          c: "Withdrawal",
          d: "Withdraw your funds",
        },
        { a: "A", b: "B", c: "C", d: "D" },
      ),
    ).toEqual(["custody|en|k.c", "custody|en|k.d"]);
  });

  it("honours the allowlist and reports stale entries", () => {
    const allow: AllowlistEntry[] = [
      { rule: "custody", locale: "en", key: "k.a", reason: "reviewed" },
      { rule: "custody", locale: "en", key: "k.gone", reason: "old" },
    ];
    expect(rules({ a: "Deposit" }, { a: "A" }, allow)).toEqual([
      "stale-allowlist|en|k.gone",
    ]);
  });
});

describe("the real dictionaries", () => {
  it("pass", () => {
    const read = (file: string) =>
      JSON.parse(fs.readFileSync(path.join(process.cwd(), file), "utf-8"));
    const { errors } = checkDictionaries(
      { en: read("lib/i18n/en.json"), vi: read("lib/i18n/vi.json") },
      read("scripts/i18n-copy-allowlist.json"),
    );
    expect(errors).toEqual([]);
  });
});
