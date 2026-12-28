import { confirming } from "@/lib/assistant-proposal";
import { apiClient, retryAfterSeconds } from "@/lib/api-client";
import { ADMIN_ASSISTANT_ENDPOINTS, API_URL } from "@/lib/endpoints";
import { createSseParser } from "@/lib/admin-assistant";
import type { ApiError } from "@/lib/types";
import type {
  AdminUserStatus,
  BdCallOutcome,
  NameCheckFilter,
} from "@/services/admin.service";
import type { BlogLocale } from "@/lib/blog/types";
import type { BlogPostUpdatePayload } from "@/services/admin-blog.service";
import type {
  EmailAssistantDraft,
  EmailTemplate,
  SignupRoleFilter,
} from "@/services/admin-email.service";

// "Ask FundLok" (backend docs/specs/admin/admin-assistant.md §4).

/** The admin screen a question is asked from; it steers the starter questions. */
export type AssistantPage =
  | "overview"
  | "projects"
  | "bd"
  | "users"
  | "kyc"
  | "bank-accounts"
  | "transactions"
  | "rates"
  | "blog"
  | "email"
  | "referrals"
  | "system"
  | "audit-logs"
  | "security"
  | "lok-bot-chats";

export type AssistantLanguage = "vi" | "en";

export interface AssistantModel {
  id: string;
  label: string;
  default: boolean;
  input_usd_per_mtok: number;
  output_usd_per_mtok: number;
}

export type ClaudeBudgetState = "ok" | "warning" | "exhausted" | "off";

/** The month's Claude spend, every assistant together, in US dollars. */
export interface ClaudeBudget {
  month: string;
  budget_usd: number;
  spent_usd: number;
  remaining_usd: number;
  percent_used: number;
  state: ClaudeBudgetState;
  resets_at: string;
  as_of: string;
}

export interface AssistantStatus {
  enabled: boolean;
  suggestions: string[];
  models: AssistantModel[];
  budget: ClaudeBudget | null;
  /**
   * Whether this backend reads `account_id` on a message (§5.4). An older one
   * leaves it out and refuses the field with a 422, so send it only when true.
   */
  account_questions?: boolean;
  /**
   * The cards this backend can prepare that act on something. An older one
   * leaves it out and refuses `cards` and `post_id` with a 422, so send them
   * only when it is there. A kind this build does not know is ignored.
   */
  action_cards?: string[];
}

/** The model Lok Bot answers SMEs and investors with (System settings). */
export interface LokBotModelSetting {
  model: string;
  /** Cheapest first; `default` marks the one used until a change. */
  options: AssistantModel[];
  updated_at: string | null;
  updated_by: string | null;
}

export interface ClaudeUsageBreakdown {
  budget: ClaudeBudget;
  by_feature: { feature: string; spent_usd: number; requests: number }[];
  by_model: {
    model: string;
    spent_usd: number;
    input_tokens: number;
    output_tokens: number;
  }[];
  by_day: { date: string; spent_usd: number }[];
  top_admins: { actor_id: string; name: string; spent_usd: number }[];
}

export type HighlightUnit = "VND" | "count" | "percent" | "days" | "USD";

export interface AssistantHighlight {
  label: string;
  value: number;
  unit: HighlightUnit;
}

export interface AssistantChart {
  kind: "line" | "bar";
  title: string;
  x: string[];
  series: {
    name: string;
    unit: Exclude<HighlightUnit, "USD">;
    values: (number | null)[];
  }[];
}

export interface AssistantLink {
  label: string;
  href: string;
}

export interface AssistantSource {
  tool: string;
  args: Record<string, unknown>;
  as_of: string | null;
}

/** Who an email proposal is for: the composer's own "Add by sign-up date". */
export interface EmailProposalAudience {
  role: SignupRoleFilter | null;
  fundlok_only: boolean;
  created_from: string | null;
  created_to: string | null;
  /** The users table's "Names to check" filter. An older backend omits it. */
  name_check?: NameCheckFilter | null;
}

export interface EmailProposalBody {
  template: EmailTemplate;
  draft: EmailAssistantDraft;
  button_label: string | null;
  audience: EmailProposalAudience;
}

interface ProposalBase {
  id: string;
  title: string;
  summary: string;
  expires_at: string;
}

