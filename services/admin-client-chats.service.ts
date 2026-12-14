import { apiClient } from "@/lib/api-client";
import { ADMIN_CLIENT_CHATS_ENDPOINTS } from "@/lib/endpoints";

// The backend's admin Page envelope (app/admin/schemas.py).
export interface AdminPage<T> {
  items: T[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}

export interface ChatUser {
  user_id: string;
  full_name: string | null;
  email: string;
  role: string | null;
  conversation_count: number;
  question_count: number;
  last_message_at: string;
}

export interface ChatMessage {
  id: string;
  /** On an answer, the id of the question it answers. */
  reply_to: string | null;
  role: "user" | "assistant";
  /** A user's question is stored as Claude saw it: emails and long numbers read "[redacted]". */
  content: string;
  include_dashboard: boolean;
  language: string;
  model: string | null;
  created_at: string;
}

export interface ChatConversation {
  id: string;
  created_at: string;
  last_message_at: string;
  messages: ChatMessage[];
}

export interface UserChats {
  user: ChatUser;
  conversations: AdminPage<ChatConversation>;
}

export const CHAT_USERS_PAGE_SIZE = 20;
const CONVERSATIONS_PAGE_SIZE = 5;

export const adminClientChatsService = {
  listUsers(params: { page: number; search?: string }) {
    return apiClient.get<AdminPage<ChatUser>>(
      ADMIN_CLIENT_CHATS_ENDPOINTS.users,
      {
        params: {
          page: params.page,
          page_size: CHAT_USERS_PAGE_SIZE,
          ...(params.search && { search: params.search }),
        },
      },
    );
  },
  userChats(userId: string, page: number, signal: AbortSignal) {
    return apiClient.get<UserChats>(ADMIN_CLIENT_CHATS_ENDPOINTS.user(userId), {
      params: { page, page_size: CONVERSATIONS_PAGE_SIZE },
      signal,
    });
  },
};
