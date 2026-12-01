"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ApiError } from "@/lib/types";
import { fundingKeys } from "@/hooks/use-funding";
import {
  repaymentService,
  type ExtensionFiling,
  type InvestmentDue,
  type ProjectedSchedule,
  type RepaymentReceipt,
  type RepaymentReceiptFilter,
  type RepaymentRow,
  type TodaysPayments,
} from "@/services/repayment.service";

export const repaymentKeys = {
  all: ["repayment"] as const,
  today: () => [...repaymentKeys.all, "today"] as const,
  schedule: (trancheId: string) =>
    [...repaymentKeys.all, "schedule", trancheId] as const,
  projection: (trancheId: string) =>
    [...repaymentKeys.all, "projection", trancheId] as const,
  due: (trancheId: string) => [...repaymentKeys.all, "due", trancheId] as const,
  receipts: (status: RepaymentReceiptFilter) =>
    [...repaymentKeys.all, "receipts", status] as const,
};

export function useTodaysPayments(enabled = true) {
  return useQuery<TodaysPayments, ApiError>({
    queryKey: repaymentKeys.today(),
    queryFn: () => repaymentService.getToday(),
    enabled,
    staleTime: 30 * 1000,
  });
}

// One ticket's whole schedule, for its investor (or the business).
export function useRepaymentSchedule(trancheId: string, enabled = true) {
  return useQuery<RepaymentRow[], ApiError>({
    queryKey: repaymentKeys.schedule(trancheId),
    queryFn: () => repaymentService.getSchedule(trancheId),
    enabled,
    staleTime: 60 * 1000,
  });
}

export function useReportMissingDay(trancheId: string) {
  const queryClient = useQueryClient();
  return useMutation<
    RepaymentRow,
    ApiError,
    { dayId: string; statement: string | null }
  >({
    mutationFn: ({ dayId, statement }) =>
      repaymentService.reportMissing(dayId, statement),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: repaymentKeys.schedule(trancheId),
      });
      void queryClient.invalidateQueries({
        queryKey: repaymentKeys.all,
      });
      // The investments list carries each ticket's repayment summary.
      void queryClient.invalidateQueries({
        queryKey: fundingKeys.myTranches(),
      });
    },
  });
}

// What the business owes one investor now, as one transfer.
export function useInvestmentDue(trancheId: string, enabled = true) {
  return useQuery<InvestmentDue, ApiError>({
    queryKey: repaymentKeys.due(trancheId),
    queryFn: () => repaymentService.getDue(trancheId),
    enabled,
    staleTime: 30 * 1000,
  });
}

// The business uploads its transfer receipt, which marks the days paid.
export function usePayWithReceipt(trancheId: string) {
  const queryClient = useQueryClient();
  return useMutation<
    RepaymentRow[],
    ApiError,
    { repaymentDayIds: string[]; file: File; idempotencyKey: string }
  >({
    mutationFn: ({ repaymentDayIds, file, idempotencyKey }) =>
      repaymentService.payWithReceipt(
        trancheId,
        repaymentDayIds,
        file,
        idempotencyKey,
      ),
    onSettled: (_, error) => {
      if (!error || error.timedOut) {
        // The schedule, the amounts due and the round's plan may have changed.
        const refreshed = Promise.all([
          queryClient.invalidateQueries({ queryKey: repaymentKeys.all }),
          queryClient.invalidateQueries({ queryKey: fundingKeys.all }),
        ]);
        if (error) return refreshed;
      }
    },
  });
}

// A confirmed ticket's projected days, until its loan forms.
export function useRepaymentProjection(trancheId: string, enabled = true) {
  return useQuery<ProjectedSchedule, ApiError>({
    queryKey: repaymentKeys.projection(trancheId),
    queryFn: () => repaymentService.getProjection(trancheId),
    enabled,
    staleTime: 5 * 60 * 1000,
  });
}

// The investor: receipts businesses uploaded for paying them, unconfirmed
// ones by default.
export function useRepaymentReceipts(
  status: RepaymentReceiptFilter = "AWAITING",
  enabled = true,
) {
  return useQuery<RepaymentReceipt[], ApiError>({
    queryKey: repaymentKeys.receipts(status),
    queryFn: () => repaymentService.getReceipts(status),
    enabled,
    staleTime: 30 * 1000,
    retry: false,
  });
}

// The investor received it: the days are settled, so the schedule, the
// receipts and the portfolio figures all move.
export function useConfirmRepaymentReceipt() {
  const queryClient = useQueryClient();
  return useMutation<RepaymentReceipt, ApiError, string>({
    mutationFn: (receiptId) => repaymentService.confirmReceipt(receiptId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: repaymentKeys.all });
      void queryClient.invalidateQueries({ queryKey: fundingKeys.all });
    },
  });
}

// The business's monthly revenue filing: an extension moves every investor's
// schedule, so everything repayment-related is read again.
export function useFileExtension(windowId: string) {
  const queryClient = useQueryClient();
  return useMutation<
    ExtensionFiling,
    ApiError,
    Parameters<typeof repaymentService.fileExtension>[1]
  >({
    mutationFn: (filing) => repaymentService.fileExtension(windowId, filing),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: repaymentKeys.all });
      void queryClient.invalidateQueries({ queryKey: fundingKeys.all });
    },
  });
}
