import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

// ---------------------------------------------------------------------------
// FundLok conventions, enforced here instead of described in AGENTS.md and the
// fundlok-frontend / fundlok-domain skills. Each message carries the why and
// the fix, so the docs only have to say that the rule exists.
//
// A legitimate exception gets an inline disable WITH the reason:
//   // eslint-disable-next-line no-restricted-syntax -- QR code needs a light quiet zone
// ---------------------------------------------------------------------------

const SOURCE = ["{app,components,hooks,lib,providers,services}/**/*.{ts,tsx}"];
// Components and route UI. Route handlers and colocated hooks (use-*.ts) are
// data-layer code and may talk to services.
const UI = ["{app,components,providers}/**/*.{ts,tsx}"];
const DASHBOARD = ["app/*/dashboard/**/*.{ts,tsx}"];
const TESTS = ["**/*.test.{ts,tsx}", "lib/i18n/test-translator.ts"];
const UI_DATA_LAYER = ["app/**/route.ts", "**/use-*.ts"];

// --- no-restricted-syntax selectors --------------------------------------

const DATE_FORMAT = {
  selector:
    "CallExpression[callee.property.name=/^toLocale(Date|Time)String$/]",
  message:
    "Format dates with formatDate / formatDateTime from @/lib/format-date, passing `locale` from useTranslations() (vi → DD/MM/YYYY, en → MM/DD/YYYY). toLocaleDateString follows the browser, not the app language.",
};

const QUERY_KEY = {
  selector:
    "Property[key.name='queryKey'] > ArrayExpression:not([elements.0.argument.object.name=/Keys$/], [elements.0.argument.callee.object.name=/Keys$/])",
  message:
    "Build query keys from the domain's *Keys factory in hooks/ (projectKeys.mine(), or [...projectKeys.all, 'x']) so every cache invalidation targets the same key.",
};

const SURFACE_CLASSES =
  "/(^|\\s)(bg-white|bg-black|text-black|bg-\\[#[0-9a-fA-F]{3,8}\\])(\\s|$)/";
const SURFACE_MESSAGE =
  "Hardcoded white/black/hex colours ignore dark mode (bg-white stays white and its text vanishes). Use theme tokens: bg-card text-card-foreground, bg-background, bg-muted/30, text-foreground, text-muted-foreground; bg-primary text-primary-foreground for an emphasis pill or selected chip (never bg-black text-white). Status tints such as bg-emerald-500/10 are fine. If the colour must not follow the theme (QR quiet zone, camera viewfinder, device mockup, brand dark ground), disable this line with the reason.";
const HARDCODED_SURFACE = [
  { selector: `Literal[value=${SURFACE_CLASSES}]`, message: SURFACE_MESSAGE },
  {
    selector: `TemplateElement[value.raw=${SURFACE_CLASSES}]`,
    message: SURFACE_MESSAGE,
  },
];

// Wording the FundLok Handbook (fundlok-domain skill) never allows on any
// surface. Copy belongs in lib/i18n/{en,vi}.json, where `bun run i18n:check`
// applies the full, negation-aware list; this catches inline strings.
const BANNED_COPY =
  "/chấm điểm|credit scor(e|ing)|risk-free|escrow|custodial|nạp tiền|rút tiền|ký quỹ/i";
const COPY_MESSAGE =
  'Handbook-controlled wording: no rating language (say "điểm doanh nghiệp và lãi suất tham khảo"), no risk-free or promised returns, no custody model (FundLok never holds customer money: investors pay the SME\'s own bank account, the SME repays each investor directly). Put user-facing copy in lib/i18n/{en,vi}.json, where `bun run i18n:check` reviews it.';
const COPY = [
  { selector: `Literal[value=${BANNED_COPY}]`, message: COPY_MESSAGE },
  {
    selector: `TemplateElement[value.raw=${BANNED_COPY}]`,
    message: COPY_MESSAGE,
  },
  { selector: `JSXText[value=${BANNED_COPY}]`, message: COPY_MESSAGE },
];

const FETCH_IN_UI = {
  selector: "CallExpression[callee.name='fetch']",
  message:
    "Components don't fetch. Data flows lib/endpoints.ts (path) → services/<domain>.service.ts (apiClient call + types) → hooks/use-<domain>.ts (React Query) → component.",
};

const REACT_QUERY_IN_UI = {
  selector:
    "CallExpression[callee.name=/^use(Query|Queries|InfiniteQuery|SuspenseQuery|SuspenseInfiniteQuery|Mutation)$/]",
  message:
    "useQuery/useMutation live in hooks/use-<domain>.ts (keyed by a *Keys factory, error type ApiError from @/lib/types; mutations seed or invalidate the cache in onSuccess). Components call those hooks. Local UI state (wizard step, staged File, dialog open) is useState + Context, not React Query.",
};

