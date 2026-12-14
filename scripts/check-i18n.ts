import fs from "node:fs";
import path from "node:path";
import {
  checkDictionaries,
  type AllowlistEntry,
  type Dictionary,
  type Problem,
} from "./i18n-checks";

// `bun scripts/check-i18n.ts`: key parity, placeholder parity and Handbook
// wording for lib/i18n/{en,vi}.json. See scripts/i18n-checks.ts.

const root = process.cwd();
const read = <T>(file: string): T =>
  JSON.parse(fs.readFileSync(path.join(root, file), "utf-8")) as T;

const result = checkDictionaries(
  {
    en: read<Dictionary>("lib/i18n/en.json"),
    vi: read<Dictionary>("lib/i18n/vi.json"),
  },
  read<AllowlistEntry[]>("scripts/i18n-copy-allowlist.json"),
);

const format = (p: Problem) =>
  `  [${p.rule}] ${p.locale ? `${p.locale}.json ` : ""}${p.key}\n    ${p.message}`;

for (const warning of result.warnings) console.warn(`⚠️ ${format(warning)}`);

if (result.errors.length > 0) {
  console.error(`❌ ${result.errors.length} i18n problem(s):\n`);
  for (const error of result.errors) console.error(`${format(error)}\n`);
  console.error(
    "A reviewed exception to a wording rule goes in scripts/i18n-copy-allowlist.json with its reason.",
  );
  process.exit(1);
}

console.log("✅ i18n keys, placeholders and Handbook wording are clean");
