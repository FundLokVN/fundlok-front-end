import { apiClient } from "@/lib/api-client";
import { CLIENT_ASSISTANT_ENDPOINTS } from "@/lib/endpoints";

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

export const clientAssistantService = {
  getStatus() {
    return apiClient.get<ClientAssistantStatus>(
      CLIENT_ASSISTANT_ENDPOINTS.status,
    );
  },
  send(payload: ClientAssistantMessage) {
    return apiClient.post<ClientAssistantReply>(
      CLIENT_ASSISTANT_ENDPOINTS.messages,
      payload,
      { timeout: 30_000 },
    );
  },
};
