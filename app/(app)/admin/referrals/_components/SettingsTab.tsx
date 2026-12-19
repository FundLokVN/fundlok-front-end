"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import {
  useCreateReferralRateVersion,
  useReferralRateVersions,
  useReferralSettings,
  useUpdateReferralSettings,
} from "@/hooks/use-admin-referrals";
import { useToast } from "@/hooks/use-toast";
import { formatDate, formatDateTime } from "@/lib/format-date";
import { useTranslations } from "@/lib/i18n";
import { adminReferralErrorMessage } from "@/lib/referral-errors";
import type { ApiError } from "@/lib/types";
import type {
  RateVersion,
  ReferralSettings,
} from "@/services/admin-referrals.service";
import { AdminActionConfirmation } from "../../_components/AdminActionConfirmation";
import { bpsLabel } from "./period";

const K = "admin.referrals.settings";
const R = "admin.referrals.rates";

// The programme switches and the commission rates. Everyone with admin access
// reads them; only SYSTEM_ADMIN changes them.
export function SettingsTab({ canEdit }: { canEdit: boolean }) {
  const { t, locale } = useTranslations();
  const settings = useReferralSettings();
  const rates = useReferralRateVersions();

  return (
    <div className="space-y-6">
      <section className="space-y-3 rounded-lg border bg-card p-4">
        <div>
          <h2 className="text-base font-semibold text-foreground">
            {t(`${K}.title`)}
          </h2>
          <p className="text-xs text-muted-foreground">{t(`${K}.hint`)}</p>
        </div>
        {settings.isLoading && (
          <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
        )}
        {settings.isError && (
          <p role="alert" className="text-sm text-destructive">
            {adminReferralErrorMessage(settings.error, t, locale)}
          </p>
        )}
        {settings.data && (
          <SettingsForm
            // Remount on every save so the fields show what was stored.
            key={settings.data.updated_at}
            settings={settings.data}
            canEdit={canEdit}
          />
        )}
      </section>

      <section className="space-y-3 rounded-lg border bg-card p-4">
        <div>
          <h2 className="text-base font-semibold text-foreground">
            {t(`${R}.title`)}
          </h2>
          <p className="text-xs text-muted-foreground">{t(`${R}.hint`)}</p>
        </div>
        {rates.isError && (
          <p role="alert" className="text-sm text-destructive">
            {adminReferralErrorMessage(rates.error, t, locale)}
          </p>
        )}
        {rates.data && <RatesTable rates={rates.data} locale={locale} />}
        {canEdit && rates.data && (
          <NewRateForm current={rates.data.find((rate) => rate.in_force)} />
        )}
      </section>
    </div>
  );
}

