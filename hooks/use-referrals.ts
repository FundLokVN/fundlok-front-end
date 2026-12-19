"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  referralsService,
  type AcceptAgreementRequest,
  type AgreementAcceptance,
  type AgreementLanguage,
  type AgreementText,
  type MyReferrer,
  type MyStatement,
  type ReferralMe,
  type SetReferrerRequest,
} from "@/services/referrals.service";
import type { ApiError } from "@/lib/types";

export const referralKeys = {
  all: ["referrals"] as const,
  me: () => [...referralKeys.all, "me"] as const,
  myStatements: () => [...referralKeys.all, "my-statements"] as const,
  agreement: (language: AgreementLanguage) =>
    [...referralKeys.all, "agreement", language] as const,
  myReferrer: () => [...referralKeys.all, "my-referrer"] as const,
};

export function useReferralMe(enabled = true) {
  return useQuery<ReferralMe, ApiError>({
    queryKey: referralKeys.me(),
    queryFn: () => referralsService.getMe(),
    staleTime: 60 * 1000,
    retry: false,
    enabled,
  });
}

export function useMyReferralStatements(enabled = true) {
  return useQuery<MyStatement[], ApiError>({
    queryKey: referralKeys.myStatements(),
    queryFn: () => referralsService.getMyStatements(),
    staleTime: 5 * 60 * 1000,
    retry: false,
    enabled,
  });
}

// The text only changes when a new version is deployed.
export function useReferralAgreement(
  language: AgreementLanguage,
  enabled = true,
) {
  return useQuery<AgreementText, ApiError>({
    queryKey: referralKeys.agreement(language),
    queryFn: () => referralsService.getAgreement(language),
    staleTime: 30 * 60 * 1000,
    retry: false,
    enabled,
  });
}

export function useAcceptReferralAgreement() {
  const queryClient = useQueryClient();
  return useMutation<AgreementAcceptance, ApiError, AcceptAgreementRequest>({
    mutationFn: (payload) => referralsService.acceptAgreement(payload),
    // Eligibility and the code depend on it: read /referrals/me again.
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: referralKeys.me() }),
  });
}

export function useMyReferrer(enabled = true) {
  return useQuery<MyReferrer, ApiError>({
    queryKey: referralKeys.myReferrer(),
    queryFn: () => referralsService.getMyReferrer(),
    staleTime: 60 * 1000,
    retry: false,
    enabled,
  });
}

export function useSetMyReferrer() {
  const queryClient = useQueryClient();
  return useMutation<MyReferrer, ApiError, SetReferrerRequest>({
    mutationFn: (payload) => referralsService.setMyReferrer(payload),
    onSuccess: (referrer) =>
      queryClient.setQueryData(referralKeys.myReferrer(), referrer),
  });
}
