"use client";
import {
  onlineManager,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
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

type Batch = Parameters<typeof bdService.allocate>[0];

async function submitBatch(body: Batch) {
  // Never enqueue a write for automatic submission on reconnect.
  if (!onlineManager.isOnline() || navigator.onLine === false) {
    throw Object.assign(new Error("Offline"), { code: "BD_OFFLINE" });
  }
  return bdService.allocate(body);
}

export function useAllocation(onQueueChange: () => void) {
  const cache = useQueryClient();
  const options = { networkMode: "always" as const, retry: false, gcTime: 0 };
  const preview = useMutation({ ...options, mutationFn: submitBatch });
  const confirm = useMutation({
    ...options,
    mutationFn: (body: Batch & { plan_digest: string }) => submitBatch(body),
    onSettled: (_, error) => {
      if ((error as { code?: string } | null)?.code === "BD_OFFLINE") return;
      // A lost response may still mean the server committed the assignment.
      onQueueChange();
      void cache.invalidateQueries({ queryKey: bdKeys.all });
    },
  });
  return { preview, confirm };
}