function SettingsForm({
  settings,
  canEdit,
}: {
  settings: ReferralSettings;
  canEdit: boolean;
}) {
  const { t, locale } = useTranslations();
  const { toast } = useToast();
  const save = useUpdateReferralSettings();
  const [enabled, setEnabled] = useState(settings.customer_codes_enabled);
  const [pausedFrom, setPausedFrom] = useState(settings.paused_from ?? "");
  const [reason, setReason] = useState(settings.pause_reason ?? "");
  const [regulator, setRegulator] = useState(false);
  const changed =
    enabled !== settings.customer_codes_enabled ||
    (pausedFrom || null) !== settings.paused_from ||
    (reason.trim() || null) !== (settings.pause_reason ?? null);

  const submit = () =>
    // PUT replaces the row: a missing paused_from lifts the pause.
    save.mutate(
      {
        customer_codes_enabled: enabled,
        paused_from: pausedFrom || null,
        pause_reason: pausedFrom ? reason.trim() || null : null,
        regulator_required: regulator,
      },
      {
        onSuccess: () => toast({ title: t(`${K}.saved`) }),
        onError: (error: ApiError) =>
          toast({
            variant: "destructive",
            title: t(`${K}.saveFailed`),
            description: adminReferralErrorMessage(error, t, locale),
          }),
      },
    );

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-4">
        <div>
          <Label htmlFor="referral-codes-enabled" className="text-sm">
            {t(`${K}.codesEnabled`)}
          </Label>
          <p className="text-xs text-muted-foreground">
            {t(`${K}.codesEnabledHint`)}
          </p>
        </div>
        <Switch
          id="referral-codes-enabled"
          checked={enabled}
          onCheckedChange={setEnabled}
          disabled={!canEdit || save.isPending}
        />
      </div>

      <div className="grid gap-3 border-t pt-4 sm:grid-cols-[12rem_1fr]">
        <div className="space-y-1">
          <Label htmlFor="referral-paused-from" className="text-xs">
            {t(`${K}.pausedFrom`)}
          </Label>
          <Input
            id="referral-paused-from"
            type="date"
            value={pausedFrom}
            onChange={(event) => setPausedFrom(event.target.value)}
            disabled={!canEdit || save.isPending}
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="referral-pause-reason" className="text-xs">
            {t(`${K}.pauseReason`)}
          </Label>
          <Textarea
            id="referral-pause-reason"
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            rows={2}
            maxLength={1000}
            disabled={!canEdit || !pausedFrom || save.isPending}
          />
        </div>
      </div>
      <p className="text-xs text-muted-foreground">
        {t(`${K}.pauseHint`, { days: settings.min_notice_days })}
      </p>
      {canEdit && pausedFrom && (
        <div className="flex items-start gap-2">
          <Checkbox
            id="referral-pause-regulator"
            checked={regulator}
            onCheckedChange={(value) => setRegulator(value === true)}
          />
          <Label
            htmlFor="referral-pause-regulator"
            className="text-xs font-normal leading-snug"
          >
            {t(`${K}.regulatorRequired`)}
          </Label>
        </div>
      )}

      {settings.updated_by && (
        <p className="text-xs text-muted-foreground">
          {t(`${K}.updatedAt`, {
            date: formatDateTime(settings.updated_at, locale),
          })}
        </p>
      )}

      {canEdit && (
        <AdminActionConfirmation
          trigger={
            <Button
              type="button"
              size="sm"
              disabled={!changed || save.isPending}
            >
              {save.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
              {t(`${K}.save`)}
            </Button>
          }
          title={t(`${K}.confirmTitle`)}
          description={t(`${K}.confirmDescription`)}
          cancelLabel={t("common.cancel")}
          confirmLabel={t(`${K}.save`)}
          onConfirm={submit}
        />
      )}
    </div>
  );
}

