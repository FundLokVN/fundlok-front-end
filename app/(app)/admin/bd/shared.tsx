import type { ReactNode } from "react";
import type { Actor } from "@/services/bd.service";
import type { ApiError } from "@/lib/types";
import { useTranslations } from "@/lib/i18n";
import { Button } from "@/components/ui/button";
import { bdCallOutcomeLabel } from "../_components/bd-calls/bd-call-config";
export const control =
  "h-9 rounded-md border bg-background px-2 text-sm min-w-0 max-w-full";
export const card = "rounded-xl border bg-card p-4 space-y-3";
export const statuses = [
  "NEW",
  "CONTACTED",
  "INTERESTED",
  "SIGNED_UP",
  "NOT_INTERESTED",
  "DO_NOT_CONTACT",
];
export const eligibility = ["YES", "CHECK", "NO"];
export const tiers = ["A", "B", "C"];
export function useLabels() {
  const { t, locale } = useTranslations();
  function label(key: string) {
    if (tiers.includes(key)) return key;
    if (key === "call_outcome") return t("admin.table.bdCall");
    if (key === "NO_ANSWER") return bdCallOutcomeLabel(t, key);
    if (key === "NOT_CALLED") return t("admin.bdCall.notCalled");
    if (key === "BD_CALL_USE_USERS") return t("admin.bd.memberCalls");
    if (key === "next_to_call" || key === "recently_called")
      return t("admin.bdCall.sorts." + key);
    const id = "admin.bd." + key;
    return t(id) === id ? bdCallOutcomeLabel(t, key) : t(id);
  }
  return { label, locale };
}
export function ErrorText({ error }: { error: unknown }) {
  const { label } = useLabels();
  if (!error) return null;
  const { code, status, message } = error as ApiError;
  return (
    <p role="alert" className="rounded-md border p-3 text-sm">
      {label(
        code?.startsWith("BD_") || code === "USER_NOT_FOUND"
          ? code
          : status === 404 || status === 405
            ? "unavailable"
            : status === 422
              ? "invalid_row"
              : "error",
      )}
      {code === "BD_IMPORT_COLUMNS" && message && (
        <span className="block">{message}</span>
      )}
    </p>
  );
}
export function who(a?: Actor | null) {
  return a?.full_name || a?.email || "—";
}
export function Phone({
  value,
  status,
}: {
  value?: string | null;
  status?: string;
}) {
  if (status === "DO_NOT_CONTACT") return <span>{value}</span>;
  return value ? (
    <>
      {value
        .split(/((?:\+?84|0)(?:[ .()-]*[0-9]){8,10}(?![0-9]))/)
        .map((part, i) =>
          i % 2 === 1 ? (
            <a
              key={i}
              className="text-primary underline"
              href={"tel:" + part.replace(/[^+0-9]/g, "")}
              onClick={(e) => e.stopPropagation()}
            >
              {part}
            </a>
          ) : (
            part
          ),
        )}
    </>
  ) : null;
}
export function Options({
  items,
  staff = [],
}: {
  items?: string[];
  staff?: Actor[];
}) {
  const { label } = useLabels();
  return (
    <>
      {items?.map((x) => (
        <option key={x} value={x}>
          {label(x)}
        </option>
      ))}
      {staff.map((x) => (
        <option key={x.id} value={x.id}>
          {who(x)}
        </option>
      ))}
    </>
  );
}
export function Table({
  headers,
  children,
}: {
  headers: string[];
  children: ReactNode;
}) {
  const { label } = useLabels();
  return (
    <div className="overflow-x-auto rounded-lg border">
      <table className="w-full text-left text-sm [&_td]:p-3 [&_tr]:border-b [&_tr:last-child]:border-0">
        <thead className="bg-muted text-muted-foreground">
          <tr>
            {headers.map((h) => (
              <th className="whitespace-nowrap p-3 font-medium" key={h}>
                {label(h)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}
export function Bars({
  title,
  rows,
}: {
  title: string;
  rows: [string, number][];
}) {
  const { label } = useLabels();
  const max = Math.max(1, ...rows.map((r) => r[1]));
  return (
    <section className={card}>
      <h2 className="font-semibold">{label(title)}</h2>
      <div className="max-h-64 space-y-3 overflow-y-auto">
        {rows.length === 0 && <p>{label("empty")}</p>}
        {rows.map(([key, n]) => (
          <div key={key} className="text-sm">
            <div className="flex justify-between">
              <span>{key}</span>
              <strong>{n}</strong>
            </div>
            <div className="mt-1 h-2 rounded bg-muted">
              <div
                className="h-full rounded bg-primary"
                style={{ width: (100 * n) / max + "%" }}
              />
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
export function Metrics({ rows }: { rows: [string, number | string][] }) {
  const { label } = useLabels();
  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:flex">
      {rows.map(([k, v]) => (
        <div key={k} className="flex-1 rounded-xl border bg-card p-3">
          <div className="text-xs text-muted-foreground">{label(k)}</div>
          <div className="mt-2 text-2xl font-semibold tabular-nums">{v}</div>
        </div>
      ))}
    </div>
  );
}
export function Pager({
  data,
  go,
}: {
  data: { page: number; total: number; total_pages: number };
  go: (n: number) => void;
}) {
  const { label } = useLabels();
  return data.total ? (
    <div className="flex flex-wrap items-center justify-end gap-3 text-sm">
      <span>
        {label("total")} {data.total}
      </span>
      <Button
        variant="outline"
        disabled={data.page === 1}
        onClick={() => go(data.page - 1)}
      >
        ‹ {label("prev")}
      </Button>
      {data.page} / {data.total_pages}
      <Button
        variant="outline"
        disabled={data.page >= data.total_pages}
        onClick={() => go(data.page + 1)}
      >
        {label("next")} ›
      </Button>
    </div>
  ) : (
    <p>{label("empty")}</p>
  );
}
