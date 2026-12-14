"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { authKeys } from "@/hooks/auth-keys";
import type { ApiError } from "@/lib/types";
import {
  clientAssistantService,
  type ClientAssistantMessage,
  type ClientAssistantReply,
  type ClientAssistantStatus,
} from "@/services/client-assistant.service";

export const clientAssistantKeys = {
  status: (userId: string) => ["client-assistant", "status", userId] as const,
};

export function useClientAssistantStatus(userId: string, open: boolean) {
  return useQuery<ClientAssistantStatus, ApiError>({
    queryKey: clientAssistantKeys.status(userId),
    queryFn: clientAssistantService.getStatus,
    retry: false,
    refetchInterval: (query) =>
      open && query.state.data?.remaining_messages === 0 ? 15_000 : false,
  });
}

export function useSendClientAssistantMessage(userId: string) {
  const queryClient = useQueryClient();
  const key = clientAssistantKeys.status(userId);

  return useMutation<
    ClientAssistantReply,
    ApiError,
    { message: ClientAssistantMessage; onText: (delta: string) => void }
  >({
    mutationFn: ({ message, onText }) =>
      clientAssistantService.send(message, onText),
    retry: false,
    onSuccess: (reply) => {
      queryClient.setQueryData<ClientAssistantStatus>(
        key,
        (status) =>
          status && {
            ...status,
            remaining_messages:
              status.resets_at === reply.resets_at
                ? Math.min(status.remaining_messages, reply.remaining_messages)
                : reply.remaining_messages,
            resets_at: reply.resets_at,
          },
      );
    },
    onError: (error) => {
      if (error.code === "CLIENT_ASSISTANT_SESSION_CHANGED") {
        void queryClient.invalidateQueries({
          queryKey: authKeys.currentUser(),
        });
      }
      if (error.code === "CLIENT_ASSISTANT_RATE_LIMITED") {
        queryClient.setQueryData<ClientAssistantStatus>(
          key,
          (status) =>
            status && {
              ...status,
              remaining_messages: 0,
            },
        );
      }
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: key });
    },
  });
}
