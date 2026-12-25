"use client";

import { useEffect, useState } from "react";
import { useAdminOverview } from "@/hooks/use-admin";
import {
  ADMIN_USER_SORTS,
  BD_CALL_FILTERS,
  BD_CALL_NOT_CALLED,
  NAME_CHECK_ANY,
  NAME_CHECK_FILTERS,
  type AdminMode,
  type AdminProjectRow,
  type AdminUserRow,
  type AdminUserSort,
  type BdCallFilter,
  type NameCheckFilter,
} from "@/services/admin.service";
import { Search, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { DataTable, type Column } from "./DataTable";
import { TablePager } from "./TablePager";
import { ProjectPreviewSheet } from "./ProjectPreviewSheet";
import { UserPreviewSheet } from "./UserPreviewSheet";
import { BdCallCell } from "./bd-calls/BdCallCell";
import { LogCallDialog } from "./bd-calls/LogCallDialog";
import {
  bdCallOutcomeLabel,
  type BdCallTarget,
} from "./bd-calls/bd-call-config";
import { NameCheckReasons, nameCheckLabel } from "./NameCheckReasons";
import { useUserFilters } from "../users/use-user-filters";
import { NO_USER_FILTERS, type UserFilters } from "../users/user-filters";
import { useTranslations } from "@/lib/i18n";
import { cn, getInitials } from "@/lib/utils";
import { enumLabel, roleLabel } from "@/lib/enum-labels";
import { formatDate as formatLocaleDate } from "@/lib/format-date";
import { industryLabel } from "@/lib/industry-label";
import { formatVietnameseMobile } from "@/lib/phone-verification";

const PAGE_SIZE = 14;

type TranslateFn = (
  key: string,
  values?: Record<string, string | number>,
) => string;

// The app's locale, not the browser's: toLocaleDateString(undefined) printed
// an English month on the Vietnamese site for anyone with an English browser.
function formatDate(value: string | null | undefined, locale: string) {
  return formatLocaleDate(value, locale) || "—";
}

function statusVariant(status: string) {
  const s = status?.toUpperCase();
  if (s === "ACTIVE") return "default" as const;
  if (s === "SUSPENDED" || s === "INACTIVE") return "destructive" as const;
  return "secondary" as const;
}

// Column configs — each table just declares how to render its cells.
// Built with `t` so the headers localize with the active language.
// `onLogCall` is set once the backend reports the BD call log; an older one
// gets no call column at all.
const buildUserColumns = (
  t: TranslateFn,
  locale: string,
  onLogCall?: (user: AdminUserRow) => void,
): Column<AdminUserRow>[] => [
  {
    key: "name",
    header: t("admin.table.name"),
    sortValue: (u) => u.full_name || u.email,
    filterValue: (u) => u.full_name || "",
    // A <span>, not a <div>: the table wraps this cell in the row's button.
    render: (u) => (
      <span className="flex items-center gap-3">
        <Avatar className="h-8 w-8 shrink-0">
          <AvatarImage
            src={u.avatar_url ?? undefined}
            alt={u.full_name ?? ""}
          />
          <AvatarFallback className="bg-primary/10 text-xs font-semibold text-primary">
            {getInitials(u.full_name)}
          </AvatarFallback>
        </Avatar>
        <span className="flex flex-col items-start gap-1">
          <span className="font-medium text-foreground">
            {u.full_name || "—"}
          </span>
          <NameCheckReasons reasons={u.name_check_reasons} t={t} />
        </span>
      </span>
    ),
  },
  {
    key: "email",
    header: t("admin.table.email"),
    cellClassName: "text-muted-foreground",
    render: (u) => u.email,
  },
  {
    key: "role",
    header: t("admin.table.role"),
    filterType: "select",
    render: (u) => <Badge variant="outline">{roleLabel(t, u.role)}</Badge>,
  },
  {
    key: "status",
    header: t("admin.table.status"),
    filterType: "select",
    render: (u) => (
      <Badge variant={statusVariant(u.status)}>
        {enumLabel(t, "userStatus", u.status)}
      </Badge>
    ),
  },
  {
    key: "phone",
    header: t("admin.table.phone"),
    filterType: "select",
    // Filtered by its state (verified / not verified / none), not the number.
    filterValue: (u) => t(phoneStateKey(u)),
    sortValue: (u) => u.phone ?? "",
    render: (u) => <PhoneCell user={u} t={t} locale={locale} />,
  },
  ...(onLogCall
    ? [
        {
          key: "bdCall",
          header: t("admin.table.bdCall"),
          filterType: "select" as const,
          // Filtered by the latest outcome on this page; the toolbar filter
          // asks the server across every page. Staff show a dash, which the
          // table leaves out of the options.
          filterValue: (u: AdminUserRow) =>
            isStaff(u.role)
              ? "—"
              : u.last_call_outcome
                ? bdCallOutcomeLabel(t, u.last_call_outcome)
                : t("admin.bdCall.notCalled"),
          sortValue: (u: AdminUserRow) => u.last_called_at ?? "",
          render: (u: AdminUserRow) => (
            <BdCallCell user={u} t={t} locale={locale} onLog={onLogCall} />
          ),
        },
      ]
    : []),
  {
    key: "consent",
    header: t("admin.table.consent"),
    filterType: "select",
    render: (u) => <ConsentBadge state={u.consent_status} t={t} />,
  },
  {
    key: "joined",
    header: t("admin.table.joined"),
    cellClassName: "text-muted-foreground",
    sortValue: (u) => u.created_at,
    render: (u) => formatDate(u.created_at, locale),
  },
];

/** The options, plus the chosen value when the counts do not list it. */
function withChosen(options: string[], chosen: string): string[] {
  return chosen === "all" || options.includes(chosen)
    ? options
    : [...options, chosen];
}

function phoneStateKey(u: AdminUserRow): string {
  if (!u.phone) return "admin.phone.missing";
  return u.phone_verified_at
    ? "admin.phone.verified"
    : "admin.phone.unverified";
}

// The phone column: the number, and whether a one-time code proved it. SMEs
// and investors must (the phone gate); an admin without one shows a dash.
function PhoneCell({
  user,
  t,
  locale,
}: {
  user: AdminUserRow;
  t: TranslateFn;
  locale: string;
}) {
  if (!user.phone) {
    return isStaff(user.role) ? (
      <span className="text-muted-foreground">—</span>
    ) : (
      <Badge variant="secondary">{t("admin.phone.missing")}</Badge>
    );
  }
  const verified = !!user.phone_verified_at;
  return (
    <div className="flex flex-col items-start gap-1">
      <span className="whitespace-nowrap tabular-nums text-foreground">
        {formatVietnameseMobile(user.phone)}
      </span>
      <Badge
        variant="outline"
        title={
          verified
            ? t("admin.phone.verifiedOn").replace(
                "{date}",
                formatDate(user.phone_verified_at, locale),
              )
            : undefined
        }
        className={
          verified
            ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
            : "border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-400"
        }
      >
        {verified ? t("admin.phone.verified") : t("admin.phone.unverified")}
      </Badge>
    </div>
  );
}

function isStaff(role: string | null | undefined): boolean {
  return role === "ADMIN" || role === "SYSTEM_ADMIN";
}

// The Terms & data consent column: accepted, still owed, or not asked
// (admins). Nothing at all from a backend that predates consent.
function ConsentBadge({
  state,
  t,
}: {
  state: AdminUserRow["consent_status"];
  t: TranslateFn;
}) {
  if (!state) return null;
  if (state === "NOT_APPLICABLE") {
    return <span className="text-muted-foreground">—</span>;
  }
  return state === "ACCEPTED" ? (
    <Badge
      variant="outline"
      className="border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
    >
      {t("admin.consent.accepted")}
    </Badge>
  ) : (
    <Badge
      variant="outline"
      className="border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-400"
    >
      {t("admin.consent.required")}
    </Badge>
  );
}

const buildProjectColumns = (
  t: TranslateFn,
  locale: string,
): Column<AdminProjectRow>[] => [
  {
    key: "legal_name",
    header: t("admin.table.legalName"),
    cellClassName: "font-medium text-foreground",
    render: (p) => p.legal_name,
  },
  {
    key: "industry",
    header: t("admin.table.industry"),
    cellClassName: "text-muted-foreground",
    filterType: "select",
    render: (p) => industryLabel(p.industry, t) || "—",
  },
  {
    key: "status",
    header: t("admin.table.status"),
    filterType: "select",
    render: (p) => (
      <Badge variant={statusVariant(p.status)}>
        {enumLabel(t, "projectStatus", p.status)}
      </Badge>
    ),
  },
  {
    key: "created",
    header: t("admin.table.created"),
    cellClassName: "text-muted-foreground",
    sortValue: (p) => p.created_at,
    render: (p) => formatDate(p.created_at, locale),
  },
];

/**
 * The filtered, paginated admin table for one `mode` — plus the preview panel
 * a row opens.
 *
 * Users and projects live on their own sidebar routes (`/admin/users`,
 * `/admin/projects`) rather than behind an in-page toggle, so this component
 * never switches modes: it is mounted per route. Callers must only render it
 * once the admin guard has passed — the query is enabled unconditionally here.
 */
export function AdminDirectory({ mode }: { mode: AdminMode }) {
  return mode === "users" ? <UsersDirectory /> : <ProjectsDirectory />;
}

/** Users: the filters live in the page's URL, so a link can set them. */
function UsersDirectory() {
  const { filters, setFilters, visit } = useUserFilters();
  return (
    <Directory
      key={visit}
      mode="users"
      filters={filters}
      onFiltersChange={setFilters}
    />
  );
}

/** Projects: only the status applies, and it resets on leaving the page. */
function ProjectsDirectory() {
  const [filters, setFilters] = useState(NO_USER_FILTERS);
  return (
    <Directory mode="projects" filters={filters} onFiltersChange={setFilters} />
  );
}

function Directory({
  mode,
  filters,
  onFiltersChange,
}: {
  mode: AdminMode;
  filters: UserFilters;
  onFiltersChange: (next: UserFilters) => void;
}) {
  const { t, locale } = useTranslations();
  // "all" = no filter.
  const { status, role, callOutcome, nameCheck, sort } = filters;

  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  // Which project the preview panel is showing; null = closed.
  const [previewProjectId, setPreviewProjectId] = useState<string | null>(null);
  // The row the user panel was opened from; null = closed. The panel reads the
  // live row from the list below and falls back to this copy only once the
  // row has left the page (a call logged under the "Not called" filter).
  const [previewUser, setPreviewUser] = useState<AdminUserRow | null>(null);
  const [industryInput, setIndustryInput] = useState("");
  const [industry, setIndustry] = useState("");
  // Who the log-call dialog is open for; null = closed. Held here, not in the
  // row: a dialog rendered inside a clickable row would bubble its clicks to
  // the row and open the user panel too.
  const [callTarget, setCallTarget] = useState<BdCallTarget | null>(null);

  const changeFilters = (change: Partial<UserFilters>) => {
    onFiltersChange({ ...filters, ...change });
    setPage(1);
  };

  // Debounce the free-text inputs; reset to the first page whenever they change.
  useEffect(() => {
    const id = setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 350);
    return () => clearTimeout(id);
  }, [searchInput]);

  useEffect(() => {
    const id = setTimeout(() => {
      setIndustry(industryInput.trim());
      setPage(1);
    }, 350);
    return () => clearTimeout(id);
  }, [industryInput]);

  const {
    data,
    isLoading: isOverviewLoading,
    isError,
    isFetching,
    refetch,
  } = useAdminOverview({
    mode,
    page,
    page_size: PAGE_SIZE,
    search: search || undefined,
    status: status !== "all" ? status : undefined,
    // role applies to users mode only; industry to projects mode only.
    role: mode === "users" && role !== "all" ? role : undefined,
    industry: mode === "projects" && industry ? industry : undefined,
    call_outcome:
      mode === "users" && callOutcome !== "all" ? callOutcome : undefined,
    name_check: mode === "users" && nameCheck !== "all" ? nameCheck : undefined,
    sort: mode === "users" && sort !== "joined" ? sort : undefined,
  });

  const stats = data?.stats;
  const table = data?.table;
  const rows = table?.items ?? [];
  const total = table?.total ?? rows.length;

  // Logging calls under a filter empties pages as rows drop out of it; step
  // back to the new last page instead of showing "Page 3 of 2".
  const lastPage = Math.ceil(total / PAGE_SIZE);
  if (table && rows.length === 0 && lastPage >= 1 && page > lastPage) {
    setPage(lastPage);
  }

  // The open panel follows the list's row; the copy in state only stands in
  // once the row has left the page, so keep it at the last version seen.
  const liveRow = previewUser
    ? (rows as AdminUserRow[]).find((u) => u.id === previewUser.id)
    : undefined;
  if (liveRow && liveRow !== previewUser) {
    setPreviewUser(liveRow);
  }
  const liveUser = liveRow ?? previewUser;

  // Filter options come from the stats maps (global counts, so they stay
  // stable while filtering) — only keys that exist in the DB are present.
  // A link can ask for one that no account has: list it too, or the filter
  // would look empty.
  const statusOptions = withChosen(
    Object.keys(
      (mode === "users" ? stats?.users_by_status : stats?.projects_by_status) ??
        {},
    ),
    status,
  );
  const roleOptions = withChosen(Object.keys(stats?.users_by_role ?? {}), role);
  // Present only on a backend with the BD call log; without it the call
  // column, filter and order stay hidden rather than doing nothing.
  const callCounts = stats?.users_by_call_outcome;
  const callLogSupported = mode === "users" && callCounts !== undefined;
  const callOptionLabel = (value: BdCallFilter) => {
    const label =
      value === BD_CALL_NOT_CALLED
        ? t("admin.bdCall.notCalled")
        : bdCallOutcomeLabel(t, value);
    return t("admin.bdCall.optionCount")
      .replace("{label}", label)
      .replace("{count}", String(callCounts?.[value] ?? 0));
  };
  // Present only on a backend with the name check, like the call counts above.
  const nameCheckFilters = stats?.name_check_filters;
  const openLogCall = (u: AdminUserRow) =>
    setCallTarget({
      id: u.id,
      name: u.full_name || u.email,
      phone: u.phone ?? null,
      lastOutcome: u.last_call_outcome ?? null,
    });

  return (
    <>
      <div className="rounded-lg border bg-card">
        <div className="flex flex-col gap-3 border-b p-4 sm:flex-row sm:items-center sm:justify-between">
          {/* Filters + search */}
          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
            {/* Status — both modes */}
            <Select
              value={status}
              onValueChange={(v) => changeFilters({ status: v })}
            >
              <SelectTrigger
                size="sm"
                className="w-full sm:w-40"
                aria-label={t("admin.table.status")}
              >
                <SelectValue placeholder={t("admin.table.status")} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">
                  {t("admin.table.allStatuses")}
                </SelectItem>
                {statusOptions.map((s) => (
                  <SelectItem key={s} value={s}>
                    {enumLabel(
                      t,
                      mode === "users" ? "userStatus" : "projectStatus",
                      s,
                    )}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {/* Role — users mode only */}
            {mode === "users" && (
              <Select
                value={role}
                onValueChange={(v) => changeFilters({ role: v })}
              >
                <SelectTrigger
                  size="sm"
                  className="w-full sm:w-40"
                  aria-label={t("admin.table.role")}
                >
                  <SelectValue placeholder={t("admin.table.role")} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">
                    {t("admin.table.allRoles")}
                  </SelectItem>
                  {roleOptions.map((r) => (
                    <SelectItem key={r} value={r}>
                      {roleLabel(t, r)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}

            {/* BD call outcome and order — users mode, call-log backends only */}
            {callLogSupported && (
              <>
                <Select
                  value={callOutcome}
                  onValueChange={(v) =>
                    changeFilters({ callOutcome: v as BdCallFilter | "all" })
                  }
                >
                  <SelectTrigger
                    size="sm"
                    className="w-full sm:w-48"
                    aria-label={t("admin.bdCall.filterLabel")}
                  >
                    <SelectValue placeholder={t("admin.bdCall.filterLabel")} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">
                      {t("admin.bdCall.anyCallStatus")}
                    </SelectItem>
                    {BD_CALL_FILTERS.map((value) => (
                      <SelectItem key={value} value={value}>
                        {callOptionLabel(value)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <Select
                  value={sort}
                  onValueChange={(v) =>
                    changeFilters({ sort: v as AdminUserSort })
                  }
                >
                  <SelectTrigger
                    size="sm"
                    className="w-full sm:w-44"
                    aria-label={t("admin.bdCall.sortLabel")}
                  >
                    <SelectValue placeholder={t("admin.bdCall.sortLabel")} />
                  </SelectTrigger>
                  <SelectContent>
                    {ADMIN_USER_SORTS.map((value) => (
                      <SelectItem key={value} value={value}>
                        {t(`admin.bdCall.sorts.${value}`)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </>
            )}

            {/* Names worth checking — users mode, name-check backends only */}
            {mode === "users" && nameCheckFilters && (
              <Select
                value={nameCheck}
                onValueChange={(v) =>
                  changeFilters({ nameCheck: v as NameCheckFilter | "all" })
                }
              >
                <SelectTrigger
                  size="sm"
                  className="w-full sm:w-52"
                  aria-label={t("admin.nameCheck.filterLabel")}
                >
                  <SelectValue placeholder={t("admin.nameCheck.filterLabel")} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">
                    {t("admin.nameCheck.anyName")}
                  </SelectItem>
                  {NAME_CHECK_FILTERS.filter((value) =>
                    nameCheckFilters.includes(value),
                  ).map((value) => (
                    <SelectItem key={value} value={value}>
                      {value === NAME_CHECK_ANY
                        ? t("admin.nameCheck.namesToCheck")
                        : nameCheckLabel(t, value)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}

            {/* Industry — projects mode only */}
            {mode === "projects" && (
              <Input
                value={industryInput}
                onChange={(e) => setIndustryInput(e.target.value)}
                aria-label={t("admin.table.industryPlaceholder")}
                placeholder={t("admin.table.industryPlaceholder")}
                className="w-full sm:w-40"
              />
            )}
          </div>

          {/* Search + Refetch */}
          <div className="flex items-center gap-2">
            <div className="relative min-w-0 flex-1 sm:w-64 sm:flex-initial">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder={
                  mode === "users"
                    ? t("admin.table.searchUsers")
                    : t("admin.table.searchProjects")
                }
                aria-label={t(
                  mode === "users"
                    ? "admin.table.searchUsers"
                    : "admin.table.searchProjects",
                )}
                className="pl-9"
              />
            </div>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void refetch()}
              disabled={isFetching}
              aria-label={t("admin.table.refresh")}
              className="h-9 shrink-0 gap-1.5 px-3 text-xs"
            >
              <RefreshCw
                className={cn("h-3.5 w-3.5", isFetching && "animate-spin")}
              />
              <span className="hidden sm:inline">
                {t("admin.table.refresh")}
              </span>
            </Button>
          </div>
        </div>

        {isError && !data ? (
          <div className="flex flex-col items-center gap-3 p-6 text-center">
            <p role="alert" className="text-sm text-destructive">
              {t("admin.table.loadFailed")}
            </p>
            <Button
              variant="outline"
              size="sm"
              onClick={() => void refetch()}
              disabled={isFetching}
            >
              {t("admin.table.refresh")}
            </Button>
          </div>
        ) : mode === "users" ? (
          <DataTable<AdminUserRow>
            columns={buildUserColumns(
              t,
              locale,
              callLogSupported ? openLogCall : undefined,
            )}
            rows={rows as AdminUserRow[]}
            getRowKey={(u) => u.id}
            isLoading={isOverviewLoading}
            isFetching={isFetching}
            emptyMessage={t("admin.table.noUsers")}
            onRowClick={(u) => setPreviewUser(u)}
            // The call column puts a button in each row.
            rowActivation={callLogSupported ? "cell" : "row"}
            getRowLabel={(u) => {
              const label = t("admin.userPreview.openRow").replace(
                "{name}",
                u.full_name || u.email,
              );
              // The label replaces what the row shows for screen readers, so
              // it has to carry the reasons too.
              const reasons = u.name_check_reasons ?? [];
              return reasons.length
                ? `${label}. ${t("admin.nameCheck.namesToCheck")}: ${reasons
                    .map((reason) => nameCheckLabel(t, reason))
                    .join(", ")}`
                : label;
            }}
          />
        ) : (
          <DataTable<AdminProjectRow>
            columns={buildProjectColumns(t, locale)}
            rows={rows as AdminProjectRow[]}
            getRowKey={(p) => p.id}
            isLoading={isOverviewLoading}
            isFetching={isFetching}
            emptyMessage={t("admin.table.noProjects")}
            onRowClick={(p) => setPreviewProjectId(p.id)}
            getRowLabel={(p) =>
              t("admin.preview.openRow").replace("{name}", p.legal_name)
            }
          />
        )}

        {(!isError || data) && (
          <TablePager
            page={page}
            pageSize={PAGE_SIZE}
            total={total}
            unit={t(
              mode === "users"
                ? "admin.pagination.users"
                : "admin.pagination.projects",
            )}
            isFetching={isFetching}
            onPageChange={setPage}
          />
        )}
      </div>

      {/* Opened by clicking a project row. Renders nothing until then — the
          detail query is gated on projectId, so the list view stays one
          request. */}
      {mode === "projects" && (
        <ProjectPreviewSheet
          projectId={previewProjectId}
          onOpenChange={(open) => {
            if (!open) setPreviewProjectId(null);
          }}
        />
      )}

      {mode === "users" && (
        <UserPreviewSheet
          key={previewUser?.id}
          user={liveUser}
          onOpenChange={(open) => {
            if (!open) setPreviewUser(null);
          }}
        />
      )}

      {/* Opened by a row's call button. Keyed so each user starts with an
          empty form. */}
      {callLogSupported && (
        <LogCallDialog
          key={callTarget?.id ?? "closed"}
          target={callTarget}
          onOpenChange={(open) => {
            if (!open) setCallTarget(null);
          }}
        />
      )}
    </>
  );
}
