// Checks for lib/i18n/{en,vi}.json, run by `bun run i18n:check` (and so by
// CI). They replace prose rules in AGENTS.md and the fundlok-frontend /
// fundlok-domain skills, so each message carries the why and the fix.
//
//   1. Both dictionaries have the same keys.
//   2. Each string has the same {placeholders} in both languages.
//   3. No wording the FundLok Handbook forbids (rating language, promised
//      returns, a custody model, fees taken from the loan, early repayment
//      sold as a discount, a total that "never rises").
//
// The wording rules are phrase lists, so they can fire on a legitimate
// sentence ("the CIC credit score", "owner withdrawals"). A reviewed
// exception goes in scripts/i18n-copy-allowlist.json with its reason.

export type Dictionary = Record<string, unknown>;
export type Locale = "en" | "vi";

export interface AllowlistEntry {
  rule: string;
  locale: Locale;
  key: string;
  reason: string;
  /** A real violation waiting on a decision: reported as a warning. */
  knownIssue?: boolean;
}

export interface Problem {
  rule: string;
  locale?: Locale;
  key: string;
  message: string;
}

export interface CheckResult {
  errors: Problem[];
  warnings: Problem[];
}

interface CopyRule {
  id: string;
  patterns: Partial<Record<Locale, RegExp>>;
  /** A negation just before or inside the match ("never deducted") clears it. */
  negatable: boolean;
  message: string;
}

const NEGATION =
  /\b(not|never|no|nor|nothing|without|cannot)\b|n't\b|không|chưa|chẳng/i;

export const COPY_RULES: CopyRule[] = [
  {
    id: "rating-cham-diem",
    patterns: { en: /chấm điểm/i, vi: /chấm điểm/i },
    negatable: false,
    message:
      'Never "chấm điểm": it reads as issuing a credit rating, a licensed activity. Say "Điểm doanh nghiệp và lãi suất tham khảo"; in a "what we are not" list, "Không phải công ty xếp hạng tín nhiệm."',
  },
  {
    id: "rating",
    patterns: {
      en: /\bcredit[- ](scores?|scoring|ratings?)\b/i,
      vi: /xếp hạng tín (dụng|nhiệm)/i,
    },
    negatable: true,
    message:
      'The 0-100 score is an internal reference input to the investor\'s own decision, never a credit score or rating. Say "business score and reference rate" / "điểm doanh nghiệp và lãi suất tham khảo".',
  },
  {
    id: "promised-return",
    patterns: {
      en: /\bguarantee[ds]?\b|\brisk[- ]free\b|\b(protected|guaranteed) (capital|principal)\b|\b(capital|principal) protection\b/i,
      vi: /(đảm bảo|bảo đảm|cam kết) (lợi nhuận|lãi|lợi suất|hoàn vốn|thu nhập)|bảo toàn vốn|phi rủi ro/i,
    },
    negatable: true,
    message:
      'Never promise a return or imply principal protection. Returns are targets, ranges and scenarios ("expected", "target", "projected"), and the investor bears the loss.',
  },
  {
    id: "custody",
    patterns: {
      // "Withdraw" alone is everyday product language (withdraw a pledge,
      // owner withdrawals); it is custody only next to money, or as a bare
      // transaction label.
      en: /\b(escrow\w*|custodial|custodian|omnibus|e-?wallets?|wallets?|platform balance|deposit(s|ed|ing)?)\b|\bwithdraw\w* (\w+ ){0,2}(money|funds|cash|balance|earnings|returns|profits?)\b|^withdrawals?$/i,
      vi: /ký quỹ|ví điện tử|nạp tiền|rút tiền|tài khoản trung gian|lưu ký/i,
    },
    negatable: true,
    message:
      "FundLok never holds customer money (ADR-009): investors transfer straight to the SME's own bank account and the SME repays each investor directly. No escrow, custodial bank, wallet, platform balance, deposit or withdrawal.",
  },
  {
    id: "fee-deducted",
    patterns: {
      en: /\bfees?\b[^.]{0,60}\bdeduct\w*|\bdeduct\w*[^.]{0,60}\bfees?\b/i,
      vi: /(?<!\p{L})phí(?!\p{L})[^.]{0,60}(khấu trừ|trừ vào|trừ thẳng|trừ trực tiếp)|(khấu trừ|trừ vào)[^.]{0,60}(?<!\p{L})phí(?!\p{L})/iu,
    },
    negatable: true,
    message:
      'Fees are "invoiced separately, never deducted from loan money". "All-in cost" means interest plus the one-time activation fee.',
  },
  {
    id: "early-repayment-discount",
    patterns: {
      en: /\b(early|prepay\w*)\b[^.]{0,60}\b(discount\w*|pay less|save[sd]?|saving)\b|\b(discount\w*|pay less)\b[^.]{0,60}\b(early|prepay\w*)\b/i,
      vi: /(trả|tất toán)[^.]{0,20}(sớm|trước hạn)[^.]{0,60}(giảm|tiết kiệm|chiết khấu)/iu,
    },
    negatable: true,
    message:
      'Early repayment is "no prepayment penalty", never a discount: settling early clears the total, it does not reduce it.',
  },
  {
    id: "total-never-rises",
    patterns: {
      en: /\btotal\b[^.]{0,50}\b(never (rises|increases|goes up|changes)|(stays|remains|is) (unchanged|the same)|won't (rise|increase|change|go up)|does(n't| not) (rise|increase|change|go up))/i,
      vi: /tổng[^.]{0,50}(không (bao giờ )?(tăng|thay đổi)|giữ nguyên|không đổi)/iu,
    },
    negatable: false,
    message:
      "When revenue drops the term can stretch and the daily repayment gets smaller, but interest on the extra time raises the total. Never say the total never rises or stays the same.",
  },
];

