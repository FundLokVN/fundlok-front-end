"use client";

import { useCallback, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { Lead } from "@/services/bd.service";
import type { ApiError } from "@/lib/types";
import { useCurrentUser } from "@/hooks/use-authentication";
import { adminBlogKeys } from "@/hooks/use-admin-blog";
import { HISTORY_TURNS, historyFor } from "@/lib/admin-assistant";
import {
  adminAssistantService,
  type AssistantFinal,
  type AssistantLanguage,
  type AssistantPage,
  type AssistantPhase,
  type AssistantStatus,
  type AssistantTurn,
  type BlogProposal,
  type ClaudeBudget,
  type ClaudeUsageBreakdown,
  type LokBotModelSetting,
} from "@/services/admin-assistant.service";
import {
  adminBlogService,
  type BlogPostDetail,
} from "@/services/admin-blog.service";

// "Ask FundLok" (backend docs/specs/admin/admin-assistant.md). Whether it is
// on depends on the signed-in admin, so the status key carries their id; the
// budget is the organisation's and shared.
export const adminAssistantKeys = {
  all: ["admin-assistant"] as const,
  status: (userId: string, page: AssistantPage, language: AssistantLanguage) =>
    [...adminAssistantKeys.all, "status", userId, page, language] as const,
  statuses: () => [...adminAssistantKeys.all, "status"] as const,
  usage: () => [...adminAssistantKeys.all, "usage"] as const,
  breakdown: () => [...adminAssistantKeys.all, "usage", "breakdown"] as const,
  lokBotModel: () => [...adminAssistantKeys.all, "lok-bot-model"] as const,
};

export function useAssistantStatus(
  page: AssistantPage,
  language: AssistantLanguage,
) {
  const userId = useCurrentUser().data?.id;
  return useQuery<AssistantStatus, ApiError>({
    queryKey: adminAssistantKeys.status(userId ?? "", page, language),
    queryFn: () => adminAssistantService.status(page, language),
    staleTime: 60 * 1000,
    retry: false,
    enabled: !!userId,
    // The suggestions change with the page; keep the panel steady meanwhile.
    placeholderData: (previous) => previous,
  });
}

/** The month's Claude spend, for the meters beside each assistant. */
export function useClaudeUsage(enabled = true) {
  return useQuery<ClaudeBudget, ApiError>({
    queryKey: adminAssistantKeys.usage(),
    queryFn: () => adminAssistantService.usage(),
    staleTime: 30 * 1000,
    retry: false,
    enabled,
  });
}

/** Spend by feature, model, day and admin: the System page (SYSTEM_ADMIN). */
export function useClaudeUsageBreakdown(enabled = true) {
  return useQuery<ClaudeUsageBreakdown, ApiError>({
    queryKey: adminAssistantKeys.breakdown(),
    queryFn: () => adminAssistantService.usageBreakdown(),
    staleTime: 30 * 1000,
    retry: false,
    enabled,
  });
}

/** The model Lok Bot answers SMEs and investors with (SYSTEM_ADMIN). */
export function useLokBotModel(enabled = true) {
  return useQuery<LokBotModelSetting, ApiError>({
    queryKey: adminAssistantKeys.lokBotModel(),
    queryFn: () => adminAssistantService.lokBotModel(),
    staleTime: 0,
    retry: false,
    enabled,
  });
}

export function useSetLokBotModel() {
  const queryClient = useQueryClient();
  return useMutation<LokBotModelSetting, ApiError, string>({
    mutationFn: (model) => adminAssistantService.setLokBotModel(model),
    onSuccess: (setting) => {
      queryClient.setQueryData(adminAssistantKeys.lokBotModel(), setting);
    },
  });
}

/** Seeds every cached meter with the budget an answer came back with. */
function useApplyBudget() {
  const queryClient = useQueryClient();
  return useCallback(
    (budget: ClaudeBudget) => {
      queryClient.setQueryData(adminAssistantKeys.usage(), budget);
      queryClient.setQueriesData<AssistantStatus>(
        { queryKey: adminAssistantKeys.statuses() },
        (status) => (status ? { ...status, budget } : status),
      );
      void queryClient.invalidateQueries({
        queryKey: adminAssistantKeys.breakdown(),
      });
    },
    [queryClient],
  );
}

/**
 * The draft post was created but saving its outline failed. `post` is the
 * draft, so a retry saves the outline into it instead of creating another.
 */
export class BlogOutlineNotSaved extends Error {
  constructor(
    readonly post: BlogPostDetail,
    readonly cause: unknown,
  ) {
    super("The draft was created but its outline was not saved.");
    this.name = "BlogOutlineNotSaved";
  }
}

/**
 * Confirms a blog proposal the way the editor would: create the draft, then
 * save the outline into it with the slug and version the create returned.
 * Pass `created` (from a BlogOutlineNotSaved) to retry only the save.
 * Nothing is published.
 */
export function useConfirmBlogProposal() {
  const queryClient = useQueryClient();
  return useMutation<
    BlogPostDetail,
    ApiError | BlogOutlineNotSaved,
    { proposal: BlogProposal; created: BlogPostDetail | null }
  >({
    mutationFn: async ({ proposal, created }) => {
      const post =
        created ?? (await adminBlogService.create(proposal.confirm.body.title));
      try {
        return await adminBlogService.update(post.id, {
          ...proposal.confirm.follow_up.body,
          slug: post.slug,
          version: post.version,
        });
      } catch (error) {
        throw new BlogOutlineNotSaved(post, error);
      }
    },
    onSuccess: (post) => {
      queryClient.setQueryData(adminBlogKeys.detail(post.id), post);
      void queryClient.invalidateQueries({ queryKey: adminBlogKeys.lists() });
    },
    onError: (error) => {
      // A draft may exist even though the save failed.
      if (error instanceof BlogOutlineNotSaved)
        void queryClient.invalidateQueries({ queryKey: adminBlogKeys.lists() });
    },
  });
}

// --------------------------------------------------------------------------
// The conversation: local UI state, never cached
// --------------------------------------------------------------------------

/**
 * The account a question is about, attached from a panel the admin has open.
 * Only `id` goes to the server; the rest is for this screen: the chip, and the
 * card that asks the admin to confirm something about this person.
 */
export interface AttachedAccount {
  id: string;
  name: string;
  email: string;
  role: string | null;
}

export interface UserItem {
  id: string;
  role: "user";
  text: string;
  /** Data URLs of the images attached to this question. */
  images: string[];
  /** The account that was attached when it was asked. */
  account: AttachedAccount | null;
}

// A local label for the confirmation card. Only the id goes on the wire.
export type AttachedLead = Pick<
  Lead,
  "id" | "brand" | "company_name" | "source_ref"
>;

export interface AssistantItem {
  lead?: AttachedLead;
  id: string;
  role: "assistant";
  state: "streaming" | "done" | "error" | "stopped";
  phase: { phase: AssistantPhase; tool: string | null; text: string } | null;
  text: string;
  final: AssistantFinal | null;
  error: { code?: string; message: string; status?: number } | null;
}

export type ChatItem = UserItem | AssistantItem;

let nextId = 0;
const newId = () => `chat-${Date.now()}-${nextId++}`;

/**
 * The history sent with the next message: each question with its answer, and
 * only the exchanges that were answered. A question that was refused, failed or
 * stopped is left out, so one refusal cannot block the rest of the chat.
 */
function turnsOf(items: ChatItem[]): AssistantTurn[] {
  return items.flatMap<AssistantTurn>((item, i) => {
    const answer = items[i + 1];
    if (
      item.role !== "user" ||
      answer?.role !== "assistant" ||
      answer.state !== "done" ||
      !answer.final
    )
      return [];
    return [
      { role: "user", text: item.text },
      { role: "assistant", text: answer.final.answer_markdown },
    ];
  });
}

/**
 * History is text only, so a follow-up sends the latest images again, while
 * their question is still among the turns that are replayed.
 */
function earlierImages(items: ChatItem[]): string[] {
  const answered = items.filter((item, i): item is UserItem => {
    const answer = items[i + 1];
    return (
      item.role === "user" &&
      answer?.role === "assistant" &&
      answer.state === "done"
    );
  });
  return (
    answered.slice(-HISTORY_TURNS / 2).findLast((item) => item.images.length)
      ?.images ?? []
  );
}

export function useAssistantConversation({
  page,
  language,
  postId,
  cards,
}: {
  page: AssistantPage;
  language: AssistantLanguage;
  /** The post open in the blog editor. */
  postId?: string | null;
  /** The action cards to ask for; undefined when the backend has none. */
  cards?: string[];
}) {
  const applyBudget = useApplyBudget();
  const [items, setItems] = useState<ChatItem[]>([]);
  const [busy, setBusy] = useState(false);
  const controller = useRef<AbortController | null>(null);

  const update = useCallback(
    (id: string, change: (item: AssistantItem) => AssistantItem) =>
      setItems((all) =>
        all.map((item) =>
          item.id === id && item.role === "assistant" ? change(item) : item,
        ),
      ),
    [],
  );

  const send = useCallback(
    /** Resolves to false when it failed, so the question can be put back. */
    async (
      message: string,
      model: string | null,
      images: string[] = [],
      account: AttachedAccount | null = null,
      lead?: AttachedLead,
    ): Promise<boolean> => {
      const text = message.trim();
      if (!text || busy) return true;
      const history = historyFor(turnsOf(items));
      const sent = images.length ? images : earlierImages(items);
      const answerId = newId();
      setItems((all) => [
        ...all,
        { id: newId(), role: "user", text, images, account },
        {
          id: answerId,
          lead,
          role: "assistant",
          state: "streaming",
          phase: null,
          text: "",
          final: null,
          error: null,
        },
      ]);
      setBusy(true);
      const abort = new AbortController();
      controller.current = abort;
      let settled = false;
      let failed = false;
      try {
        await adminAssistantService.sendMessage(
          {
            message: text,
            model,
            language,
            page,
            history,
            ...(sent.length && {
              images: sent.map((url) => url.slice(url.indexOf(",") + 1)),
            }),
            ...(account && { account_id: account.id }),
            ...(!account &&
              lead &&
              cards?.includes("bd_action") && { lead_id: lead.id }),
            ...(cards && { cards, ...(postId && { post_id: postId }) }),
          },
          (event) => {
            if (event.event === "status") {
              update(answerId, (item) => ({ ...item, phase: event.data }));
            } else if (event.event === "text") {
              update(answerId, (item) => ({
                ...item,
                text: item.text + event.data.delta,
              }));
            } else if (event.event === "final") {
              settled = true;
              applyBudget(event.data.budget);
              update(answerId, (item) => ({
                ...item,
                state: "done",
                phase: null,
                text: event.data.answer_markdown,
                final: event.data,
              }));
            } else {
              settled = true;
              failed = true;
              update(answerId, (item) => ({
                ...item,
                state: "error",
                phase: null,
                error: { code: event.data.code, message: event.data.detail },
              }));
            }
          },
          abort.signal,
        );
        if (!settled) {
          failed = true;
          update(answerId, (item) => ({
            ...item,
            state: "error",
            phase: null,
            error: { code: "NETWORK", message: "The stream ended early." },
          }));
        }
      } catch (err) {
        const stopped = abort.signal.aborted;
        failed = !stopped;
        const apiError = err as Partial<ApiError> | undefined;
        update(answerId, (item) => ({
          ...item,
          state: stopped ? "stopped" : "error",
          phase: null,
          error: stopped
            ? null
            : {
                code:
                  apiError?.code ?? (apiError?.status ? undefined : "NETWORK"),
                message: apiError?.message ?? "Request failed",
                status: apiError?.status,
              },
        }));
      } finally {
        controller.current = null;
        setBusy(false);
      }
      return !failed;
    },
    [applyBudget, busy, cards, items, language, page, postId, update],
  );

  const stop = useCallback(() => controller.current?.abort(), []);

  const reset = useCallback(() => {
    controller.current?.abort();
    setItems([]);
  }, []);

  return { items, busy, send, stop, reset };
}
