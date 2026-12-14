---
name: fundlok-frontend
description: >-
  FundLok frontend conventions and data flow for this Next.js 16 repo: the
  endpoints → services → React Query hooks → components data pipeline, the
  /api proxy + httpOnly-cookie auth model, when to use Context vs React Query,
  i18n with en.json/vi.json, shadcn/ui + Tailwind theme tokens (dark-mode
  safe), framer-motion patterns, and the auth/proxy role flow. Use this
  skill BEFORE writing or editing any frontend code in this repo — adding a
  feature, calling an API, creating a component, wiring state, adding strings,
  styling, or touching auth/routing — even when the user doesn't name a
  pattern. Follow it so new code matches existing structure instead of
  reinventing conventions.
---

# FundLok Frontend Conventions

This is a **Next.js 16 (App Router)** frontend for FundLok — an SME funding /
private-credit platform. It talks to a separate FastAPI backend.

> ⚠️ **This is not the Next.js in your training data.** Before using a
> Next-specific API you're unsure about, read the relevant guide under
> `node_modules/next/dist/docs/` and heed deprecation notices (e.g. the
> `middleware` file convention is now `proxy`; this repo uses `proxy.ts`).

## Enforced by checks

`npx eslint`, `bun run i18n:check` and `npx tsc --noEmit` enforce the
mechanical rules, and each error message explains the rule and the fix:
components never import `apiClient`/`axios`/service objects, call `fetch`, or
call `useQuery`/`useMutation` directly; query keys come from a `*Keys` factory;
services stay free of React; no Zustand/Redux; no hardcoded `bg-white` /
`text-black` / `bg-black` / hex surfaces; dashboard hovers use the
`CONTROL_*` tokens; dates go through `formatDate`; industry colour goes through
`getIndustryChrome`; no `setState` inside `useEffect`; `en.json` and `vi.json`
have the same keys and `{placeholders}`. Run them before you finish; a
deliberate exception gets `// eslint-disable-next-line <rule> -- <reason>`.

The rest of this skill is what a check cannot judge.

## The data flow

Every server interaction flows through the same four layers. Add new calls by
extending each layer in order — never skip one.

```
lib/endpoints.ts        →  URL path constants (grouped: AUTH_ENDPOINTS, …)
services/*.service.ts   →  apiClient calls + request/response TYPES (pure data layer)
hooks/use-*.ts          →  React Query useQuery/useMutation wrappers + query keys
app/**/_components/*     →  UI consumes the hooks (never calls services directly)
```

```ts
// lib/endpoints.ts — path constants grouped by domain, functions for params
export const FILES_ENDPOINTS = {
  commit: (id: string) => `/files/${id}/commit`,
} as const;

// services/auth.service.ts — no React; shared types (User, UserRole…),
// limits and pure validators live here too and may be imported anywhere
export const authenticationService = {
  login(payload: LoginPayload) {
    return apiClient.post<User>(AUTH_ENDPOINTS.login, payload);
  },
};

// hooks/use-projects.ts — every domain exports a <domain>Keys factory
export const projectKeys = {
  all: ["projects"] as const,
  mine: () => [...projectKeys.all, "mine"] as const,
};

export function useMyProjects(enabled = true) {
  return useQuery<Project[], ApiError>({
    queryKey: projectKeys.mine(),
    queryFn: () => projectsService.getMyProjects(),
    staleTime: 2 * 60 * 1000,
    retry: false,
    enabled,
  });
}

export function useSelectRole() {
  const queryClient = useQueryClient();
  return useMutation<User, ApiError, SelectableRole>({
    mutationFn: (role) => usersService.selectRole(role),
    onSuccess: (user) => queryClient.setQueryData(authKeys.currentUser(), user),
  });
}
```

The global client config lives in `lib/query-client.ts` (staleTime 60s, retry
1, no refetch-on-focus); the provider is `providers/query-provider.tsx`.

## API client, proxy & auth model

- `lib/api-client.ts` is an axios wrapper with `withCredentials: true`. Base
  URL is `/api` (see `lib/endpoints.ts`).
- `next.config` rewrites `/api/:path*` → the FastAPI origin
  (`API_URL`, default `http://127.0.0.1:8000`). The browser only
  ever talks to same-origin `localhost:3000`, so **httpOnly auth cookies are
  sent automatically** — there is no token handling in the frontend.
- Login/OAuth/refresh/logout all rely on the backend setting/clearing cookies.
  The canonical user comes from `GET /users/me` (`useCurrentUser`).

## State management: server vs local

**This is the most important architectural rule, and no linter can see it.**

- **Server state → React Query.** Anything fetched from or written to the
  backend (user, projects, uploads, admin data) lives in React Query. Never
  copy server data into `useState`.
- **Local/ephemeral UI state → `useState` + React Context.** Wizard step,
  staged `File` objects not yet uploaded, dialog open/closed, form drafts.
  This never round-trips to the server, so React Query is the **wrong** tool.

### Sharing local state without prop-drilling → Context provider

