"use client";

import {
  keepPreviousData,
  useInfiniteQuery,
  useQuery,
} from "@tanstack/react-query";
import type { ApiError } from "@/lib/types";
import {
  adminClientChatsService,
  type AdminPage,
  type ChatUser,
  type UserChats,
} from "@/services/admin-client-chats.service";

export const adminClientChatsKeys = {
  users: (page: number, search: string) =>
    ["admin", "client-chats", "users", page, search] as const,
  user: (reviewerId: string, userId: string) =>
    ["admin", "client-chats", "user", reviewerId, userId] as const,
};

// Each fetch leaves a VIEW audit row, so nothing refetches on its own.
const READ_ONCE = {
  retry: false,
  staleTime: 60_000,
  refetchOnWindowFocus: false,
} as const;

export function useChatUsers(page: number, search: string, enabled: boolean) {
  return useQuery<AdminPage<ChatUser>, ApiError>({
    queryKey: adminClientChatsKeys.users(page, search),
    queryFn: () => adminClientChatsService.listUsers({ page, search }),
    placeholderData: keepPreviousData,
    enabled,
    ...READ_ONCE,
  });
}

export function useUserChats(reviewerId: string, userId: string) {
  return useInfiniteQuery<UserChats, ApiError>({
    queryKey: adminClientChatsKeys.user(reviewerId, userId),
    queryFn: ({ pageParam, signal }) =>
      adminClientChatsService.userChats(userId, Number(pageParam), signal),
    initialPageParam: 1,
    getNextPageParam: ({ conversations }) =>
      conversations.page < conversations.total_pages
        ? conversations.page + 1
        : undefined,
    // Discard the transcript when the reviewer leaves it. Reconnecting should
    // never replay the loaded pages and create extra VIEW audit rows.
    gcTime: 0,
    refetchOnReconnect: false,
    ...READ_ONCE,
  });
}