export interface EmailProposal extends ProposalBase {
  kind: "email_draft";
  preview: {
    audience: string;
    audience_count: number;
    audience_over_limit: boolean;
    composer_limit: number;
    language: AssistantLanguage;
    template: EmailTemplate;
    subject: string;
    heading: string;
    body_text: string;
    button_label: string | null;
    placeholders: string[];
    unverified_numbers: string[];
  };
  confirm: { method: "NAVIGATE"; path: string; body: EmailProposalBody };
}

export interface BlogProposal extends ProposalBase {
  kind: "blog_post_draft";
  preview: {
    locale: AssistantLanguage;
    title: string;
    seo_title: string | null;
    excerpt: string;
    focus_keyword: string;
    secondary_keywords: string[];
    angle: string;
    sections: { heading: string; notes: string }[];
    posts_already_targeting_keyword: { post_id: string; title: string }[];
  };
  confirm: {
    method: "POST";
    path: string;
    body: { title: string };
    follow_up: {
      method: "PUT";
      path: string;
      body: Omit<BlogPostUpdatePayload, "slug" | "version">;
    };
    open: string;
  };
}

/** What an action card is about: the attached account, or one post. */
interface ProposalTarget<Type extends string> {
  type: Type;
  id: string;
  /** "#a1b2c3" for a person: how Claude knows them. */
  ref: string | null;
}

/** Log one BD call with the attached account. The note is typed on the card. */
export interface CallLogProposal extends ProposalBase {
  kind: "call_log";
  target: ProposalTarget<"USER">;
  preview: {
    last_call: { outcome: string; called_at: string } | null;
    calls: number;
    outcome: BdCallOutcome;
    reversible: boolean;
  };
  confirm: { method: "POST"; path: string; body: { outcome: BdCallOutcome } };
}

interface PostStatusProposal extends ProposalBase {
  target: ProposalTarget<"BLOG_POST">;
  confirm: { method: "POST"; path: string; body: { version: number } };
}

interface PostPreview {
  title: string;
  slug: string;
  locale: BlogLocale;
  url: string;
  reversible: boolean;
}

export interface BlogPublishProposal extends PostStatusProposal {
  kind: "blog_publish";
  preview: PostPreview & { published_before: boolean };
}

export interface BlogUnpublishProposal extends PostStatusProposal {
  kind: "blog_unpublish";
  preview: PostPreview & {
    views: number;
    clicks: number;
    impressions: number;
    window_days: number;
    /** The last day Search Console has figures for; null before any sync. */
    search_data_through: string | null;
  };
}

/** Suspend the attached account. The reason is typed on the card. */
export interface AccountSuspendProposal extends ProposalBase {
  kind: "account_suspend";
  target: ProposalTarget<"USER">;
  preview: {
    status_now: string;
    status_after: AdminUserStatus;
    reversible: boolean;
  };
  confirm: {
    method: "PATCH";
    path: string;
    body: { status: AdminUserStatus };
  };
}

export interface BdActionProposal extends ProposalBase {
  kind: "bd_action";
  preview: {
    total?: number;
    split?: number[];
    batch_limit?: number;
    has_more?: boolean;
    previous_date?: string | null;
  };
  confirm: {
    method: "POST";
    path: string;
    body: {
      action: "assign" | "reassign" | "log_call" | "schedule";
      lead_id: string | null;
      batch: {
        staff_ids: string[];
        tier: string | null;
        limit: number;
        plan_digest: string;
      } | null;
      from_owner: string | null;
      outcome: string | null;
      follow_up_on: string | null;
      version: string | null;
    };
  };
}

export type AssistantProposal =
  | BdActionProposal
  | EmailProposal
  | BlogProposal
  | CallLogProposal
  | BlogPublishProposal
  | BlogUnpublishProposal
  | AccountSuspendProposal;

export interface AssistantFinal {
  answer_markdown: string;
  highlights: AssistantHighlight[];
  chart: AssistantChart | null;
  proposals: AssistantProposal[];
  links: AssistantLink[];
  sources: AssistantSource[];
  unverified_numbers: string[];
  /** Words blacked out of the attached images before Claude saw them. */
  masked_in_images?: number;
  partial: boolean;
  model: string;
  cost_usd: number;
  budget: ClaudeBudget;
}

export type AssistantPhase = "thinking" | "tool" | "writing";

export type AssistantEvent =
  | {
      event: "status";
      data: { phase: AssistantPhase; tool: string | null; text: string };
    }
  | { event: "text"; data: { delta: string } }
  | { event: "final"; data: AssistantFinal }
  | { event: "error"; data: { code: string; detail: string } };

