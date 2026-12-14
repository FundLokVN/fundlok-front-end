import { createSseParser } from "@/lib/admin-assistant";
import { apiClient } from "@/lib/api-client";
import { API_URL, CLIENT_ASSISTANT_ENDPOINTS } from "@/lib/endpoints";
import type { ApiError } from "@/lib/types";

interface AssistantAllowance {
  remaining_messages: number;
  resets_at: string;
}

export interface ClientAssistantStatus extends AssistantAllowance {
  enabled: boolean;
}

export interface ClientAssistantTurn {
  question: string;
  answer: string;
}

export interface ClientAssistantMessage {
  account_id: string;
  // From the chat's first reply; left out to start a new chat.
  conversation_id?: string;
  message: string;
  language: "en" | "vi";
  include_dashboard: boolean;
  history: ClientAssistantTurn[];
}

export interface ClientAssistantReply extends AssistantAllowance {
  answer: string;
  // Investors only: show a button to Projects under the answer.
  show_projects: boolean;
  conversation_id: string;
}

type ReplyEvent =
  | { event: "accepted"; data: { conversation_id: string } }
  | { event: "text"; data: { delta: string } }
  | { event: "final"; data: ClientAssistantReply }
  | { event: "error"; data: { code: string; detail: string } };

const REPLY_EVENTS = new Set(["accepted", "text", "final", "error"]);

export const clientAssistantService = {
  getStatus() {
    return apiClient.get<ClientAssistantStatus>(
      CLIENT_ASSISTANT_ENDPOINTS.status,
    );
  },
  async send(
    payload: ClientAssistantMessage,
    onText: (delta: string) => void,
  ): Promise<ClientAssistantReply> {
    const signal = AbortSignal.timeout(30_000);
    const post = () =>
      fetch(`${API_URL}${CLIENT_ASSISTANT_ENDPOINTS.messages}`, {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          Accept: "text/event-stream",
        },
        body: JSON.stringify(payload),
        signal,
      });

    let response = await post();
    if (response.status === 401) {
      // The shared client coordinates refreshes with the other dashboard calls.
      await apiClient.get(CLIENT_ASSISTANT_ENDPOINTS.status, { signal });
      response = await post();
    }
    let conversationId = response.headers.get("x-conversation-id") ?? undefined;
    if (!response.ok) {
      const body = await response.json().catch(() => null);
      throw {
        message:
          typeof body?.detail === "string" ? body.detail : response.statusText,
        status: response.status,
        code: response.headers.get("x-error-code") ?? undefined,
        conversationId,
      } satisfies ApiError;
    }
    // An older API can still answer this request with its original JSON reply.
    if (response.headers.get("content-type")?.startsWith("application/json")) {
      return response.json();
    }

    let reply: ClientAssistantReply | undefined;
    let failure: ApiError | undefined;
    const parser = createSseParser<ReplyEvent>((event) => {
      if (reply || failure) return;
      switch (event.event) {
        case "accepted":
          conversationId = event.data.conversation_id;
          break;
        case "text":
          onText(event.data.delta);
          break;
        case "final":
          reply = event.data;
          break;
        case "error":
          failure = {
            message: event.data.detail,
            code: event.data.code,
            conversationId,
          };
          break;
      }
    }, REPLY_EVENTS);
    try {
      const reader = response.body
        ?.pipeThrough(new TextDecoderStream())
        .getReader();
      if (reader) {
        try {
          for (;;) {
            const { value, done } = await reader.read();
            if (done) break;
            parser.push(value);
          }
          parser.flush();
        } finally {
          reader.releaseLock();
        }
      }
    } catch (error) {
      if (!reply && !failure) {
        throw {
          message:
            error instanceof Error ? error.message : "Reply stream interrupted",
          conversationId,
        } satisfies ApiError;
      }
    }
    if (failure) throw failure;
    if (reply) return reply;
    throw {
      message: "Reply stream ended early",
      conversationId,
    } satisfies ApiError;
  },
};
