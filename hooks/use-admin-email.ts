"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ApiError } from "@/lib/types";
import { useCurrentUser } from "@/hooks/use-authentication";
import {
  adminEmailService,
  type EmailAssistantDraft,
  type EmailAssistantRequest,
  type EmailAssistantStatus,
  type EmailContentPayload,
  type EmailOAuthStart,
  type EmailPolicy,
  type EmailPreview,
  type EmailRecipient,
  type SignupRoleFilter,
  type EmailSettings,
  type EmailSettingsPayload,
  type EmailTestResult,
  type InternalEmail,
  type ReminderSender,
  type SendEmailPayload,
} from "@/services/admin-email.service";
import type { NameCheckFilter } from "@/services/admin.service";

// Settings and the send log belong to the signed-in admin (a system admin's
// log is everyone's), so their keys carry the admin's id: another admin
// signing in on the same tab is never served the previous one's cache. The
// policy is org-wide and shared.
export const adminEmailKeys = {
  all: ["admin-email"] as const,
  forUser: (userId: string) => [...adminEmailKeys.all, "user", userId] as const,
  settings: (userId: string) =>
    [...adminEmailKeys.forUser(userId), "settings"] as const,
  messages: (userId: string) =>
    [...adminEmailKeys.forUser(userId), "messages"] as const,
  assistant: (userId: string) =>
    [...adminEmailKeys.forUser(userId), "assistant"] as const,
  policy: () => [...adminEmailKeys.all, "policy"] as const,
  reminderSender: () => [...adminEmailKeys.all, "reminder-sender"] as const,
  // The user directory is the same for every admin.
  recipients: (q: string, fundlokOnly: boolean) =>
    [...adminEmailKeys.all, "recipients", q, fundlokOnly] as const,
  signupRecipients: (from: string, to: string, role: string) =>
    [...adminEmailKeys.all, "recipients", "signup", from, to, role] as const,
  audienceRecipients: (
    from: string,
    to: string,
    role: string,
    fundlokOnly: boolean,
    nameCheck: string,
  ) =>
    [
      ...adminEmailKeys.all,
      "recipients",
      "audience",
      from,
      to,
      role,
      fundlokOnly,
      nameCheck,
    ] as const,
};

/** The signed-in admin's id; the per-admin queries wait for it. */
function useAdminId(): string | undefined {
  return useCurrentUser().data?.id;
}

export function useEmailSettings(enabled = true) {
  const userId = useAdminId();
  return useQuery<EmailSettings, ApiError>({
    queryKey: adminEmailKeys.settings(userId ?? ""),
    queryFn: () => adminEmailService.getSettings(),
    staleTime: 0,
    retry: false,
    enabled: enabled && !!userId,
  });
}

export function useSaveEmailSettings() {
  const queryClient = useQueryClient();
  const userId = useAdminId();
  return useMutation<EmailSettings, ApiError, EmailSettingsPayload>({
    mutationFn: (payload) => adminEmailService.saveSettings(payload),
    onSuccess: (settings) => {
      if (userId)
        queryClient.setQueryData(adminEmailKeys.settings(userId), settings);
    },
  });
}

// Google's consent URL; the caller sends the browser there. Google brings it
// back to /admin/email?connected=true (or ?error=…), which refetches settings.
export function useStartGoogleConnect() {
  return useMutation<EmailOAuthStart, ApiError, void>({
    mutationFn: () => adminEmailService.startGoogleConnect(),
  });
}

export function useDisconnectGmail() {
  const queryClient = useQueryClient();
  const userId = useAdminId();
  return useMutation<EmailSettings, ApiError, void>({
    mutationFn: () => adminEmailService.disconnect(),
    onSuccess: (settings) => {
      if (userId)
        queryClient.setQueryData(adminEmailKeys.settings(userId), settings);
    },
  });
}

export function useEmailPolicy(enabled = true) {
  return useQuery<EmailPolicy, ApiError>({
    queryKey: adminEmailKeys.policy(),
    queryFn: () => adminEmailService.getPolicy(),
    staleTime: 60 * 1000,
    retry: false,
    enabled,
  });
}

// SYSTEM_ADMIN only.
export function useSaveEmailPolicy() {
  const queryClient = useQueryClient();
  return useMutation<EmailPolicy, ApiError, string[]>({
    mutationFn: (domains) => adminEmailService.savePolicy(domains),
    onSuccess: (policy) => {
      queryClient.setQueryData(adminEmailKeys.policy(), policy);
    },
  });
}

// SYSTEM_ADMIN only. Fresh on every visit: the chosen account's status
// changes whenever its owner pauses, disconnects or reconnects.
export function useReminderSender(enabled = true) {
  return useQuery<ReminderSender, ApiError>({
    queryKey: adminEmailKeys.reminderSender(),
    queryFn: () => adminEmailService.getReminderSender(),
    staleTime: 0,
    retry: false,
    enabled,
  });
}

// SYSTEM_ADMIN only. Null stops automatic reminders.
export function useSaveReminderSender() {
  const queryClient = useQueryClient();
  return useMutation<ReminderSender, ApiError, string | null>({
    mutationFn: (userId) => adminEmailService.saveReminderSender(userId),
    onSuccess: (data) => {
      queryClient.setQueryData(adminEmailKeys.reminderSender(), data);
      // The system admin's own settings carry is_reminder_sender.
      void queryClient.invalidateQueries({
        queryKey: [...adminEmailKeys.all, "user"],
      });
    },
  });
}