export interface AssistantTurn {
  role: "user" | "assistant";
  text: string;
}

export interface AssistantMessageRequest {
  message: string;
  model: string | null;
  language: AssistantLanguage;
  page: AssistantPage;
  history: AssistantTurn[];
  /** Base64, without the data URL prefix. Left out when there are none. */
  images?: string[];
  /**
   * The record id of the one account the admin attached. Never a name, and only
   * when the status says `account_questions`.
   */
  account_id?: string;
  lead_id?: string;
  /**
   * The post open in the editor, so "publish this" has a meaning. This and
   * `cards` only when the status carries `action_cards`.
   */
  post_id?: string;
  /** The cards both this build and the backend know: it prepares no others. */
  cards?: string[];
}

export const ASSISTANT_MESSAGE_MAX = 2000;

// The backend gives up at 90 s; past this the connection itself is stuck.
const STREAM_TIMEOUT_MS = 120_000;

async function refusal(response: Response): Promise<ApiError> {
  let message = response.statusText || "Request failed";
  try {
    const body = (await response.json()) as { detail?: unknown };
    if (typeof body.detail === "string") message = body.detail;
  } catch {
    // Not JSON: keep the status text.
  }
  const code = response.headers.get("x-error-code") ?? undefined;
  const retryAfter = retryAfterSeconds(response.headers.get("retry-after"));
  return {
    message,
    status: response.status,
    ...(code ? { code } : {}),
    ...(retryAfter === undefined ? {} : { retryAfterSeconds: retryAfter }),
  };
}

export const adminAssistantService = {
  // Only the fixed BD confirmation endpoint, never a URL from chat.
  confirmBd(proposal: BdActionProposal) {
    return apiClient.post<{ total: number; action: string }>(
      ADMIN_ASSISTANT_ENDPOINTS.confirmBd,
      proposal.confirm.body,
      confirming(proposal.id),
    );
  },
  status(page: AssistantPage, language: AssistantLanguage) {
    return apiClient.get<AssistantStatus>(ADMIN_ASSISTANT_ENDPOINTS.status, {
      params: { page, language },
    });
  },

  usage() {
    return apiClient.get<ClaudeBudget>(ADMIN_ASSISTANT_ENDPOINTS.usage);
  },

  usageBreakdown() {
    return apiClient.get<ClaudeUsageBreakdown>(
      ADMIN_ASSISTANT_ENDPOINTS.usageBreakdown,
    );
  },

  lokBotModel() {
    return apiClient.get<LokBotModelSetting>(
      ADMIN_ASSISTANT_ENDPOINTS.lokBotModel,
    );
  },

  setLokBotModel(model: string) {
    return apiClient.put<LokBotModelSetting>(
      ADMIN_ASSISTANT_ENDPOINTS.lokBotModel,
      { model },
    );
  },

  /**
   * One message, answered as server-sent events. Through fetch, not axios:
   * axios cannot hand over a response body while it is still arriving.
   * Refusals before the stream opens (access, model, personal data, rate
   * limit, budget) reject with an ApiError carrying the X-Error-Code; Claude's
   * own failures arrive as an `error` event.
   */
  async sendMessage(
    payload: AssistantMessageRequest,
    onEvent: (event: AssistantEvent) => void,
    signal?: AbortSignal,
  ): Promise<void> {
    const timeout = AbortSignal.timeout(STREAM_TIMEOUT_MS);
    const combined = signal ? AbortSignal.any([signal, timeout]) : timeout;
    const send = () =>
      fetch(`${API_URL}${ADMIN_ASSISTANT_ENDPOINTS.messages}`, {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          Accept: "text/event-stream",
        },
        body: JSON.stringify(payload),
        signal: combined,
      });

    let response = await send();
    if (response.status === 401) {
      // An expired access token. Refresh through the shared client, so this
      // waits on any refresh already in flight instead of starting a second
      // one (refresh tokens are single-use), then try once more.
      await apiClient.get(ADMIN_ASSISTANT_ENDPOINTS.usage);
      response = await send();
    }
    if (!response.ok) throw await refusal(response);
    if (!response.body) throw { message: "No response body", status: 0 };

    const parser = createSseParser(onEvent);
    const reader = response.body
      .pipeThrough(new TextDecoderStream())
      .getReader();
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      parser.push(value);
    }
    parser.flush();
  },
};
