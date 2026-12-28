import type {
  AssistantEvent,
  AssistantPage,
  AssistantTurn,
  ClaudeBudgetState,
  EmailProposalBody,
} from "@/services/admin-assistant.service";

// Pure helpers for "Ask FundLok" (backend docs/specs/admin/admin-assistant.md):
// the event-stream parser, the page a question is asked from, the hand-off of
// an email draft to the composer, and the small markdown the answers use.

// --------------------------------------------------------------------------
// Server-sent events
// --------------------------------------------------------------------------

const EVENTS = new Set(["status", "text", "final", "error"]);

/**
 * Feeds `onEvent` one parsed event per `event:`/`data:` block. Chunks may split
 * a block anywhere; `: keep-alive` comments and unknown events are skipped.
 */
export function createSseParser<
  Event extends { event: string; data: unknown } = AssistantEvent,
>(onEvent: (event: Event) => void, events: ReadonlySet<string> = EVENTS) {
  let buffer = "";

  const emit = (block: string) => {
    let name = "message";
    const data: string[] = [];
    for (const line of block.split("\n")) {
      if (!line || line.startsWith(":")) continue;
      const colon = line.indexOf(":");
      const field = colon === -1 ? line : line.slice(0, colon);
      const value = colon === -1 ? "" : line.slice(colon + 1).replace(/^ /, "");
      if (field === "event") name = value;
      else if (field === "data") data.push(value);
    }
    if (!events.has(name) || data.length === 0) return;
    try {
      onEvent({
        event: name,
        data: JSON.parse(data.join("\n")),
      } as Event);
    } catch {
      // A malformed block is dropped; the stream's `final` or `error` decides.
    }
  };

  // A CR at the end of a chunk may be the first half of a CRLF split across
  // two chunks: it is held until the next chunk says which.
  let pendingCr = false;

  return {
    push(chunk: string) {
      let text = (pendingCr ? "\r" : "") + chunk;
      pendingCr = text.endsWith("\r");
      if (pendingCr) text = text.slice(0, -1);
      buffer += text.replace(/\r\n?/g, "\n");
      let end = buffer.indexOf("\n\n");
      while (end !== -1) {
        emit(buffer.slice(0, end));
        buffer = buffer.slice(end + 2);
        end = buffer.indexOf("\n\n");
      }
    },
    flush() {
      if (pendingCr) buffer += "\n";
      pendingCr = false;
      if (buffer.trim()) emit(buffer);
      buffer = "";
    },
  };
}

// --------------------------------------------------------------------------
// Where the admin is
// --------------------------------------------------------------------------

const PAGE_BY_SEGMENT: Record<string, AssistantPage> = {
  "": "overview",
  projects: "projects",
  bd: "bd",
  users: "users",
  "kyc-reviews": "kyc",
  "bank-accounts": "bank-accounts",
  transactions: "transactions",
  rates: "rates",
  "rate-inquiries": "rates",
  blog: "blog",
  email: "email",
  referrals: "referrals",
  system: "system",
  "audit-logs": "audit-logs",
  security: "security",
  "lok-bot-chats": "lok-bot-chats",
};