const DASHBOARD_HOVER = {
  selector:
    "Literal[value=/(^|\\s)(hover:bg-accent|hover:bg-card|hover:text-zinc-950)(\\s|$)/]",
  message:
    "Dashboard controls hover to a neutral fill: CONTROL_HOVER (no selected state), CONTROL_IDLE (idle half of a selectable control) or CONTROL_ICON_IDLE from @/lib/ui-tokens. --accent is the emerald brand colour in light mode, so hover:bg-accent paints a button green; outline/ghost Buttons need the override because their variants ship hover:bg-accent.",
};

const BASE_SELECTORS = [DATE_FORMAT, QUERY_KEY, ...HARDCODED_SURFACE, ...COPY];
const UI_SELECTORS = [...BASE_SELECTORS, FETCH_IN_UI, REACT_QUERY_IN_UI];
const DASHBOARD_SELECTORS = [...UI_SELECTORS, DASHBOARD_HOVER];

// --- import restrictions ---------------------------------------------------

const STATE_LIBRARIES = [
  "zustand",
  "redux",
  "@reduxjs/toolkit",
  "jotai",
  "valtio",
  "mobx",
].map((name) => ({
  name,
  message:
    "Server state is React Query (hooks/use-*.ts); local UI state is useState + a Context provider once several sub-components share it (reference: app/dashboard/_components/loan-application/).",
}));

const INDUSTRY_THEME = {
  regex: "sme-dashboard-config$",
  importNames: ["getIndustryTheme"],
  message:
    "Use getIndustryChrome(industry, tier) and declare the tier: 'hero' (one entity owns the screen: tinted surface), 'list' (one row among many: neutral bg-card + coloured icon, pill and 2px rail), 'inline' (icon/text colour only). Lists need a constant background so rows can be compared.",
};

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    rules: {
      // Derive with useMemo; use effects only for sync with the outside world
      // and cleanup (see DocumentPreviewDialog.tsx for the object-URL pattern).
      "react-hooks/set-state-in-effect": "error",
      "react-hooks/static-components": "warn",
    },
  },
  {
    files: SOURCE,
    ignores: TESTS,
    rules: {
      "no-restricted-syntax": ["error", ...BASE_SELECTORS],
      "no-restricted-imports": [
        "error",
        { paths: STATE_LIBRARIES, patterns: [INDUSTRY_THEME] },
      ],
    },
  },
  {
    files: ["services/**/*.ts"],
    ignores: TESTS,
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: [
            ...STATE_LIBRARIES,
            ...["react", "@tanstack/react-query"].map((name) => ({
              name,
              message:
                "Services are the pure data layer: endpoints + apiClient calls + request/response types, no React. Wrap them in hooks/use-<domain>.ts.",
            })),
          ],
        },
      ],
    },
  },
  {
    files: UI,
    ignores: [...TESTS, ...UI_DATA_LAYER],
    rules: {
      "no-restricted-syntax": ["error", ...UI_SELECTORS],
      "@typescript-eslint/no-restricted-imports": [
        "error",
        {
          paths: ["@/lib/api-client", "axios"].map((name) => ({
            name,
            message:
              "Components never call the API directly: add the call to services/<domain>.service.ts and wrap it in a hooks/use-<domain>.ts hook.",
          })),
          // Services also export shared types, limits and pure validators,
          // which components may import; only the API objects are off limits.
          patterns: [
            {
              group: ["@/services/*"],
              importNamePattern: "Service$",
              message:
                "Components call hooks, not service objects. Wrap the call in a useQuery/useMutation in hooks/use-<domain>.ts and use that.",
            },
          ],
        },
      ],
    },
  },
  {
    files: DASHBOARD,
    ignores: [...TESTS, ...UI_DATA_LAYER],
    rules: {
      "no-restricted-syntax": ["error", ...DASHBOARD_SELECTORS],
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    // Any alternate Next.js dist dirs (e.g., .next-e2e, .next-perf)
    ".next-*/**",
    // Playwright traces, videos and reports.
    "e2e/.artifacts/**",
    "playwright-report/**",
    "blob-report/**",
    "test-results/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    ".claude/**",
    ".agents/**",
    "vbsec-reports/**",
    ".vbsec-tmp/**",
    // Separate package with its own tsconfig-less Workers runtime.
    "party/**",
    // Vendored third-party packages.
    "vendor/**",
    "node_modules/**",
  ]),
]);

export default eslintConfig;