// Success stamps last_verified_at; either way a log row was written.
export function useSendTestEmail() {
  const queryClient = useQueryClient();
  const userId = useAdminId();
  return useMutation<EmailTestResult, ApiError, void>({
    mutationFn: () => adminEmailService.sendTestEmail(),
    onSettled: () => {
      if (userId) {
        void queryClient.invalidateQueries({
          queryKey: adminEmailKeys.forUser(userId),
        });
      }
    },
  });
}

export function usePreviewEmail() {
  return useMutation<EmailPreview, ApiError, EmailContentPayload>({
    mutationFn: (payload) => adminEmailService.preview(payload),
  });
}

/** Whether "Write with Claude" is switched on for the signed-in admin. */
export function useEmailAssistant() {
  const userId = useAdminId();
  return useQuery<EmailAssistantStatus, ApiError>({
    queryKey: adminEmailKeys.assistant(userId ?? ""),
    queryFn: () => adminEmailService.assistantStatus(),
    staleTime: 5 * 60 * 1000,
    retry: false,
    enabled: !!userId,
  });
}

/** A draft from Claude. Nothing is sent, cached or saved. */
export function useDraftEmail() {
  return useMutation<EmailAssistantDraft, ApiError, EmailAssistantRequest>({
    mutationFn: (payload) => adminEmailService.draftWithAssistant(payload),
  });
}

// A failed send is logged too, so the list refreshes on either outcome.
export function useSendEmail() {
  const queryClient = useQueryClient();
  const userId = useAdminId();
  return useMutation<InternalEmail, ApiError, SendEmailPayload>({
    mutationFn: (payload) => adminEmailService.send(payload),
    onSettled: () => {
      if (userId) {
        void queryClient.invalidateQueries({
          queryKey: adminEmailKeys.messages(userId),
        });
      }
    },
  });
}

export function useSentEmails(limit = 100, enabled = true) {
  const userId = useAdminId();
  return useQuery<InternalEmail[], ApiError>({
    queryKey: [...adminEmailKeys.messages(userId ?? ""), limit],
    queryFn: () => adminEmailService.listMessages(limit),
    staleTime: 30 * 1000,
    retry: false,
    enabled: enabled && !!userId,
  });
}

export function useEmailRecipients(
  q: string,
  fundlokOnly: boolean,
  enabled = true,
) {
  return useQuery<EmailRecipient[], ApiError>({
    queryKey: adminEmailKeys.recipients(q.trim(), fundlokOnly),
    queryFn: () => adminEmailService.listRecipients({ q, fundlokOnly }),
    staleTime: 60 * 1000,
    retry: false,
    enabled,
  });
}

/** For a one-off action (the "add all FundLok emails" button): loads the
 * FundLok addresses, from the cache when fresh. */
export function useLoadFundlokRecipients() {
  const queryClient = useQueryClient();
  return () =>
    queryClient.fetchQuery<EmailRecipient[], ApiError>({
      queryKey: adminEmailKeys.recipients("", true),
      queryFn: () => adminEmailService.listRecipients({ fundlokOnly: true }),
      staleTime: 60 * 1000,
    });
}

/** For an email draft from "Ask FundLok": the users its audience names, by
 * the composer's own filters (sign-up window, role, FundLok addresses) and
 * the users table's "Names to check". */
export function useLoadAudienceRecipients() {
  const queryClient = useQueryClient();
  return (audience: {
    role: SignupRoleFilter | null;
    fundlok_only: boolean;
    created_from: string | null;
    created_to: string | null;
    name_check?: NameCheckFilter | null;
  }) =>
    queryClient.fetchQuery<EmailRecipient[], ApiError>({
      queryKey: adminEmailKeys.audienceRecipients(
        audience.created_from ?? "",
        audience.created_to ?? "",
        audience.role ?? "",
        audience.fundlok_only,
        audience.name_check ?? "",
      ),
      queryFn: () =>
        adminEmailService.listRecipients({
          createdFrom: audience.created_from ?? undefined,
          createdTo: audience.created_to ?? undefined,
          role: audience.role ?? undefined,
          fundlokOnly: audience.fundlok_only,
          nameCheck: audience.name_check ?? undefined,
        }),
      staleTime: 30 * 1000,
    });
}

/** Users who signed up between two instants (inclusive), optionally of one
 * role: the "Add by sign-up date" dialog's live match list. */
export function useSignupRecipients(
  range: { from: string; to: string } | null,
  role: SignupRoleFilter | null,
) {
  return useQuery<EmailRecipient[], ApiError>({
    queryKey: adminEmailKeys.signupRecipients(
      range?.from ?? "",
      range?.to ?? "",
      role ?? "",
    ),
    queryFn: () =>
      adminEmailService.listRecipients({
        createdFrom: range!.from,
        createdTo: range!.to,
        role: role ?? undefined,
      }),
    staleTime: 30 * 1000,
    retry: false,
    enabled: range !== null,
  });
}
