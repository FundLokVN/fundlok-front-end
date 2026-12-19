"use client";

import { useState } from "react";
import { Loader2, Upload } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  useApproveReferralStatement,
  useCarryReferralStatement,
  useRecordReferralPayout,
  useUploadReferralEvidence,
} from "@/hooks/use-admin-referrals";
import { useToast } from "@/hooks/use-toast";
import { formatCurrency } from "@/lib/format-currency";
import { formatDateTime } from "@/lib/format-date";
import { useTranslations } from "@/lib/i18n";
import { adminReferralErrorMessage } from "@/lib/referral-errors";
import { periodLabel, STATEMENT_STATUS_CLASSES } from "@/lib/referral-ui";
import type { ApiError } from "@/lib/types";
import { cn } from "@/lib/utils";
import type {
  AdminStatement,
  CommissionEntry,
} from "@/services/admin-referrals.service";
import type { CarryReason } from "@/services/referrals.service";
import { AdminActionConfirmation } from "../../_components/AdminActionConfirmation";

const K = "admin.referrals.statements";
const CARRY_REASONS: readonly CarryReason[] = [
  "NOT_POSITIVE",
  "NO_ACCOUNT",
  "ACCOUNT_SUSPENDED",
  "TAX_PENDING",
  "ACCOUNT_CHANGED",
];

// Today and now in Vietnam time, for the paid-at fields' defaults.
function nowInVietnam(): { date: string; time: string } {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date());
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return {
    date: `${get("year")}-${get("month")}-${get("day")}`,
    time: `${get("hour")}:${get("minute")}`,
  };
}

function Money({ value, locale }: { value: number; locale: string }) {
  return (
    <span className={cn(value < 0 && "text-destructive")}>
      {value < 0 ? "−" : ""}
      {formatCurrency(value, locale)}
    </span>
  );
}

/**
 * One statement in full: totals, what blocks payment, the lines behind it,
 * and for SYSTEM_ADMIN the next step. DRAFT → approve or carry; APPROVED →
 * record the payout (evidence first, then the payment; the server works out
 * the tax) or carry. The guard refuses a statement whose referrer is linked
 * to the acting admin (403 REFERRER_CONFLICT).
 */