/** Flatten a dictionary to dot-path leaves; array items get their index. */
export function flatten(tree: unknown, prefix = ""): Map<string, unknown> {
  const out = new Map<string, unknown>();
  const walk = (node: unknown, path: string) => {
    if (node !== null && typeof node === "object") {
      for (const [k, v] of Object.entries(node)) {
        walk(v, path ? `${path}.${k}` : k);
      }
    } else {
      out.set(path, node);
    }
  };
  walk(tree, prefix);
  return out;
}

const placeholders = (value: unknown): string =>
  typeof value === "string"
    ? [...new Set([...value.matchAll(/\{(\w+)\}/g)].map((m) => m[1]))]
        .sort()
        .join(", ")
    : "";

function copyHit(rule: CopyRule, locale: Locale, text: string): string | null {
  const pattern = rule.patterns[locale];
  if (!pattern) return null;
  const global = new RegExp(
    pattern.source,
    `${pattern.flags.replace("g", "")}g`,
  );
  for (const match of text.matchAll(global)) {
    const start = match.index ?? 0;
    const end = start + match[0].length;
    const before = text.slice(Math.max(0, start - 40), end);
    // "saves no money": a negation right after the match counts too.
    const after = /^\s*(no|nothing|không)(?!\p{L})/iu.test(text.slice(end));
    if (rule.negatable && (NEGATION.test(before) || after)) continue;
    return text.slice(Math.max(0, start - 30), end + 30);
  }
  return null;
}

export function checkDictionaries(
  dictionaries: Record<Locale, Dictionary>,
  allowlist: AllowlistEntry[],
): CheckResult {
  const errors: Problem[] = [];
  const warnings: Problem[] = [];
  const en = flatten(dictionaries.en);
  const vi = flatten(dictionaries.vi);

  // 1 + 2. Parity.
  for (const [key, value] of en) {
    if (!vi.has(key)) {
      errors.push({
        rule: "missing-key",
        locale: "vi",
        key,
        message:
          "Missing from vi.json. Every key goes into both en.json and vi.json: t() is typed from en.json only, so tsc does not catch a gap in vi.",
      });
    } else if (placeholders(value) !== placeholders(vi.get(key))) {
      errors.push({
        rule: "placeholder-mismatch",
        key,
        message: `Placeholders differ: en {${placeholders(value)}} vs vi {${placeholders(vi.get(key))}}. Both languages need the same {name} tokens; callers fill them with .replace().`,
      });
    }
  }
  for (const key of vi.keys()) {
    if (!en.has(key)) {
      errors.push({
        rule: "missing-key",
        locale: "en",
        key,
        message: "Missing from en.json. Every key goes into both dictionaries.",
      });
    }
  }

  // 3. Handbook wording.
  const allowed = new Map(
    allowlist.map((entry) => [
      `${entry.rule}|${entry.locale}|${entry.key}`,
      entry,
    ]),
  );
  const used = new Set<string>();
  for (const locale of ["en", "vi"] as const) {
    const leaves = locale === "en" ? en : vi;
    for (const [key, value] of leaves) {
      if (typeof value !== "string") continue;
      for (const rule of COPY_RULES) {
        const hit = copyHit(rule, locale, value);
        if (!hit) continue;
        const id = `${rule.id}|${locale}|${key}`;
        const entry = allowed.get(id);
        if (entry) {
          used.add(id);
          if (entry.knownIssue) {
            warnings.push({
              rule: rule.id,
              locale,
              key,
              message: `Known issue, allowlisted: ${entry.reason}`,
            });
          }
          continue;
        }
        errors.push({
          rule: rule.id,
          locale,
          key,
          message: `${rule.message} Found: "…${hit.replace(/\s+/g, " ")}…"`,
        });
      }
    }
  }

  for (const [id, entry] of allowed) {
    if (!used.has(id)) {
      errors.push({
        rule: "stale-allowlist",
        locale: entry.locale,
        key: entry.key,
        message: `scripts/i18n-copy-allowlist.json allows "${entry.rule}" here, but the rule no longer fires. Remove the entry.`,
      });
    }
  }

  return { errors, warnings };
}
