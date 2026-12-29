import { callOutcomes } from "./lead-call";
import { OutreachScript } from "./outreach-message";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { formatDateTime } from "@/lib/format-date";
import { useLead, useWrite } from "@/hooks/use-bd";
import type { Actor, Detail } from "@/services/bd.service";
import {
  useLabels,
  Phone,
  who,
  ErrorText,
  Options,
  control,
  card,
  tiers,
  statuses,
  eligibility,
} from "./shared";

const fields =
  "brand company_name tier segment online_only tax_code registered_on legal_rep registry_phone business_phone zalo email cash_flow_signal why_borrow check_before source eligibility eligibility_note consent_route owner_id status next_step next_step_on need_vnd month_needed".split(
    " ",
  );
const choices: Record<string, string[]> = {
  tier: tiers,
  online_only: ["YES", "NO"],
  eligibility,
  consent_route: ["NONE", "PARTNER", "OA_FOLLOWER", "INBOUND"],
  status: statuses,
  owner_id: [],
};
const defaults: Record<string, string> = {
  status: "NEW",
  eligibility: "CHECK",
  consent_route: "NONE",
};
function value(r: Detail | undefined, k: string) {
  const v = r?.[k];
  return typeof v === "boolean"
    ? v
      ? "YES"
      : "NO"
    : String(v ?? defaults[k] ?? "");
}
export function LeadPanel({
  id,
  staff,
  system,
  close,
}: {
  id: string;
  staff: Actor[];
  system: boolean;
  close: () => void;
}) {
  const { label, locale } = useLabels();
  const { data: r, error } = useLead(id);
  const write = useWrite();
  const [channel, setChannel] = useState("CALL");
  const [activity, setActivity] = useState(false);
  const pending = write.isPending;
  function link(user_id: string) {
    if (window.confirm(label("confirmLink")))
      write.mutate({ kind: "link", id, body: { user_id } });
  }
  return (
    <Sheet
      open
      onOpenChange={(v) => {
        if (!v) close();
      }}
    >
      <SheetContent className="w-full overflow-y-auto sm:max-w-2xl">
        <SheetHeader>
          <SheetTitle>{r?.brand ?? label(id ? "leads" : "add")}</SheetTitle>
          <SheetDescription>
            {r
              ? label(r.status) + " · " + label(r.consent_route)
              : label("brandRequired")}
          </SheetDescription>
        </SheetHeader>
        <div className="space-y-5 px-4 pb-8">
          <ErrorText error={error || write.error} />
          {r && (
            <>
              <section className={card}>
                <div className="flex flex-wrap gap-3">
                  <Phone status={r.status} value={r.business_phone} />
                  <Phone
                    status={r.status}
                    value={String(r.registry_phone ?? "")}
                  />
                  {r.zalo && (
                    <span>
                      Zalo <Phone status={r.status} value={r.zalo} />
                    </span>
                  )}
                </div>
                <dl className="grid grid-cols-2 gap-2 text-sm">
                  {[
                    "source_ref",
                    "first_contact_at",
                    "last_contact_at",
                    "converted_at",
                    "linked_at",
                    "created_at",
                    "updated_at",
                  ].map((k) => (
                    <div key={k}>
                      <dt className="text-muted-foreground">{label(k)}</dt>
                      <dd>
                        {(k === "source_ref"
                          ? r.source_ref
                          : formatDateTime(r[k] as string, locale)) || "—"}
                      </dd>
                    </div>
                  ))}
                </dl>
                {r.linked_user ? (
                  <>
                    <p>
                      {who(r.linked_user)} · {label("memberCalls")}
                    </p>
                    <Button
                      disabled={pending}
                      variant="outline"
                      onClick={() => {
                        if (window.confirm(label("unlink")))
                          write.mutate({ kind: "unlink", id });
                      }}
                    >
                      {label("unlink")}
                    </Button>
                  </>
                ) : r.status === "DO_NOT_CONTACT" ? (
                  <p className="text-destructive">{label("DO_NOT_CONTACT")}</p>
                ) : (
                  <>
                    <h3 className="font-medium">{label("suggestions")}</h3>
                    {r.suggestions.map((s) => (
                      <div
                        key={s.user.id}
                        className="flex flex-wrap justify-between gap-2 text-sm"
                      >
                        <span>
                          {who(s.user)} · {s.user.email}
                          <br />
                          {s.matched_on.map(label).join(", ")}
                        </span>
                        <Button
                          variant="outline"
                          disabled={pending}
                          onClick={() => link(s.user.id)}
                        >
                          {label("link")}
                        </Button>
                      </div>
                    ))}
                    <form
                      className="flex gap-2"
                      onSubmit={(e) => {
                        e.preventDefault();
                        link(
                          String(new FormData(e.currentTarget).get("user_id")),
                        );
                      }}
                    >
                      <input
                        className={control + " flex-1"}
                        required
                        name="user_id"
                        aria-label={label("user_id")}
                        placeholder={label("user_id")}
                      />
                      <Button variant="outline" disabled={pending}>
                        {label("link")}
                      </Button>
                    </form>
                    <Button
                      variant="outline"
                      onClick={() => setActivity(!activity)}
                    >
                      {label("log")}
                    </Button>
                    {activity && (
                      <form
                        className="grid gap-3"
                        onSubmit={(e) => {
                          e.preventDefault();
                          const body = Object.fromEntries(
                            new FormData(e.currentTarget),
                          );
                          if (!body.note) delete body.note;
                          if (!body.happened_at) delete body.happened_at;
                          else body.happened_at += ":00+07:00";
                          write.mutate(
                            { kind: "activity", id, body },
                            { onSuccess: () => setActivity(false) },
                          );
                        }}
                      >
                        {r.consent_route === "NONE" && (
                          <p role="alert" className="text-sm text-destructive">
                            {label("consentWarning")}
                          </p>
                        )}
                        <select
                          className={control}
                          name="channel"
                          value={channel}
                          onChange={(e) => setChannel(e.target.value)}
                          aria-label={label("channel")}
                        >
                          <Options
                            items={["CALL", "EMAIL", "ZALO", "FANPAGE"]}
                          />
                        </select>
                        <select
                          className={control}
                          name="outcome"
                          required
                          key={channel}
                          defaultValue=""
                          aria-label={label("outcome")}
                        >
                          <option value="" disabled>
                            {label("outcome")}
                          </option>
                          <Options
                            items={
                              channel === "CALL"
                                ? callOutcomes
                                : ["SENT", ...callOutcomes]
                            }
                          />
                        </select>
                        <label className="grid gap-1 text-sm">
                          {label("happened_at")}
                          <input
                            className={control}
                            type="datetime-local"
                            name="happened_at"
                          />
                        </label>
                        <textarea
                          className={control + " h-20"}
                          maxLength={500}
                          placeholder={label("note")}
                          aria-label={label("note")}
                          name="note"
                        />
                        <Button disabled={pending}>{label("save")}</Button>
                      </form>
                    )}
                  </>
                )}
              </section>
              {r.status !== "DO_NOT_CONTACT" && (
                <OutreachScript key={id} lead={r} system={system} />
              )}
              <details open>
                <summary className="cursor-pointer font-medium">
                  {label("history")} ({r.activities.length})
                </summary>
                {r.activities.map((a) => (
                  <article key={a.id} className="border-b py-3 text-sm">
                    <strong>
                      {label(a.channel)} · {label(a.outcome)}
                    </strong>
                    <p className="text-muted-foreground">
                      {formatDateTime(a.happened_at, locale)} ·{" "}
                      {who(staff.find((u) => u.id === a.actor_id))}
                    </p>
                    <p className="break-words">{a.note}</p>
                  </article>
                ))}
              </details>
            </>
          )}
          {(!id || r) && (
            <form
              key={id}
              className="grid gap-3 sm:grid-cols-2"
              onSubmit={(e) => {
                e.preventDefault();
                const body: Record<string, unknown> = {};
                for (const [k, v] of new FormData(e.currentTarget)) {
                  if (v === value(r, k)) continue;
                  body[k] = !v
                    ? null
                    : k === "online_only"
                      ? v === "YES"
                      : k === "need_vnd"
                        ? Number(v)
                        : v;
                }
                write.mutate({ kind: "save", id, body }, { onSuccess: close });
              }}
            >
              {fields.map((k) => {
                const props = {
                  name: k,
                  defaultValue: value(r, k),
                  className: control,
                  required: k === "brand",
                };
                const long = [
                  "source",
                  "why_borrow",
                  "check_before",
                  "cash_flow_signal",
                  "next_step",
                  "eligibility_note",
                ].includes(k);
                return (
                  <label
                    key={k + ":" + value(r, k)}
                    className={
                      "grid min-w-0 gap-1 text-sm " +
                      (long ? "sm:col-span-2" : "")
                    }
                  >
                    {label(k)}
                    {k === "brand" ? " *" : ""}
                    {choices[k] ? (
                      <select {...props}>
                        {!defaults[k] && <option value="">—</option>}
                        {k === "owner_id" &&
                          r?.owner &&
                          !staff.some((u) => u.id === r.owner_id) && (
                            <option value={r.owner.id}>{who(r.owner)}</option>
                          )}
                        <Options
                          items={choices[k].filter(
                            (v) => v !== "SIGNED_UP" || r?.status === v,
                          )}
                          staff={k === "owner_id" ? staff : []}
                        />
                      </select>
                    ) : long ? (
                      <textarea
                        {...props}
                        className={control + " h-16"}
                        maxLength={k === "source" ? 2000 : 1000}
                      />
                    ) : (
                      <input
                        {...props}
                        type={
                          k.endsWith("_on")
                            ? "date"
                            : k === "need_vnd"
                              ? "number"
                              : k === "email"
                                ? "email"
                                : "text"
                        }
                        min={k === "need_vnd" ? 1 : undefined}
                        maxLength={
                          [
                            "brand",
                            "company_name",
                            "legal_rep",
                            "registry_phone",
                            "business_phone",
                            "zalo",
                            "email",
                          ].includes(k)
                            ? 300
                            : 1000
                        }
                      />
                    )}
                  </label>
                );
              })}
              <div className="sticky bottom-0 flex gap-3 bg-background py-3 sm:col-span-2">
                <Button disabled={pending}>{label("save")}</Button>
                {system && id && (
                  <Button
                    type="button"
                    disabled={pending}
                    variant="destructive"
                    onClick={() => {
                      if (
                        window.confirm(
                          label(
                            r?.status === "DO_NOT_CONTACT"
                              ? "scrub"
                              : "confirmDelete",
                          ),
                        )
                      )
                        write.mutate(
                          { kind: "remove", id },
                          { onSuccess: close },
                        );
                    }}
                  >
                    {label("remove")}
                  </Button>
                )}
              </div>
            </form>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
