import {
  ADMIN_USER_ROLE_FILTERS,
  ADMIN_USER_SORTS,
  ADMIN_USER_STATUS_FILTERS,
  BD_CALL_FILTERS,
  NAME_CHECK_FILTERS,
  type AdminUserSort,
  type BdCallFilter,
  type NameCheckFilter,
} from "@/services/admin.service";

// The Users page's filters and their place in its URL (backend
// docs/specs/admin/user-name-check.md §4). The names and values are the API's
// own, so a link built there, by Ask FundLok for one, opens the page filtered.
//
// The search box is left out on purpose: it can hold a person's name, which
// must never end up in a URL.

/** "all" = no filter (Radix Select cannot use an empty-string value). */
export interface UserFilters {
  status: string;
  role: string;
  callOutcome: BdCallFilter | "all";
  nameCheck: NameCheckFilter | "all";
  sort: AdminUserSort;
}

export const NO_USER_FILTERS: UserFilters = {
  status: "all",
  role: "all",
  callOutcome: "all",
  nameCheck: "all",
  sort: "joined",
};

function known<T extends string>(
  value: string | null,
  values: readonly T[],
): T | undefined {
  return values.find((candidate) => candidate === value);
}

/** The filters a URL asks for. Anything but a known value is ignored. */
export function parseUserFilters(
  params: Pick<URLSearchParams, "get">,
): UserFilters {
  return {
    status: known(params.get("status"), ADMIN_USER_STATUS_FILTERS) ?? "all",
    role: known(params.get("role"), ADMIN_USER_ROLE_FILTERS) ?? "all",
    callOutcome: known(params.get("call_outcome"), BD_CALL_FILTERS) ?? "all",
    nameCheck: known(params.get("name_check"), NAME_CHECK_FILTERS) ?? "all",
    sort: known(params.get("sort"), ADMIN_USER_SORTS) ?? "joined",
  };
}

/** The query string for these filters, without the ones left at their default. */
export function userFiltersQuery(filters: UserFilters): string {
  const params = new URLSearchParams();
  if (filters.role !== "all") params.set("role", filters.role);
  if (filters.status !== "all") params.set("status", filters.status);
  if (filters.callOutcome !== "all") {
    params.set("call_outcome", filters.callOutcome);
  }
  if (filters.nameCheck !== "all") params.set("name_check", filters.nameCheck);
  if (filters.sort !== "joined") params.set("sort", filters.sort);
  return params.toString();
}
