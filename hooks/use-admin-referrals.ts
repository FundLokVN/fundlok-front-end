"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  adminReferralsService,
  type AdminStatement,
  type AttributionView,
  type CreateRateVersionRequest,
  type CreateStaffRequest,
  type GuardrailReport,
  type Payout,
  type PayoutRequest,
  type PayrollExport,
  type RateVersion,
  type ReferralEvidence,
  type ReferralEvidencePurpose,
  type ReferralSettings,
  type StaffEntry,
  type StatementFilters,
  type UpdateReferralSettingsRequest,
  type UpdateStaffRequest,
} from "@/services/admin-referrals.service";
import type { CarryReason } from "@/services/referrals.service";
import type { ApiError } from "@/lib/types";

export const adminReferralKeys = {
  all: ["admin", "referrals"] as const,
  attribution: (userId: string) =>
    [...adminReferralKeys.all, "attribution", userId] as const,
  staff: () => [...adminReferralKeys.all, "staff"] as const,
  settings: () => [...adminReferralKeys.all, "settings"] as const,
  rateVersions: () => [...adminReferralKeys.all, "rate-versions"] as const,
  statementsAll: () => [...adminReferralKeys.all, "statements"] as const,
  statements: (filters: StatementFilters) =>
    [...adminReferralKeys.statementsAll(), filters] as const,
  payrollExport: (period: string) =>
    [...adminReferralKeys.all, "payroll-export", period] as const,
  report: (period: string) =>
    [...adminReferralKeys.all, "report", period] as const,
};

// Every admin read is audited server-side, so these do not refetch on their
// own: a read happens when the screen asks for it.
const READ_OPTIONS = { staleTime: 60 * 1000, retry: false } as const;

export function useReferralAttribution(userId: string | null) {
  return useQuery<AttributionView, ApiError>({
    queryKey: adminReferralKeys.attribution(userId ?? ""),
    queryFn: () => adminReferralsService.getAttribution(userId as string),
    ...READ_OPTIONS,
    enabled: Boolean(userId),
  });
}

export function useReferralStaff(enabled = true) {
  return useQuery<StaffEntry[], ApiError>({
    queryKey: adminReferralKeys.staff(),
    queryFn: () => adminReferralsService.listStaff(),
    ...READ_OPTIONS,
    enabled,
  });
}

export function useCreateReferralStaff() {
  const queryClient = useQueryClient();
  return useMutation<StaffEntry, ApiError, CreateStaffRequest>({
    mutationFn: (payload) => adminReferralsService.createStaff(payload),
    onSuccess: (entry) =>
      queryClient.setQueryData<StaffEntry[]>(
        adminReferralKeys.staff(),
        (current) => [...(current ?? []), entry],
      ),
  });
}

export function useUpdateReferralStaff() {
  const queryClient = useQueryClient();
  return useMutation<
    StaffEntry,
    ApiError,
    { staffId: string; payload: UpdateStaffRequest }
  >({
    mutationFn: ({ staffId, payload }) =>
      adminReferralsService.updateStaff(staffId, payload),
    onSuccess: (entry) =>
      queryClient.setQueryData<StaffEntry[]>(
        adminReferralKeys.staff(),
        (current) =>
          (current ?? []).map((row) => (row.id === entry.id ? entry : row)),
      ),
  });
}

export function useReferralSettings(enabled = true) {
  return useQuery<ReferralSettings, ApiError>({
    queryKey: adminReferralKeys.settings(),
    queryFn: () => adminReferralsService.getSettings(),
    ...READ_OPTIONS,
    enabled,
  });
}

export function useUpdateReferralSettings() {
  const queryClient = useQueryClient();
  return useMutation<ReferralSettings, ApiError, UpdateReferralSettingsRequest>(
    {
      mutationFn: (payload) => adminReferralsService.updateSettings(payload),
      onSuccess: (settings) =>
        queryClient.setQueryData(adminReferralKeys.settings(), settings),
    },
  );
}

export function useReferralRateVersions(enabled = true) {
  return useQuery<RateVersion[], ApiError>({
    queryKey: adminReferralKeys.rateVersions(),
    queryFn: () => adminReferralsService.listRateVersions(),
    ...READ_OPTIONS,
    enabled,
  });
}

export function useCreateReferralRateVersion() {
  const queryClient = useQueryClient();
  return useMutation<RateVersion, ApiError, CreateRateVersionRequest>({
    mutationFn: (payload) => adminReferralsService.createRateVersion(payload),
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: adminReferralKeys.rateVersions(),
      }),
  });
}

export function useReferralStatements(filters: StatementFilters) {
  return useQuery<AdminStatement[], ApiError>({
    queryKey: adminReferralKeys.statements(filters),
    queryFn: () => adminReferralsService.listStatements(filters),
    ...READ_OPTIONS,
  });
}

// A statement move changes its row and possibly the next month's, so every
// statement list is read again.
function useInvalidateStatements() {
  const queryClient = useQueryClient();
  return () =>
    queryClient.invalidateQueries({
      queryKey: adminReferralKeys.statementsAll(),
    });
}

export function useApproveReferralStatement() {
  const invalidate = useInvalidateStatements();
  return useMutation<AdminStatement, ApiError, string>({
    mutationFn: (statementId) =>
      adminReferralsService.approveStatement(statementId),
    onSuccess: invalidate,
  });
}

export function useCarryReferralStatement() {
  const invalidate = useInvalidateStatements();
  return useMutation<
    AdminStatement,
    ApiError,
    { statementId: string; reason: CarryReason }
  >({
    mutationFn: ({ statementId, reason }) =>
      adminReferralsService.carryStatement(statementId, reason),
    onSuccess: invalidate,
  });
}

export function useUploadReferralEvidence() {
  return useMutation<
    ReferralEvidence,
    ApiError,
    { file: File; purpose: ReferralEvidencePurpose }
  >({
    mutationFn: ({ file, purpose }) =>
      adminReferralsService.uploadEvidence(file, purpose),
  });
}

export function useRecordReferralPayout() {
  const invalidate = useInvalidateStatements();
  return useMutation<
    Payout,
    ApiError,
    { statementId: string; payload: PayoutRequest; idempotencyKey: string }
  >({
    mutationFn: ({ statementId, payload, idempotencyKey }) =>
      adminReferralsService.recordPayout(statementId, payload, idempotencyKey),
    onSuccess: invalidate,
  });
}

// Shows account and ID numbers, and the ID card links expire in 15 minutes:
// read on demand only, and never kept.
export function useReferralPayrollExport(period: string | null) {
  return useQuery<PayrollExport, ApiError>({
    queryKey: adminReferralKeys.payrollExport(period ?? ""),
    queryFn: () => adminReferralsService.getPayrollExport(period as string),
    staleTime: 0,
    gcTime: 0,
    retry: false,
    enabled: Boolean(period),
  });
}

export function useReferralReport(period: string | null) {
  return useQuery<GuardrailReport, ApiError>({
    queryKey: adminReferralKeys.report(period ?? ""),
    queryFn: () => adminReferralsService.getReport(period as string),
    ...READ_OPTIONS,
    enabled: Boolean(period),
  });
}