function RatesTable({
  rates,
  locale,
}: {
  rates: RateVersion[];
  locale: string;
}) {
  const { t } = useTranslations();
  if (rates.length === 0) {
    return <p className="text-sm text-muted-foreground">{t(`${R}.empty`)}</p>;
  }
  return (
    <div className="overflow-x-auto">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{t(`${R}.effectiveFrom`)}</TableHead>
            <TableHead className="text-right">{t(`${R}.smeFirst`)}</TableHead>
            <TableHead className="text-right">{t(`${R}.smeRepeat`)}</TableHead>
            <TableHead className="text-right">{t(`${R}.invNew`)}</TableHead>
            <TableHead className="text-right">
              {t(`${R}.invReinvest`)}
            </TableHead>
            <TableHead className="text-right">
              {t(`${R}.reinvestMonths`)}
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rates.map((rate) => (
            <TableRow key={rate.id}>
              <TableCell className="whitespace-nowrap">
                {formatDate(rate.effective_from, locale)}
                {rate.in_force && (
                  <Badge className="ml-2 rounded-full border border-primary/20 bg-primary/10 text-[10px] text-primary hover:bg-primary/10">
                    {t(`${R}.inForce`)}
                  </Badge>
                )}
              </TableCell>
              <TableCell className="text-right">
                {bpsLabel(rate.sme_first_bps)}
              </TableCell>
              <TableCell className="text-right">
                {bpsLabel(rate.sme_repeat_bps)}
              </TableCell>
              <TableCell className="text-right">
                {bpsLabel(rate.inv_new_bps)}
              </TableCell>
              <TableCell className="text-right">
                {bpsLabel(rate.inv_reinvest_bps)}
              </TableCell>
              <TableCell className="text-right">
                {rate.inv_reinvest_months}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

const RATE_FIELDS = [
  "sme_first_bps",
  "sme_repeat_bps",
  "inv_new_bps",
  "inv_reinvest_bps",
  "inv_reinvest_months",
] as const;
type RateField = (typeof RATE_FIELDS)[number];
const RATE_LABELS: Record<RateField, string> = {
  sme_first_bps: "smeFirst",
  sme_repeat_bps: "smeRepeat",
  inv_new_bps: "invNew",
  inv_reinvest_bps: "invReinvest",
  inv_reinvest_months: "reinvestMonths",
};

// A new rate version always starts on a future date; versions are never
// edited, so commission already written keeps the rate it was written at.
function NewRateForm({ current }: { current: RateVersion | undefined }) {
  const { t, locale } = useTranslations();
  const { toast } = useToast();
  const create = useCreateReferralRateVersion();
  const [effectiveFrom, setEffectiveFrom] = useState("");
  const [values, setValues] = useState<Record<RateField, string>>(() => ({
    sme_first_bps: String(current?.sme_first_bps ?? ""),
    sme_repeat_bps: String(current?.sme_repeat_bps ?? ""),
    inv_new_bps: String(current?.inv_new_bps ?? ""),
    inv_reinvest_bps: String(current?.inv_reinvest_bps ?? ""),
    inv_reinvest_months: String(current?.inv_reinvest_months ?? ""),
  }));
  const numbers = RATE_FIELDS.map((field) => Number(values[field]));
  const valid =
    Boolean(effectiveFrom) &&
    numbers.every((n, i) =>
      RATE_FIELDS[i] === "inv_reinvest_months"
        ? Number.isInteger(n) && n > 0 && n <= 120
        : Number.isInteger(n) && n >= 0 && n <= 10_000,
    ) &&
    RATE_FIELDS.every((field) => values[field].trim() !== "");

  const submit = () =>
    create.mutate(
      {
        effective_from: effectiveFrom,
        sme_first_bps: Number(values.sme_first_bps),
        sme_repeat_bps: Number(values.sme_repeat_bps),
        inv_new_bps: Number(values.inv_new_bps),
        inv_reinvest_bps: Number(values.inv_reinvest_bps),
        inv_reinvest_months: Number(values.inv_reinvest_months),
      },
      {
        onSuccess: () => {
          setEffectiveFrom("");
          toast({ title: t(`${R}.created`) });
        },
        onError: (error: ApiError) =>
          toast({
            variant: "destructive",
            title: t(`${R}.createFailed`),
            description: adminReferralErrorMessage(error, t, locale),
          }),
      },
    );

  return (
    <div className="space-y-3 border-t pt-4">
      <p className="text-sm font-medium text-foreground">
        {t(`${R}.newTitle`)}
      </p>
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="space-y-1">
          <Label htmlFor="rate-effective-from" className="text-xs">
            {t(`${R}.effectiveFrom`)}
          </Label>
          <Input
            id="rate-effective-from"
            type="date"
            value={effectiveFrom}
            onChange={(event) => setEffectiveFrom(event.target.value)}
          />
        </div>
        {RATE_FIELDS.map((field) => (
          <div key={field} className="space-y-1">
            <Label htmlFor={`rate-${field}`} className="text-xs">
              {t(`${R}.${RATE_LABELS[field]}`)}
              {field !== "inv_reinvest_months" && ` (${t(`${R}.bps`)})`}
            </Label>
            <Input
              id={`rate-${field}`}
              type="number"
              inputMode="numeric"
              min={field === "inv_reinvest_months" ? 1 : 0}
              max={field === "inv_reinvest_months" ? 120 : 10_000}
              value={values[field]}
              onChange={(event) =>
                setValues((prev) => ({ ...prev, [field]: event.target.value }))
              }
            />
            {field !== "inv_reinvest_months" && values[field] !== "" && (
              <p className="text-xs text-muted-foreground">
                {bpsLabel(Number(values[field]))}
              </p>
            )}
          </div>
        ))}
      </div>
      <AdminActionConfirmation
        trigger={
          <Button type="button" size="sm" disabled={!valid || create.isPending}>
            {create.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
            {t(`${R}.create`)}
          </Button>
        }
        title={t(`${R}.confirmTitle`)}
        description={t(`${R}.confirmDescription`, {
          date: effectiveFrom ? formatDate(effectiveFrom, locale) : "",
        })}
        cancelLabel={t("common.cancel")}
        confirmLabel={t(`${R}.create`)}
        onConfirm={submit}
      />
    </div>
  );
}