/** The admin screen a pathname belongs to: "/admin/blog/123" → "blog". */
export function assistantPageFor(pathname: string | null): AssistantPage {
  const segment = (pathname ?? "").replace(/^\/admin\/?/, "").split(/[/?#]/)[0];
  return PAGE_BY_SEGMENT[segment] ?? "overview";
}

/**
 * Whether an href from an answer may be followed: an admin screen of this
 * app, never another site or a scheme.
 */
export function isAdminHref(href: string): boolean {
  return (
    /^\/admin(?:[/?#]|$)/.test(href) &&
    !href.includes("//") &&
    !href.includes("\\")
  );
}

const OPEN_POST =
  /^\/admin\/blog\/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})(?:[/?#]|$)/i;

/** The post open in the blog editor, or null on any other screen. */
export function openPostId(pathname: string | null): string | null {
  return OPEN_POST.exec(pathname ?? "")?.[1] ?? null;
}

// --------------------------------------------------------------------------
// The cards that act on something
// --------------------------------------------------------------------------

/** The action cards this build can show (ProposalCard renders each one). */
const ACTION_CARDS: readonly string[] = [
  "call_log",
  "bd_action",
  "email_name_check",
  "blog_publish",
  "blog_unpublish",
  // Offered only while the backend's ADMIN_ASSISTANT_SUSPEND_CARD is on.
  "account_suspend",
];

/**
 * The cards to ask for: what the backend offers and this build can show.
 * Undefined for a backend without them, which refuses the field.
 */
export function cardsToOffer(
  offered: string[] | undefined,
): string[] | undefined {
  return offered?.filter((card) => ACTION_CARDS.includes(card));
}

// --------------------------------------------------------------------------
// The attached account
// --------------------------------------------------------------------------

/**
 * How Claude names an account: the first six hex digits of its id, as the
 * backend's `person_ref` writes them. Shown beside the name so the admin can
 * tell who "#a1b2c3" in an answer is.
 */
export function accountReference(id: string): string {
  return `#${id.replaceAll("-", "").slice(0, 6).toLowerCase()}`;
}

/** The starter questions for an attached account, by its role. */
export function accountQuestionKeys(
  role: string | null,
  cards: string[] = [],
): string[] {
  const first =
    role === "INVESTOR" ? ["invest"] : role === "SME" ? ["apply"] : [];
  const last = cards.includes("call_log") ? ["callBack"] : [];
  return [...first, "missing", "waiting", ...last].map(
    (key) => `admin.assistant.account.questions.${key}`,
  );
}

// --------------------------------------------------------------------------
// The conversation sent back with each message
// --------------------------------------------------------------------------

export const HISTORY_TURNS = 8;
export const HISTORY_TEXT_MAX = 4000;

/** The last turns, each cut to what the backend accepts. */
export function historyFor(turns: AssistantTurn[]): AssistantTurn[] {
  return turns
    .filter((turn) => turn.text.trim())
    .slice(-HISTORY_TURNS)
    .map((turn) => ({
      role: turn.role,
      text: turn.text.slice(0, HISTORY_TEXT_MAX),
    }));
}

// --------------------------------------------------------------------------
// The model and the budget
// --------------------------------------------------------------------------

export const MODEL_STORAGE_KEY = "fundlok.assistant.model";

/** The remembered model if it is still offered, else the default one. */
export function pickModel(
  models: { id: string; default: boolean }[],
  remembered: string | null,
): string | null {
  if (remembered && models.some((m) => m.id === remembered)) return remembered;
  return models.find((m) => m.default)?.id ?? models[0]?.id ?? null;
}

/** Status colours for the budget bar; they read on both themes. */
export function budgetTone(state: ClaudeBudgetState): {
  bar: string;
  text: string;
} {
  switch (state) {
    case "warning":
      return {
        bar: "bg-amber-500",
        text: "text-amber-600 dark:text-amber-400",
      };
    case "exhausted":
    case "off":
      return { bar: "bg-destructive", text: "text-destructive" };
    default:
      return { bar: "bg-emerald-500", text: "text-muted-foreground" };
  }
}

export function formatUsd(value: number): string {
  return `US$${value.toFixed(2)}`;
}

// --------------------------------------------------------------------------
// Email draft → composer
// --------------------------------------------------------------------------

export const EMAIL_HANDOFF_KEY = "fundlok.assistant.email-draft";
// Fired after a draft is parked, for a composer that is already on screen.
export const EMAIL_HANDOFF_EVENT = "fundlok:assistant-email-draft";
// A hand-off older than this is from a tab left open, not from a click.
const EMAIL_HANDOFF_MAX_AGE_MS = 10 * 60 * 1000;

/** Parks the confirmed draft for the composer on /admin/email. */
export function storeEmailHandoff(body: EmailProposalBody, now = Date.now()) {
  window.sessionStorage.setItem(
    EMAIL_HANDOFF_KEY,
    JSON.stringify({ stored_at: now, body }),
  );
}

/** The parked draft, once: reading it removes it. */
export function takeEmailHandoff(now = Date.now()): EmailProposalBody | null {
  let raw: string | null;
  try {
    raw = window.sessionStorage.getItem(EMAIL_HANDOFF_KEY);
    window.sessionStorage.removeItem(EMAIL_HANDOFF_KEY);
  } catch {
    return null;
  }
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as {
      stored_at?: number;
      body?: EmailProposalBody;
    };
    const body = parsed.body;
    if (
      typeof parsed.stored_at !== "number" ||
      now - parsed.stored_at > EMAIL_HANDOFF_MAX_AGE_MS ||
      !body?.draft ||
      typeof body.draft.subject !== "string" ||
      typeof body.draft.body_html !== "string" ||
      !body.audience
    ) {
      return null;
    }
    return body;
  } catch {
    return null;
  }
}

/** Whether the audience narrows the user list at all; "everyone" does not. */
export function audienceIsFiltered(
  audience: EmailProposalBody["audience"],
): boolean {
  return Boolean(
    audience.role ||
    audience.fundlok_only ||
    audience.created_from ||
    audience.created_to ||
    audience.name_check,
  );
}

// --------------------------------------------------------------------------
// Markdown, the small part the answers use
// --------------------------------------------------------------------------

export type Inline =
  | { type: "text"; text: string }
  | { type: "strong"; text: string }
  | { type: "em"; text: string }
  | { type: "code"; text: string }
  | { type: "link"; text: string; href: string };

export type Block =
  | { type: "heading"; inline: Inline[] }
  | { type: "paragraph"; inline: Inline[] }
  | { type: "list"; ordered: boolean; items: Inline[][] }
  | { type: "table"; header: Inline[][]; rows: Inline[][][] };

const INLINE =
  /(\*\*([^*]+)\*\*|`([^`]+)`|\[([^\]]+)\]\(([^)\s]+)\)|\*([^*\s][^*]*)\*|_([^_\s][^_]*)_)/g;

export function parseInline(text: string): Inline[] {
  const out: Inline[] = [];
  let last = 0;
  for (const match of text.matchAll(INLINE)) {
    const index = match.index ?? 0;
    if (index > last) out.push({ type: "text", text: text.slice(last, index) });
    if (match[2] !== undefined) out.push({ type: "strong", text: match[2] });
    else if (match[3] !== undefined) out.push({ type: "code", text: match[3] });
    else if (match[4] !== undefined)
      out.push({ type: "link", text: match[4], href: match[5] });
    else out.push({ type: "em", text: match[6] ?? match[7] });
    last = index + match[0].length;
  }
  if (last < text.length) out.push({ type: "text", text: text.slice(last) });
  return out;
}

const BULLET = /^\s*[-*•]\s+(.*)$/;
const NUMBERED = /^\s*\d+[.)]\s+(.*)$/;
const HEADING = /^\s*#{1,6}\s+(.*)$/;
const TABLE_RULE = /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/;

function cells(line: string): Inline[][] {
  return line
    .trim()
    .replace(/^\|/, "")
    .replace(/\|$/, "")
    .split("|")
    .map((cell) => parseInline(cell.trim()));
}

/** Headings, paragraphs, bullet and numbered lists, pipe tables; no HTML. */
export function parseMarkdown(source: string): Block[] {
  const lines = source.replace(/\r\n?/g, "\n").split("\n");
  const blocks: Block[] = [];
  let paragraph: string[] = [];

  const endParagraph = () => {
    if (paragraph.length) {
      blocks.push({
        type: "paragraph",
        inline: parseInline(paragraph.join(" ")),
      });
      paragraph = [];
    }
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!line.trim()) {
      endParagraph();
      continue;
    }
    const heading = HEADING.exec(line);
    if (heading) {
      endParagraph();
      blocks.push({ type: "heading", inline: parseInline(heading[1]) });
      continue;
    }
    if (line.includes("|") && TABLE_RULE.test(lines[i + 1] ?? "")) {
      endParagraph();
      const header = cells(line);
      const rows: Inline[][][] = [];
      i += 2;
      while (i < lines.length && lines[i].includes("|") && lines[i].trim()) {
        rows.push(cells(lines[i]));
        i++;
      }
      i--;
      blocks.push({ type: "table", header, rows });
      continue;
    }
    const bullet = BULLET.exec(line);
    const numbered = bullet ? null : NUMBERED.exec(line);
    if (bullet || numbered) {
      endParagraph();
      const ordered = Boolean(numbered);
      const items: Inline[][] = [];
      const pattern = ordered ? NUMBERED : BULLET;
      while (i < lines.length) {
        const item = pattern.exec(lines[i]);
        if (!item) break;
        items.push(parseInline(item[1]));
        i++;
      }
      i--;
      blocks.push({ type: "list", ordered, items });
      continue;
    }
    paragraph.push(line.trim());
  }
  endParagraph();
  return blocks;
}
