"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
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
  user: (userId: string, page: number) =>
    ["admin", "client-chats", "user", userId, page] as const,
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

export function useUserChats(userId: string | null, page: number) {
  return useQuery<UserChats, ApiError>({
    queryKey: adminClientChatsKeys.user(userId ?? "", page),
    queryFn: () => adminClientChatsService.userChats(userId!, page),
    // Keep the page on screen while the next one loads, but never show one
    // user's chats under another's name.
    placeholderData: (previous) =>
      previous?.user.user_id === userId ? previous : undefined,
    enabled: !!userId,
    ...READ_ONCE,
  });
}
