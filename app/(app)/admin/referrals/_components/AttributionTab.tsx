"use client";

import { useState } from "react";
import { Info, Loader2, Search } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useReferralAttribution } from "@/hooks/use-admin-referrals";
import { formatCurrency } from "@/lib/format-currency";
import { formatDateTime } from "@/lib/format-date";
import { useTranslations } from "@/lib/i18n";
import { adminReferralErrorMessage } from "@/lib/referral-errors";
import { cn } from "@/lib/utils";
import type { AttributionView } from "@/services/admin-referrals.service";

const K = "admin.referrals.attribution";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function shortId(id: string | null): string {
  return id ? id.slice(0, 8) : "—";
}

/**
 * Support look-up: who referred a customer, every change to it (the
 * append-only audit trail) and the commission written against it. Each look-up
 * is audited on the backend. Corrections are off (CORRECTION_DISABLED) until
 * their rules are signed off, so nothing here changes data.
 */
export function AttributionTab({
  initialUserId,
}: {
  initialUserId: string | null;
}) {
  const { t, locale } = useTranslations();
  const [input, setInput] = useState(initialUserId ?? "");
  const [userId, setUserId] = useState<string | null>(
    initialUserId && UUID.test(initialUserId) ? initialUserId : null,
  );
  const [invalid, setInvalid] = useState(false);
  const attribution = useReferralAttribution(userId);

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const value = input.trim();
    if (!UUID.test(value)) {
      setInvalid(true);
      return;
    }
    setInvalid(false);
    setUserId(value);
  };

  return (
    <div className="space-y-4">
      <form
        onSubmit={submit}
        className="flex flex-col gap-2 rounded-lg border bg-card p-4 sm:flex-row sm:items-end"
      >
        <div className="flex-1 space-y-1">
          <Label htmlFor="referral-lookup-user" className="text-xs">
            {t(`${K}.userId`)}
          </Label>
          <Input
            id="referral-lookup-user"
            value={input}
            onChange={(event) => setInput(event.target.value)}
            placeholder="00000000-0000-0000-0000-000000000000"
            className="font-mono"
            aria-invalid={invalid}
          />
          {invalid && (
            <p className="text-xs text-destructive">{t(`${K}.invalidId`)}</p>
          )}
        </div>
        <Button type="submit" size="sm" className="gap-1.5">
          <Search className="h-4 w-4" />
          {t(`${K}.lookUp`)}
        </Button>
      </form>

      <p className="flex items-start gap-2 rounded-lg border border-border bg-muted/30 p-3 text-xs text-muted-foreground">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        {t(`${K}.correctionsOff`)}
      </p>

      {attribution.isLoading && (
        <div className="flex justify-center py-6">
          <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
        </div>
      )}
      {attribution.isError && (
        <p role="alert" className="text-sm text-destructive">
          {adminReferralErrorMessage(attribution.error, t, locale)}
        </p>
      )}
      {attribution.data && (
        <AttributionDetails view={attribution.data} locale={locale} />
      )}
    </div>
  );
}

function AttributionDetails({
  view,
  locale,
}: {
  view: AttributionView;
  locale: string;
}) {
  const { t } = useTranslations();
  return (
    <div className="space-y-4">
      <div className="rounded-lg border bg-card p-4">
        <dl className="grid gap-3 text-sm sm:grid-cols-2">
          <Field label={t(`${K}.status`)}>
            <Badge variant="outline" className="rounded-full">
              {t(`${K}.statusValue.${view.status}`)}
            </Badge>
          </Field>
          <Field label={t(`${K}.referrer`)}>
            {view.referrer ? (
              <>
                {view.referrer.full_name ?? shortId(view.referrer.user_id)}
                {view.referrer.is_staff && (
                  <span className="text-muted-foreground">
                    {" "}
                    · {t(`${K}.staff`)}
                  </span>
                )}
                <span className="block font-mono text-xs text-muted-foreground">
                  {view.referrer.user_id}
                </span>
              </>
            ) : (
              "—"
            )}
          </Field>
          <Field label={t(`${K}.side`)}>
            {view.side ? t(`admin.referrals.side.${view.side}`) : "—"}
          </Field>
          <Field label={t(`${K}.source`)}>
            {view.source ? t(`${K}.sourceValue.${view.source}`) : "—"}
          </Field>
          <Field label={t(`${K}.lockedAt`)}>
            {view.locked_at ? formatDateTime(view.locked_at, locale) : "—"}
          </Field>
          <Field label={t(`${K}.version`)}>{view.version}</Field>
        </dl>
      </div>

      <section className="space-y-2">
        <h3 className="text-sm font-semibold text-foreground">
          {t(`${K}.changesTitle`)}
        </h3>
        {view.changes.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {t(`${K}.noChanges`)}
          </p>
        ) : (
          <ol className="divide-y rounded-lg border bg-card text-sm">
            {view.changes.map((change) => (
              <li key={change.id} className="space-y-0.5 px-3 py-2">
                <p>
                  {t(`${K}.changeLine`, {
                    from: shortId(change.from_referrer),
                    to: shortId(change.to_referrer),
                  })}{" "}
                  <span className="text-muted-foreground">
                    · {t(`${K}.sourceValue.${change.source}`)}
                  </span>
                </p>
                <p className="text-xs text-muted-foreground">
                  {formatDateTime(change.created_at, locale)} ·{" "}
                  {change.actor_id
                    ? t(`${K}.byStaff`, { id: shortId(change.actor_id) })
                    : t(`${K}.byCustomer`)}
                  {change.reason && <> · {change.reason}</>}
                </p>
              </li>
            ))}
          </ol>
        )}
      </section>

      <section className="space-y-2">
        <h3 className="text-sm font-semibold text-foreground">
          {t(`${K}.entriesTitle`)}
        </h3>
        {view.entries.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {t(`${K}.noEntries`)}
          </p>
        ) : (
          <ul className="divide-y rounded-lg border bg-card text-sm">
            {view.entries.map((entry) => (
              <li key={entry.id} className="space-y-0.5 px-3 py-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium">
                    {t(`admin.referrals.entryKind.${entry.kind}`)} ·{" "}
                    {t(`admin.referrals.side.${entry.side}`)}
                  </span>
                  <span
                    className={cn(entry.amount_vnd < 0 && "text-destructive")}
                  >
                    {entry.amount_vnd < 0 ? "−" : ""}
                    {formatCurrency(entry.amount_vnd, locale)}
                  </span>
                </div>
                <p className="text-xs text-muted-foreground">
                  {formatDateTime(entry.created_at, locale)} ·{" "}
                  {t(`${K}.basis`, {
                    amount: formatCurrency(entry.basis_vnd, locale),
                  })}
                  {entry.statement_id
                    ? ` · ${t(`${K}.onStatement`)}`
                    : ` · ${t(`${K}.notOnStatement`)}`}
                  {entry.held && ` · ${t(`${K}.held`)}`}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-0.5">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="text-foreground">{children}</dd>
    </div>
  );
}