When a feature splits into many sub-components that all need the same local
state (or you're threading a prop through 3+ layers), create a Context provider.
Reference implementation: `app/dashboard/_components/loan-application/`.

```tsx
// LoanApplicationContext.tsx — runs the state hook ONCE, exposes everything
const Ctx = createContext<Value | null>(null);
export function useLoanApplicationContext() {
  const v = useContext(Ctx);
  if (!v) throw new Error("must be used within LoanApplicationProvider");
  return v;
}
export function LoanApplicationProvider({ /* inputs */ children }) {
  const state = useLoanApplication(/* … */); // the hook with all logic
  const value = {
    ...state /* presentation: locale, theme, t, derived flags */,
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
```

- The orchestrator component renders `<Provider><Wizard/></Provider>`; a
  component **cannot** consume a context it provides in the same render, so the
  consumer must be a child.
- Children call `useXContext()` and receive **no** state props — only
  per-instance identifiers (e.g. a `docKey`, a `label`).
- Keep the heavy logic in a plain hook (`useLoanApplication.ts`); the provider
  just distributes it. This keeps the hook independently testable.

## Component organization

- Route-scoped components live in `app/<route>/_components/` (the `_` keeps
  them out of routing). Mirror an existing feature's layout; don't invent a new
  folder or naming scheme.
- A `page.tsx` server wrapper (metadata) renders a `*-client.tsx` client
  component when interactivity is needed (see `app/select-role/`).
- **Split large components.** A monolith becomes an **orchestrator** + a
  subfolder of logical sub-components. Pattern:
  `app/dashboard/_components/loan-application/` = `LoanApplicationUpload` (thin
  orchestrator) + `StepIndicator`, `UploadField`, `ReviewStep`, `ReviewRow`,
  `DocumentInfoPanel`, the context, the hook, and the preview dialog. Per-step
  layout composition stays in the orchestrator; reusable pieces are their own
  files.
- Shared config (themes, etc.) stays at the `_components/` level and is
  imported via `../` from the subfolder.

## i18n — `lib/i18n/`

- `const { t, locale } = useTranslations();` Keys are dot-paths:
  `t("dashboard.sme.reviewTitle")`.
- Placeholders use `{name}`, filled with `.replace()` at the call site:
  ```tsx
  t("dashboard.sme.sendProgress")
    .replace("{done}", String(done))
    .replace("{total}", String(total));
  ```
- Reuse existing keys where one fits; group new keys under the relevant
  namespace (`auth`, `dashboard.sme`, `common`, …). `locale === "vi"` inline
  ternaries are acceptable for one-off labels but prefer real keys — inline
  copy skips the `i18n:check` wording review.

## Styling — shadcn/ui + Tailwind theme tokens

- UI primitives come from `components/ui/*` (shadcn). Compose classNames with
  `cn()` from `@/lib/utils`.
- Theme tokens: surfaces `bg-card text-card-foreground`, `bg-background`,
  `bg-muted/30`; text `text-foreground`, `text-muted-foreground`; brand
  `bg-primary text-primary-foreground`, `border-border`; `text-destructive`.
  Emerald/amber tints (`bg-emerald-500/10`, `text-amber-600`) are fine for
  status.
- On dashboards, outline/ghost `Button`s inherit `hover:bg-accent` (emerald in
  light mode) from their cva variants; add `CONTROL_HOVER` from
  `@/lib/ui-tokens` explicitly. The linter only sees classes you write.

### Color & identity

Industry colour is an *identity* signal; `getIndustryChrome(industry, tier)` in
`app/dashboard/_components/sme-dashboard-config.ts` returns only the classes
legal at the tier you declare (`hero` / `list` / `inline`). A list exists so
rows can be **compared**, which needs a constant background: five differently
tinted cards read as five different apps (that was shipped and reverted on the
investor projects list).

**One meaning per color channel.** Industry hue = industry, and nothing else
(don't accent an unrelated date with it). Status = `primary` / `muted` /
`destructive` tokens. Emerald = brand actions. If a reader has to ask what a
color means, it's carrying two jobs.

## Animation — framer-motion

- `framer-motion` is the standard. Common patterns: container/item variants
  with `staggerChildren` for entrances; `AnimatePresence mode="wait"` keyed by
  step/mode for transitions; `whileHover`/`whileTap` springs on cards;
  decorative `animate` loops with `repeat: Infinity` for ambient motion.
- Keep decorative layers `aria-hidden`, `pointer-events-none`, and clipped with
  `overflow-hidden`; put real content above on `z-10`.

## Auth & routing

- `proxy.ts` (Next 16's replacement for `middleware`) reads the session by
  calling `/users/me` with the forwarded cookie, then gates routes. Order
  matters: **email-verification gate → phone-verification gate → consent gate
  → role-selection gate → role-based landing.** Keep new gates ordered so they
  don't ping-pong (an unverified, roleless user must land on `/verify-email`,
  not bounce between it and `/select-role`). The phone gate routes on the
  backend's `phone_verification_required` flag from `/users/me` (every SME and
  investor without a verified phone, accounts from before the gate included;
  never staff); `/verify-phone` sends a Zalo ZBS one-time code and the backend
  refuses a role until it is verified.
- **Role flow:** users register **without** a role. After login, a user with
  no `role` is sent to `/select-role` (SME vs Investor) which calls
  `PATCH /users/me/role`. `User.role` is therefore optional (`role?: UserRole | null`).
  `SelectableRole = 'SME' | 'INVESTOR'` (admins are backend-assigned). SMEs land
  on `/project-application`, investors on `/dashboard`, admins on `/admin`.

## Forms & submission gotcha

For multi-step wizards, don't rely on the `<form onSubmit>` for the final
action — a stray Enter key or button can fire it from an earlier step. Make the
form `onSubmit` a no-op (`e.preventDefault()`) and trigger the real action from
an explicit `type="button"` `onClick`. The Send/Submit button is the only thing
that should perform the irreversible action, and it should live only on the
final step.

## Dev gotcha

After large hook/return-shape edits, Fast Refresh can serve stale modules and
the running app behaves like old code. If behavior contradicts the source,
restart cleanly: stop `next dev`, `rm -rf .next/dev .next/cache`, `npm run dev`,
hard-refresh.
