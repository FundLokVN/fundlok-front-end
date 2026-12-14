<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Follow this repo's conventions and the handbook

Before writing or editing frontend code (a feature, an API call, a component,
state, i18n strings, styling, auth/routing) consult **`fundlok-frontend`**
(`.claude/skills/fundlok-frontend/SKILL.md`). Before writing user-facing copy,
or any screen that shows a rate, score, return, risk level, fee, repayment
schedule or fund custody, consult **`fundlok-domain`**
(`.claude/skills/fundlok-domain/SKILL.md`), the FundLok Handbook v3.
`fundlok-frontend` governs **how** the code is written; `fundlok-domain`
governs **what it may say**. Both apply.

**Checks enforce the mechanical rules, and each error says how to fix it.** All
three must be clean before you finish:

- `npx eslint <changed files>`: the endpoints → services → hooks → components
  data flow, `*Keys` query keys, theme tokens instead of hardcoded colours,
  dashboard hover tokens, `formatDate`, `getIndustryChrome`, Handbook-banned
  phrases in inline strings, no `setState` in effects.
- `bun run i18n:check`: `en.json`/`vi.json` key and placeholder parity, and
  Handbook wording in both languages.
- `npx tsc --noEmit`.

A deliberate exception gets an inline `eslint-disable-next-line <rule> --
<reason>`, or an entry with its reason in `scripts/i18n-copy-allowlist.json`.

No check catches these:

- **Server data lives in React Query**, never copied into `useState`. Local UI
  state (wizard step, staged file, dialog) is `useState`, shared through a
  Context provider once several sub-components need it (see
  `app/dashboard/_components/loan-application/`).
- **Auth:** httpOnly cookies via the `/api` proxy (no frontend tokens); users
  pick a role at `/select-role` after login (`role` is optional on `User`).
- **Returns are targets, ranges and scenarios**, never a bare point figure, and
  the investor bears the loss.
- **Never imply we are a bank or a licensed lender**, and never discuss our
  regulatory framework externally.
- **Investor listings must show** the score, the verified revenue behind it, how
  fresh that data is, the fees, concentration risks, the data gaps, the
  **backstop date**, and that the investor bears the loss.

## Workflow skills available

Beyond `fundlok-frontend` (repo conventions) and `fundlok-domain` (handbook
rules), `.claude/skills/` also holds a set
of general **engineering-workflow** skills vendored from
[addyosmani/agent-skills](https://github.com/addyosmani/agent-skills) — process
guidance for the whole lifecycle. Reach for the relevant one when the task fits;
notably:

- Building/changing UI → `frontend-ui-engineering`
- Implementing logic or fixing a bug → `test-driven-development`,
  `incremental-implementation`
- Before merging / checking CI → `ci-check-and-fix`, `code-review-and-quality`,
  `code-simplification`, `security-and-hardening`
- Debugging → `debugging-and-error-recovery`
- Planning a larger change → `spec-driven-development`,
  `planning-and-task-breakdown`

`fundlok-frontend` and `fundlok-domain` always win; these cover **how to
work**. See
`.claude/skills/VENDORED.md` for the full list and provenance.

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
