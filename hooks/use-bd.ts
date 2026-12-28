"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { bdService, type Params } from "@/services/bd.service";
export const bdKeys = {
  all: ["admin", "bd"] as const,
  report: (key: string, p: Params) => [...bdKeys.all, key, p] as const,
};
export function useReport<
  K extends "calls" | "leads" | "leadsStats" | "callsStats",
>(key: K, params: Params) {
  type Result = Awaited<ReturnType<(typeof bdService)[K]>>;
  return useQuery<Result>({
    queryKey: bdKeys.report(key, params),
    queryFn: () => bdService[key](params) as Promise<Result>,
    retry: false,
    gcTime: 0,
  });
}
export function useStaff() {
  return useQuery({
    queryKey: bdKeys.report("staff", {}),
    queryFn: bdService.staff,
    retry: false,
  });
}
export function useLead(id: string) {
  return useQuery({
    queryKey: bdKeys.report("detail", { id }),
    queryFn: () => bdService.detail(id),
    enabled: !!id,
    gcTime: 0,
    retry: false,
  });
}
export function useWrite() {
  const cache = useQueryClient();
  return useMutation({
    mutationFn: bdService.write,
    onSuccess: () => cache.invalidateQueries({ queryKey: bdKeys.all }),
  });
}
export function useWorkbook() {
  const cache = useQueryClient();
  const template = useMutation({
    mutationFn: bdService.template,
    onSuccess: ({ blob }) => {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "Sales-Leads.xlsx";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    },
  });
  const preview = useMutation({ mutationFn: bdService.preview, gcTime: 0 });
  const confirm = useMutation({
    mutationFn: bdService.confirm,
    gcTime: 0,
    onSuccess: () => cache.invalidateQueries({ queryKey: bdKeys.all }),
  });
  return { template, preview, confirm };
}

export function useAllocation() {
  const cache = useQueryClient();
  return useMutation({
    mutationFn: bdService.allocate,
    retry: false,
    gcTime: 0,
    onSuccess: (_, body) => {
      if (body.plan_digest)
        return cache.invalidateQueries({ queryKey: bdKeys.all });
    },
  });
}
