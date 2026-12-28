import { useState } from "react";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetDescription,
  SheetTitle,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { useWorkbook } from "@/hooks/use-bd";
import type { Actor } from "@/services/bd.service";
import {
  useLabels,
  ErrorText,
  Table,
  Options,
  control,
  Metrics,
} from "./shared";
export function ImportPanel({
  staff,
  close,
}: {
  staff: Actor[];
  close: () => void;
}) {
  const { label } = useLabels();
  const { preview, confirm } = useWorkbook();
  const [file, choose] = useState<File>();
  const [owners, map] = useState<Record<string, string>>({});
  const p = preview.data;
  function display(field: string, value: unknown) {
    if (value == null) return "—";
    if (field === "owner_id")
      return staff.find((u) => u.id === value)?.email ?? "—";
    if (
      ["eligibility", "status", "consent_route", "online_only"].includes(field)
    )
      return label(String(value));
    return String(value);
  }
  const pending = preview.isPending || confirm.isPending;
  function form(sheet = "", mapping = owners) {
    const data = new FormData();
    if (file) data.append("file", file);
    if (sheet) data.append("sheet", sheet);
    data.append(
      "owner_map",
      JSON.stringify(
        Object.fromEntries(Object.entries(mapping).filter(([, v]) => v)),
      ),
    );
    return data;
  }
  const counts = confirm.data?.counts ?? p?.counts;
  return (
    <Sheet
      open
      onOpenChange={(v) => {
        if (!v && !confirm.isPending) close();
      }}
    >
      <SheetContent className="w-full overflow-y-auto sm:max-w-4xl">
        <SheetHeader>
          <SheetTitle>{label("upload")}</SheetTitle>
          <SheetDescription>{label("instructions")}</SheetDescription>
        </SheetHeader>
        <div className="space-y-4 p-4">
          {!confirm.data && (
            <div className="flex flex-wrap items-center gap-2">
              <input
                aria-label={label("upload")}
                type="file"
                accept=".xlsx"
                disabled={pending}
                onChange={(e) => {
                  choose(e.target.files?.[0]);
                  map({});
                  preview.reset();
                  confirm.reset();
                }}
              />
              <Button
                disabled={!file || pending}
                onClick={() => {
                  confirm.reset();
                  preview.mutate(form(p?.sheet));
                }}
              >
                {label("preview")}
              </Button>
            </div>
          )}
          <ErrorText error={preview.error || confirm.error} />
          {pending && <p role="status">{label("processing")}</p>}
          {counts && <Metrics rows={Object.entries(counts)} />}
          {confirm.data ? (
            <p role="status">{label("imported")}</p>
          ) : (
            p && (
              <>
                <label className="grid gap-1">
                  {label("sheet")}
                  <select
                    className={control}
                    disabled={pending}
                    value={p.sheet}
                    onChange={(e) => {
                      map({});
                      preview.mutate(form(e.target.value, {}));
                    }}
                  >
                    {p.sheets.map((x) => (
                      <option key={x}>{x}</option>
                    ))}
                  </select>
                </label>
                {p.ignored_columns?.length > 0 && (
                  <p>
                    {label("ignored")} {p.ignored_columns.join(", ")}
                  </p>
                )}
                {p.owner_names.map((name) => (
                  <label
                    className="flex items-center justify-between"
                    key={name}
                  >
                    {name}
                    <select
                      className={control}
                      disabled={pending}
                      value={owners[name] ?? ""}
                      onChange={(e) => {
                        const next = { ...owners, [name]: e.target.value };
                        map(next);
                        preview.mutate(form(p.sheet, next));
                      }}
                    >
                      <option value="">{label("none")}</option>
                      <Options staff={staff} />
                    </select>
                  </label>
                ))}
                <Table headers={["row", "brand", "action", "changes"]}>
                  {p.rows.map((r) => (
                    <tr key={r.row}>
                      <td>{r.row}</td>
                      <td>
                        {r.source_ref} · {r.brand}
                      </td>
                      <td>
                        {label(r.action)}
                        <p className="text-muted-foreground">
                          {r.reasons.map(label).join(", ")}
                        </p>
                      </td>
                      <td className="max-w-md break-words">
                        {r.changes.map((c) => (
                          <div key={c.field}>
                            {label(c.field)} · {display(c.field, c.old)} →{" "}
                            {display(c.field, c.new)}
                          </div>
                        ))}
                      </td>
                    </tr>
                  ))}
                </Table>
                <div className="sticky bottom-0 bg-background py-3">
                  <Button
                    disabled={pending || !p.rows.length || confirm.isError}
                    onClick={() => {
                      const data = form(p.sheet);
                      data.append("plan_digest", p.plan_digest);
                      confirm.mutate(data);
                    }}
                  >
                    {label("confirm")}
                  </Button>
                </div>
              </>
            )
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
