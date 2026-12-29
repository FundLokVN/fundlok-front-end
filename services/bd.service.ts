import { apiClient } from "@/lib/api-client";
import { BD_ENDPOINTS as paths } from "@/lib/endpoints";
import type { AdminUserRow, BdCallOutcome } from "./admin.service";

export type Params = Record<string, string | number>;
export type Actor = { id: string; full_name: string | null; email: string };
type Page<T> = { items: T[]; page: number; total: number; total_pages: number };
export type Calls = {
  calls: number;
  people_called: number;
  people_reached: number;
  people_interested: number;
  members_total: number;
  already_converted: number;
  converted: number;
  conversion_rate: number | null;
  by_week: { week_from: string; calls: number }[];
  by_outcome: { outcome: BdCallOutcome; calls: number }[];
  by_caller: {
    caller: Actor | null;
    calls: number;
    people_reached: number;
    converted: number;
  }[];
};
export type Call = {
  id: string;
  user: AdminUserRow;
  outcome: BdCallOutcome;
  note: string | null;
  caller: Actor | null;
  called_at: string;
  converted_at: string | null;
};
export type Counts = {
  leads: number;
  contacted: number;
  interested: number;
  signed_up: number;
  converted: number;
};
export type Outreach = Counts & {
  by_owner: (Counts & { owner: Actor | null })[];
  by_tier: (Counts & { tier: string | null })[];
};
export type Lead = {
  call_count?: number;
  last_call_outcome?: string | null;
  last_called_at?: string | null;
  id: string;
  brand: string;
  source_ref: string | null;
  company_name: string | null;
  tier: string | null;
  business_phone: string | null;
  email: string | null;
  zalo: string | null;
  owner: Actor | null;
  status: string;
  eligibility: string;
  consent_route: string;
  next_step: string | null;
  next_step_on: string | null;
  linked_user_id: string | null;
  first_contact_at: string | null;
  last_contact_at: string | null;
  converted_at: string | null;
};
export type Detail = Lead & {
  owner_id: string | null;
  linked_user: Actor | null;
  activities: {
    id: string;
    channel: string;
    outcome: string;
    actor_id: string | null;
    note: string | null;
    happened_at: string;
  }[];
  suggestions: { user: Actor; matched_on: string[] }[];
  [key: string]: unknown;
};
export type Preview = {
  sheets: string[];
  sheet: string;
  owner_names: string[];
  ignored_columns: string[];
  counts: Record<string, number>;
  plan_digest: string;
  rows: {
    row: number;
    action: string;
    brand: string | null;
    source_ref: string | null;
    reasons: string[];
    changes: { field: string; old: unknown; new: unknown }[];
  }[];
};
export type Write = {
  kind: "save" | "remove" | "link" | "unlink" | "activity";
  id: string;
  body?: Record<string, unknown>;
};
// Keep phone numbers, names and emails out of proxy and server access logs.
function listOptions({ search, ...params }: Params) {
  return search
    ? { params, headers: { "X-BD-Search": encodeURIComponent(String(search)) } }
    : { params };
}
export type Script = {
  job_title: string;
  shop_line: string;
  messages: Record<
    | "first"
    | "reminder"
    | "welcome"
    | "consent_call"
    | "consent_zalo"
    | "no_thanks"
    | "opening"
    | "close_company"
    | "close_household",
    string
  >;
  answers: { question: string; answer: string }[];
};
export type ScriptState = { script: Script; updated_at: string | null };
export const bdService = {
  script: () => apiClient.get<ScriptState>(paths.script),
  // updated_at as it was read: the backend refuses to overwrite a newer script.
  saveScript: (body: ScriptState) =>
    apiClient.put<ScriptState>(paths.script, body),
  calls: (params: Params) =>
    apiClient.get<Page<Call>>(paths.calls, listOptions(params)),
  callsStats: (params: Params) =>
    apiClient.get<Calls>(paths.callsStats, { params }),
  leads: (params: Params) =>
    apiClient.get<Page<Lead>>(paths.leads, listOptions(params)),
  leadsStats: (params: Params) =>
    apiClient.get<Outreach>(paths.leadsStats, { params }),
  allocate: (body: {
    staff_ids: string[];
    tier: string | null;
    limit: number;
    plan_digest?: string;
  }) =>
    apiClient.post<{
      total: number;
      counts: Record<string, number>;
      plan_digest: string;
    }>(paths.allocate, body),
  staff: () => apiClient.get<Actor[]>(paths.staff),
  detail: (id: string) => apiClient.get<Detail>(paths.lead(id)),
  write: async ({ kind, id, body }: Write) => {
    switch (kind) {
      case "save":
        return id
          ? apiClient.patch(paths.lead(id), body)
          : apiClient.post(paths.leads, body);
      case "remove":
        return apiClient.delete(paths.lead(id));
      case "link":
        return apiClient.put(paths.link(id), body);
      case "unlink":
        return apiClient.delete(paths.link(id));
      case "activity":
        return apiClient.post(paths.activities(id), body);
    }
  },
  template: () => apiClient.getFile(paths.template),
  preview: (data: FormData) =>
    apiClient.post<Preview>(paths.preview, data, { timeout: 90000 }),
  confirm: (data: FormData) =>
    apiClient.post<{ counts: Record<string, number> }>(paths.confirm, data, {
      timeout: 120000,
    }),
};