export function StatementSheet({
  statement,
  canEdit,
  onOpenChange,
}: {
  statement: AdminStatement | null;
  canEdit: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { t, locale } = useTranslations();
  return (
    <Sheet open={statement !== null} onOpenChange={onOpenChange}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-xl">
        {statement && (
          <>
            <SheetHeader>
              <SheetTitle>
                {statement.referrer.full_name ??
                  statement.referrer.user_id.slice(0, 8)}
              </SheetTitle>
              <SheetDescription>
                {t(`${K}.sheetDescription`, {
                  period: periodLabel(statement.period_month),
                })}
              </SheetDescription>
            </SheetHeader>
            <div className="space-y-6 px-4 pb-6">
              <Totals statement={statement} locale={locale} />
              {canEdit && (
                // Keyed by id and status so the forms reset when either moves.
                <Actions
                  key={`${statement.id}-${statement.status}`}
                  statement={statement}
                />
              )}
              <Lines lines={statement.lines ?? []} locale={locale} />
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}

function Totals({
  statement,
  locale,
}: {
  statement: AdminStatement;
  locale: string;
}) {
  const { t } = useTranslations();
  const rows: [string, number][] = [
    ["opening", statement.opening_balance_vnd],
    ["earned", statement.earned_vnd],
    ["deducted", statement.deducted_vnd],
    ["held", statement.held_vnd],
  ];
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <Badge
          className={cn(
            "rounded-full border",
            STATEMENT_STATUS_CLASSES[statement.status],
          )}
        >
          {t(`${K}.status.${statement.status}`)}
        </Badge>
        {statement.channel && (
          <Badge variant="outline" className="rounded-full">
            {t(`${K}.channel.${statement.channel}`)}
          </Badge>
        )}
        {statement.referrer.is_staff && (
          <Badge variant="outline" className="rounded-full">
            {t(`${K}.staffKind.${statement.referrer.kind ?? "OTHER"}`)}
          </Badge>
        )}
      </div>
      <dl className="divide-y rounded-lg border text-sm">
        {rows.map(([key, value]) => (
          <div key={key} className="flex justify-between px-3 py-2">
            <dt className="text-muted-foreground">{t(`${K}.totals.${key}`)}</dt>
            <dd>
              <Money value={value} locale={locale} />
            </dd>
          </div>
        ))}
        <div className="flex justify-between px-3 py-2 font-semibold">
          <dt>{t(`${K}.totals.closing`)}</dt>
          <dd>
            <Money value={statement.closing_balance_vnd} locale={locale} />
          </dd>
        </div>
      </dl>
      {statement.blocker && (
        <p className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-amber-700 dark:text-amber-400">
          {t(`${K}.blocker.${statement.blocker}`)}
        </p>
      )}
      {statement.carry_reason && (
        <p className="text-sm text-muted-foreground">
          {t(`${K}.carriedBecause`, {
            reason: t(`${K}.carryReason.${statement.carry_reason}`),
          })}
        </p>
      )}
      {statement.approved_at && (
        <p className="text-xs text-muted-foreground">
          {t(`${K}.approvedAt`, {
            date: formatDateTime(statement.approved_at, locale),
          })}
        </p>
      )}
    </div>
  );
}

function Actions({ statement }: { statement: AdminStatement }) {
  const { t, locale } = useTranslations();
  const { toast } = useToast();
  const approve = useApproveReferralStatement();
  const carry = useCarryReferralStatement();
  const [reason, setReason] = useState<CarryReason>(
    statement.blocker ??
      (statement.closing_balance_vnd <= 0 ? "NOT_POSITIVE" : "NO_ACCOUNT"),
  );

  const fail = (title: string) => (error: ApiError) =>
    toast({
      variant: "destructive",
      title,
      description: adminReferralErrorMessage(error, t, locale),
    });

  if (statement.status !== "DRAFT" && statement.status !== "APPROVED") {
    return null;
  }
  const busy = approve.isPending || carry.isPending;

  return (
    <div className="space-y-4 rounded-lg border p-4">
      <p className="text-sm font-semibold text-foreground">
        {t(`${K}.actions.title`)}
      </p>

      {statement.status === "DRAFT" && (
        <AdminActionConfirmation
          trigger={
            <Button
              type="button"
              size="sm"
              disabled={busy || !statement.payable}
            >
              {approve.isPending && (
                <Loader2 className="h-4 w-4 animate-spin" />
              )}
              {t(`${K}.actions.approve`)}
            </Button>
          }
          title={t(`${K}.actions.approveTitle`)}
          description={t(`${K}.actions.approveDescription`, {
            amount: formatCurrency(statement.closing_balance_vnd, locale),
          })}
          cancelLabel={t("common.cancel")}
          confirmLabel={t(`${K}.actions.approve`)}
          onConfirm={() =>
            approve.mutate(statement.id, {
              onSuccess: () => toast({ title: t(`${K}.actions.approved`) }),
              onError: fail(t(`${K}.actions.approveFailed`)),
            })
          }
        />
      )}
      {statement.status === "DRAFT" && !statement.payable && (
        <p className="text-xs text-muted-foreground">
          {t(`${K}.actions.notPayable`)}
        </p>
      )}

      {statement.status === "APPROVED" && statement.payable && (
        <PayoutForm statement={statement} />
      )}

      <div className="flex flex-col gap-2 border-t pt-4 sm:flex-row sm:items-end">
        <div className="flex-1 space-y-1">
          <Label className="text-xs">{t(`${K}.actions.carryReason`)}</Label>
          <Select
            value={reason}
            onValueChange={(value) => setReason(value as CarryReason)}
          >
            <SelectTrigger size="sm" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {CARRY_REASONS.map((value) => (
                <SelectItem key={value} value={value}>
                  {t(`${K}.carryReason.${value}`)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <AdminActionConfirmation
          trigger={
            <Button type="button" size="sm" variant="outline" disabled={busy}>
              {carry.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
              {t(`${K}.actions.carry`)}
            </Button>
          }
          title={t(`${K}.actions.carryTitle`)}
          description={t(`${K}.actions.carryDescription`, {
            reason: t(`${K}.carryReason.${reason}`),
          })}
          cancelLabel={t("common.cancel")}
          confirmLabel={t(`${K}.actions.carry`)}
          onConfirm={() =>
            carry.mutate(
              { statementId: statement.id, reason },
              {
                onSuccess: () => toast({ title: t(`${K}.actions.carried`) }),
                onError: fail(t(`${K}.actions.carryFailed`)),
              },
            )
          }
        />
      </div>
    </div>
  );
}

// Mark an approved statement paid: upload the transfer or payroll proof, then
// record the payment. One Idempotency-Key per form, so a retry after a lost
// response cannot pay twice.
function PayoutForm({ statement }: { statement: AdminStatement }) {
  const { t, locale } = useTranslations();
  const { toast } = useToast();
  const upload = useUploadReferralEvidence();
  const record = useRecordReferralPayout();
  const [idempotencyKey] = useState(() => crypto.randomUUID());
  const [defaults] = useState(nowInVietnam);
  const [date, setDate] = useState(defaults.date);
  const [time, setTime] = useState(defaults.time);
  const [evidence, setEvidence] = useState<{ id: string; name: string } | null>(
    null,
  );

  const onFile = (file: File | undefined) => {
    setEvidence(null);
    if (!file) return;
    upload.mutate(
      { file, purpose: "REFERRAL_PAYOUT" },
      {
        onSuccess: (result) => setEvidence({ id: result.id, name: file.name }),
        onError: (error) =>
          toast({
            variant: "destructive",
            title: t(`${K}.payout.uploadFailed`),
            description: adminReferralErrorMessage(error, t, locale),
          }),
      },
    );
  };

  const submit = () => {
    if (upload.isPending || !evidence || !date || !time) return;
    record.mutate(
      {
        statementId: statement.id,
        idempotencyKey,
        payload: {
          evidence_file_id: evidence.id,
          // Vietnam has no daylight saving: +07:00 all year.
          paid_at: `${date}T${time}:00+07:00`,
        },
      },
      {
        // The list refetches and the statement shows PAID; the toast keeps
        // what the server worked out.
        onSuccess: (payout) =>
          toast({
            title: t(`${K}.payout.recorded`),
            description: t(`${K}.payout.summary`, {
              gross: formatCurrency(payout.gross_vnd, locale),
              tax: formatCurrency(payout.pit_withheld_vnd, locale),
              net: formatCurrency(payout.net_vnd, locale),
            }),
          }),
        onError: (error) =>
          toast({
            variant: "destructive",
            title: t(`${K}.payout.failed`),
            description: adminReferralErrorMessage(error, t, locale),
          }),
      },
    );
  };

  return (
    <div className="space-y-3">
      <p className="text-sm font-medium text-foreground">
        {t(`${K}.payout.title`)}
      </p>
      <p className="text-xs text-muted-foreground">
        {statement.channel === "PAYROLL"
          ? t(`${K}.payout.hintPayroll`)
          : t(`${K}.payout.hintBank`)}
      </p>
      <div className="space-y-1">
        <Label htmlFor="referral-payout-evidence" className="text-xs">
          {t(`${K}.payout.evidence`)}
        </Label>
        <div className="flex flex-wrap items-center gap-2">
          <Input
            id="referral-payout-evidence"
            type="file"
            accept="image/jpeg,image/png,application/pdf"
            onChange={(event) => {
              onFile(event.target.files?.[0]);
              event.target.value = "";
            }}
            disabled={upload.isPending || record.isPending}
            className="max-w-xs"
          />
          {upload.isPending && (
            <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
          )}
          {evidence && !upload.isPending && (
            <span className="flex items-center gap-1 text-xs text-primary">
              <Upload className="h-3.5 w-3.5" />
              {t(`${K}.payout.uploaded`, { name: evidence.name })}
            </span>
          )}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div className="space-y-1">
          <Label htmlFor="referral-payout-date" className="text-xs">
            {t(`${K}.payout.paidOn`)}
          </Label>
          <Input
            id="referral-payout-date"
            type="date"
            value={date}
            onChange={(event) => setDate(event.target.value)}
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="referral-payout-time" className="text-xs">
            {t(`${K}.payout.paidAt`)}
          </Label>
          <Input
            id="referral-payout-time"
            type="time"
            value={time}
            onChange={(event) => setTime(event.target.value)}
          />
        </div>
      </div>
      <AdminActionConfirmation
        trigger={
          <Button
            type="button"
            size="sm"
            disabled={
              !evidence ||
              !date ||
              !time ||
              upload.isPending ||
              record.isPending
            }
          >
            {record.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
            {t(`${K}.payout.submit`)}
          </Button>
        }
        title={t(`${K}.payout.confirmTitle`)}
        description={t(`${K}.payout.confirmDescription`, {
          amount: formatCurrency(statement.closing_balance_vnd, locale),
        })}
        cancelLabel={t("common.cancel")}
        confirmLabel={t(`${K}.payout.submit`)}
        onConfirm={submit}
      />
    </div>
  );
}

// The entries behind the statement. Staff see the customer id so a dispute
// can be traced; the referrer never does.
function Lines({
  lines,
  locale,
}: {
  lines: CommissionEntry[];
  locale: string;
}) {
  const { t } = useTranslations();
  if (lines.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">{t(`${K}.lines.empty`)}</p>
    );
  }
  return (
    <div className="space-y-2">
      <p className="text-sm font-semibold text-foreground">
        {t(`${K}.lines.title`)}
      </p>
      <ul className="divide-y rounded-lg border text-sm">
        {lines.map((line) => (
          <li key={line.id} className="space-y-0.5 px-3 py-2">
            <div className="flex items-center justify-between gap-2">
              <span className="font-medium">
                {t(`admin.referrals.entryKind.${line.kind}`)} ·{" "}
                {t(`admin.referrals.side.${line.side}`)}
              </span>
              <Money value={line.amount_vnd} locale={locale} />
            </div>
            <p className="text-xs text-muted-foreground">
              {t(`${K}.lines.customer`, {
                id: line.customer_user_id.slice(0, 8),
              })}{" "}
              · {formatDateTime(line.created_at, locale)}
              {line.held && <> · {t(`${K}.lines.held`)}</>}
            </p>
          </li>
        ))}
      </ul>
    </div>
  );
}
