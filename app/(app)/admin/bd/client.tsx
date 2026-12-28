"use client";
import { Suspense, useState, useRef, useEffect } from "react";
import { useSearchParams } from "next/navigation";
import { useRequireAuth } from "@/hooks/use-authentication";
import { isAdminRole } from "@/services/authentication.service";
import { BD_CALL_OUTCOMES, type AdminUserRow } from "@/services/admin.service";
import type { Params, Actor, Counts, Lead } from "@/services/bd.service";
import { useReport, useStaff, useWorkbook } from "@/hooks/use-bd";
import { Button } from "@/components/ui/button";
import { formatDate, formatDateTime } from "@/lib/format-date";
import { AdminPageLoader } from "../_components/AdminPageLoader";
import { UserPreviewSheet } from "../_components/UserPreviewSheet";
import {
  Bars,
  Metrics,
  Table,
  Phone,
  ErrorText,
  useLabels,
  who,
  Options,
  control,
  Pager,
  tiers,
  statuses,
  eligibility,
} from "./shared";
import { LeadCallCell, LeadCallDialog, callOutcomes } from "./lead-call";
import { Allocator } from "./allocator";
import { LeadPanel } from "./lead-panel";
import { ImportPanel } from "./import-panel";

export default function AdminBdClient() {
  const { user, isLoading } = useRequireAuth();
  if (isLoading || !user || !isAdminRole(user.role)) return <AdminPageLoader />;
  return (
    <Suspense fallback={<AdminPageLoader />}>
      <Dashboard system={user.role === "SYSTEM_ADMIN"} />
    </Suspense>
  );
}
function Dashboard({ system }: { system: boolean }) {
  const tab =
    useSearchParams().get("tab") === "outreach" ? "outreach" : "calls";
  const { label } = useLabels();
  return (
    <main className="min-w-0 space-y-5">
      <h1 className="text-2xl font-semibold tracking-tight">{label(tab)}</h1>
      <p className="text-sm text-muted-foreground">{label("attribution")}</p>
      {tab === "calls" ? <Calls /> : <Leads system={system} />}
    </main>
  );
}
function useFilters() {
  const [params, set] = useState<Params>({});
  const [page, go] = useState(1);
  function update(key: string, v: string) {
    set((current) => {
      const next = { ...current };
      if (v) next[key] = v;
      else delete next[key];
      return next;
    });
    go(1);
  }
  return {
    params,
    page,
    go,
    update,
    reset: () => {
      set({});
      go(1);
    },
  };
}
function Filters({
  filters,
  staff,
  outreach = false,
}: {
  filters: ReturnType<typeof useFilters>;
  staff: Actor[];
  outreach?: boolean;
}) {
  const { label } = useLabels();
  const { params, update } = filters;
  const [search, setSearch] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  function field(key: string, options?: string[], type = "text") {
    const props = {
      className: control,
      value: params[key] ?? "",
      onChange: (e: { target: { value: string } }) =>
        update(key, e.target.value),
    };
    return (
      <label className="grid gap-1 text-xs">
        {label(key)}
        {options ? (
          <select {...props}>
            {key !== "sort" && <option value="">{label("all")}</option>}
            <Options
              items={options}
              staff={key === "caller_id" || key === "owner_id" ? staff : []}
            />
          </select>
        ) : (
          <input type={type} {...props} />
        )}
      </label>
    );
  }
  return (
    <div className="flex flex-wrap items-end gap-3">
      {outreach ? (
        <>
          {field("owner_id", ["none"])}
          {field("tier", tiers)}
          {field("eligibility", eligibility)}
          {field("status", statuses)}
          {field("call_outcome", ["NOT_CALLED", ...callOutcomes, "SENT"])}
          {field("next_step_due", ["true", "false"])}
          {field("sort", [
            "next_step",
            "recent_contact",
            "newest",
            "next_to_call",
            "recently_called",
          ])}
        </>
      ) : (
        <>
          {field("from", undefined, "date")}
          {field("to", undefined, "date")}
          {field("role", ["SME", "INVESTOR", "UNASSIGNED"])}
          {field("caller_id", [])}
          {field("outcome", [...BD_CALL_OUTCOMES])}
        </>
      )}
      <label className="grid gap-1 text-xs">
        {label("search")}
        <input
          type="search"
          className={control}
          maxLength={300}
          value={search}
          onChange={(e) => {
            const term = e.target.value;
            setSearch(term);
            clearTimeout(timer.current);
            timer.current = setTimeout(
              () => update("search", term.trim()),
              350,
            );
          }}
        />
      </label>
      <Button
        variant="outline"
        onClick={() => {
          clearTimeout(timer.current);
          setSearch("");
          filters.reset();
        }}
      >
        {label("reset")}
      </Button>
    </div>
  );
}
function Calls() {
  const f = useFilters();
  const { label, locale } = useLabels();
  const [member, open] = useState<AdminUserRow | null>(null);
  const scope = Object.fromEntries(
    Object.entries(f.params).filter(
      ([k]) => !["search", "outcome"].includes(k),
    ),
  );
  const stats = useReport("callsStats", scope);
  const callers = useReport("callsStats", {});
  const list = useReport("calls", { ...f.params, page: f.page });
  const s = stats.data;
  if ((stats.error as { status?: number })?.status === 404)
    return <ErrorText error={stats.error} />;
  const funnel = [
    "members_total",
    "people_called",
    "people_reached",
    "people_interested",
    "converted",
  ] as const;
  return (
    <>
      <Filters
        filters={f}
        staff={
          callers.data?.by_caller.flatMap((r) =>
            r.caller ? [r.caller] : [],
          ) ?? []
        }
      />
      <p className="text-xs text-muted-foreground">{label("callScope")}</p>
      <ErrorText error={stats.error || list.error} />
      {s && (
        <>
          <Metrics
            rows={[
              ["count", s.calls],
              ["people_called", s.people_called],
              ["people_reached", s.people_reached],
              ["already_converted", s.already_converted],
              ["converted", s.converted],
              [
                "conversion_rate",
                s.conversion_rate === null
                  ? "—"
                  : (100 * s.conversion_rate).toFixed(1) + "%",
              ],
            ]}
          />
          <div className="grid gap-4 lg:grid-cols-3">
            <Bars title="funnel" rows={funnel.map((k) => [label(k), s[k]])} />
            <Bars
              title="week"
              rows={s.by_week.map((r) => [
                formatDate(r.week_from, locale),
                r.calls,
              ])}
            />
            <Bars
              title="outcome"
              rows={s.by_outcome.map((r) => [label(r.outcome), r.calls])}
            />
          </div>
          <h2 className="font-semibold">{label("byCaller")}</h2>
          <Table
            headers={["caller_id", "count", "people_reached", "converted"]}
          >
            {s.by_caller.map((r) => (
              <tr key={r.caller?.id ?? "deleted"}>
                <td>{r.caller ? who(r.caller) : label("deleted")}</td>
                <td>{r.calls}</td>
                <td>{r.people_reached}</td>
                <td>{r.converted}</td>
              </tr>
            ))}
          </Table>
        </>
      )}
      <h2 className="font-semibold">{label("calls")}</h2>
      {list.isPending && <AdminPageLoader />}
      {list.data && (
        <>
          <Table
            headers={[
              "member",
              "called_at",
              "outcome",
              "note",
              "caller_id",
              "converted_at",
            ]}
          >
            {list.data.items.map((r) => (
              <tr
                key={r.id}
                className="cursor-pointer hover:bg-muted/50"
                onClick={() => open(r.user)}
              >
                <td>
                  <button
                    className="block text-left font-medium text-primary"
                    onClick={() => open(r.user)}
                  >
                    {who(r.user)}
                  </button>
                  <Phone value={r.user.phone} />
                </td>
                <td>{formatDateTime(r.called_at, locale)}</td>
                <td>{label(r.outcome)}</td>
                <td className="max-w-64 break-words">{r.note}</td>
                <td>{who(r.caller)}</td>
                <td>{formatDateTime(r.converted_at, locale) || "—"}</td>
              </tr>
            ))}
          </Table>
          <Pager data={list.data} go={f.go} />
        </>
      )}
      {member && (
        <UserPreviewSheet
          key={member.id}
          user={member}
          onOpenChange={(v) => {
            if (!v) open(null);
          }}
        />
      )}
    </>
  );
}
const steps = [
  "leads",
  "contacted",
  "interested",
  "signed_up",
  "converted",
] as const;
function Breakdown({
  title,
  rows,
}: {
  title: string;
  rows: [string, Counts][];
}) {
  return (
    <Table headers={[title, ...steps]}>
      {rows.map(([name, r], i) => (
        <tr key={i}>
          <td>{name}</td>
          {steps.map((k) => (
            <td key={k}>{r[k]}</td>
          ))}
        </tr>
      ))}
    </Table>
  );
}
function Leads({ system }: { system: boolean }) {
  const { label, locale } = useLabels();
  const f = useFilters();
  const { user } = useRequireAuth();
  const [allocating, setAllocating] = useState(false);
  const [callTarget, setCallTarget] = useState<Lead | null>(null);
  const [panel, open] = useState<string | null>(null);
  const [upload, setUpload] = useState(false);
  const staff = useStaff();
  const { template } = useWorkbook();
  const stats = useReport(
    "leadsStats",
    Object.fromEntries(
      Object.entries(f.params).filter(([k]) =>
        ["owner_id", "tier"].includes(k),
      ),
    ),
  );
  const list = useReport("leads", { ...f.params, page: f.page });
  // A chat action can remove rows from this filtered queue while the page is open.
  if (list.data && f.page > Math.max(1, list.data.total_pages)) {
    f.go(Math.max(1, list.data.total_pages));
  }
  const s = stats.data;
  if ((stats.error as { status?: number })?.status === 404)
    return <ErrorText error={stats.error} />;
  return (
    <>
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => open("")}>{label("add")}</Button>
        <Button
          variant="outline"
          disabled={!staff.data?.length}
          onClick={() => setAllocating(true)}
        >
          {label("allocate")}
        </Button>
        {user?.id && (
          <Button
            variant="outline"
            aria-pressed={f.params.owner_id === user.id}
            onClick={() =>
              f.update("owner_id", f.params.owner_id === user.id ? "" : user.id)
            }
          >
            {label("myLeads")}
          </Button>
        )}
        <Button
          variant="outline"
          disabled={template.isPending}
          onClick={() => template.mutate()}
        >
          {label("download")}
        </Button>
        {system && (
          <Button variant="outline" onClick={() => setUpload(true)}>
            {label("upload")}
          </Button>
        )}
      </div>
      {allocating && (
        <Allocator
          onQueueChange={() => f.go(1)}
          staff={staff.data ?? []}
          close={() => setAllocating(false)}
        />
      )}
      <Filters filters={f} staff={staff.data ?? []} outreach />
      <p className="text-xs text-muted-foreground">{label("leadScope")}</p>
      <ErrorText
        error={stats.error || list.error || template.error || staff.error}
      />
      {s && (
        <>
          <Metrics rows={steps.map((k) => [k, s[k]])} />
          <div className="grid gap-4 xl:grid-cols-[1fr_2fr]">
            <Bars title="funnel" rows={steps.map((k) => [label(k), s[k]])} />
            <div className="min-w-0 space-y-3">
              <Breakdown
                title="owner_id"
                rows={s.by_owner.map((r) => [who(r.owner), r])}
              />
              <Breakdown
                title="tier"
                rows={s.by_tier.map((r) => [r.tier ?? "—", r])}
              />
            </div>
          </div>
        </>
      )}
      {list.isPending && <AdminPageLoader />}
      {list.data && (
        <>
          <Table
            headers={[
              "brand",
              "tier",
              "business_phone",
              "call_outcome",
              "consent_route",
              "eligibility",
              "owner_id",
              "status",
              "next_step",
              "last_contact_at",
            ]}
          >
            {list.data.items.map((r) => (
              <tr
                key={r.id}
                className="cursor-pointer hover:bg-muted/50"
                onClick={() => open(r.id)}
              >
                <td className="min-w-44 max-w-64 break-words">
                  <button
                    className="block text-left font-medium text-primary"
                    onClick={() => open(r.id)}
                  >
                    {r.brand}
                  </button>
                  {r.company_name}
                </td>
                <td>{r.tier}</td>
                <td>
                  <Phone status={r.status} value={r.business_phone} />
                </td>
                <td>
                  <LeadCallCell lead={r} onLog={setCallTarget} />
                </td>
                <td>{label(r.consent_route)}</td>
                <td>{label(r.eligibility)}</td>
                <td>{who(r.owner)}</td>
                <td
                  className={
                    r.status === "DO_NOT_CONTACT" ? "text-destructive" : ""
                  }
                >
                  {label(r.status)}
                </td>
                <td>
                  {r.next_step}
                  <div>{formatDate(r.next_step_on, locale)}</div>
                </td>
                <td>{formatDateTime(r.last_contact_at, locale)}</td>
              </tr>
            ))}
          </Table>
          <Pager data={list.data} go={f.go} />
        </>
      )}
      {callTarget && (
        <LeadCallDialog
          key={callTarget.id}
          lead={callTarget}
          close={() => setCallTarget(null)}
        />
      )}
      {panel !== null && (
        <LeadPanel
          id={panel}
          system={system}
          staff={staff.data ?? []}
          close={() => open(null)}
        />
      )}
      {upload && (
        <ImportPanel staff={staff.data ?? []} close={() => setUpload(false)} />
      )}
    </>
  );
}
