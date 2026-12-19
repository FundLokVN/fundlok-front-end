"use client";

import { useState } from "react";
import { Loader2, Pencil, UserPlus } from "lucide-react";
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
  useCreateReferralStaff,
  useReferralStaff,
  useUpdateReferralStaff,
} from "@/hooks/use-admin-referrals";
import { useToast } from "@/hooks/use-toast";
import { formatDate } from "@/lib/format-date";
import { useTranslations } from "@/lib/i18n";
import { adminReferralErrorMessage } from "@/lib/referral-errors";
import type { ApiError } from "@/lib/types";
import type { StaffEntry, StaffKind } from "@/services/admin-referrals.service";

const K = "admin.referrals.staff";

const blank = (value: string) => (value.trim() ? value.trim() : null);

// left_at is a timestamp on the backend; the form edits it as a Vietnam date.
function vietnamDate(iso: string | null): string {
  if (!iso) return "";
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
  }).format(new Date(iso));
}

/**
 * The staff register (SYSTEM_ADMIN): which personal FundLok accounts belong
 * to staff. A staff member refers from their own SME or investor account,
 * never their admin login; BDs are paid through payroll. Linking their admin
 * login lets the guard keep them off their own customers and statements.
 */
export function StaffTab() {
  const { t, locale } = useTranslations();
  const staff = useReferralStaff();
  const [editing, setEditing] = useState<string | null>(null);

  return (
    <div className="space-y-4">
      <AddStaffForm />
      <div className="rounded-lg border bg-card">
        {staff.isLoading && (
          <div className="flex justify-center py-6">
            <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
          </div>
        )}
        {staff.isError && (
          <p role="alert" className="p-4 text-sm text-destructive">
            {adminReferralErrorMessage(staff.error, t, locale)}
          </p>
        )}
        {staff.isSuccess && staff.data.length === 0 && (
          <p className="p-4 text-sm text-muted-foreground">{t(`${K}.empty`)}</p>
        )}
        <ul className="divide-y">
          {(staff.data ?? []).map((entry) =>
            editing === entry.id ? (
              <EditStaffRow
                key={entry.id}
                entry={entry}
                onDone={() => setEditing(null)}
              />
            ) : (
              <li
                key={entry.id}
                className="flex flex-wrap items-start justify-between gap-3 p-4"
              >
                <div className="min-w-0 space-y-0.5 text-sm">
                  <p className="flex flex-wrap items-center gap-2 font-medium text-foreground">
                    {entry.full_name ?? entry.user_id.slice(0, 8)}
                    <Badge
                      variant="outline"
                      className="rounded-full text-[10px]"
                    >
                      {t(`${K}.kind.${entry.kind}`)}
                    </Badge>
                    {entry.left_at && (
                      <Badge className="rounded-full border border-border bg-muted text-[10px] text-muted-foreground hover:bg-muted">
                        {t(`${K}.leftOn`, {
                          date: formatDate(entry.left_at, locale),
                        })}
                      </Badge>
                    )}
                  </p>
                  <p className="font-mono text-xs text-muted-foreground">
                    {entry.user_id}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {t(`${K}.payrollRef`)}: {entry.payroll_ref ?? "—"} ·{" "}
                    {entry.admin_user_id
                      ? t(`${K}.adminLinked`)
                      : t(`${K}.adminNotLinked`)}
                  </p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="gap-1.5"
                  onClick={() => setEditing(entry.id)}
                >
                  <Pencil className="h-3.5 w-3.5" />
                  {t(`${K}.edit`)}
                </Button>
              </li>
            ),
          )}
        </ul>
      </div>
    </div>
  );
}

function AddStaffForm() {
  const { t, locale } = useTranslations();
  const { toast } = useToast();
  const create = useCreateReferralStaff();
  const [userId, setUserId] = useState("");
  const [kind, setKind] = useState<StaffKind>("BD");
  const [adminUserId, setAdminUserId] = useState("");
  const [payrollRef, setPayrollRef] = useState("");

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!userId.trim()) return;
    create.mutate(
      {
        user_id: userId.trim(),
        kind,
        admin_user_id: blank(adminUserId),
        payroll_ref: blank(payrollRef),
      },
      {
        onSuccess: () => {
          setUserId("");
          setAdminUserId("");
          setPayrollRef("");
          toast({ title: t(`${K}.added`) });
        },
        onError: (error: ApiError) =>
          toast({
            variant: "destructive",
            title: t(`${K}.addFailed`),
            description: adminReferralErrorMessage(error, t, locale),
          }),
      },
    );
  };

  return (
    <form onSubmit={submit} className="space-y-3 rounded-lg border bg-card p-4">
      <div>
        <p className="text-sm font-semibold text-foreground">
          {t(`${K}.addTitle`)}
        </p>
        <p className="text-xs text-muted-foreground">{t(`${K}.addHint`)}</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <Label htmlFor="staff-user-id" className="text-xs">
            {t(`${K}.userId`)}
          </Label>
          <Input
            id="staff-user-id"
            value={userId}
            onChange={(event) => setUserId(event.target.value)}
            className="font-mono"
            required
          />
        </div>
        <div className="space-y-1">
          <Label className="text-xs">{t(`${K}.kindLabel`)}</Label>
          <Select
            value={kind}
            onValueChange={(value) => setKind(value as StaffKind)}
          >
            <SelectTrigger size="sm" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="BD">{t(`${K}.kind.BD`)}</SelectItem>
              <SelectItem value="OTHER">{t(`${K}.kind.OTHER`)}</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1">
          <Label htmlFor="staff-admin-id" className="text-xs">
            {t(`${K}.adminUserId`)}
          </Label>
          <Input
            id="staff-admin-id"
            value={adminUserId}
            onChange={(event) => setAdminUserId(event.target.value)}
            className="font-mono"
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="staff-payroll-ref" className="text-xs">
            {t(`${K}.payrollRef`)}
          </Label>
          <Input
            id="staff-payroll-ref"
            value={payrollRef}
            onChange={(event) => setPayrollRef(event.target.value)}
          />
        </div>
      </div>
      <Button
        type="submit"
        size="sm"
        className="gap-1.5"
        disabled={!userId.trim() || create.isPending}
      >
        {create.isPending ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <UserPlus className="h-4 w-4" />
        )}
        {t(`${K}.add`)}
      </Button>
    </form>
  );
}

function EditStaffRow({
  entry,
  onDone,
}: {
  entry: StaffEntry;
  onDone: () => void;
}) {
  const { t, locale } = useTranslations();
  const { toast } = useToast();
  const update = useUpdateReferralStaff();
  const [payrollRef, setPayrollRef] = useState(entry.payroll_ref ?? "");
  const [leftAt, setLeftAt] = useState(vietnamDate(entry.left_at));
  const [adminUserId, setAdminUserId] = useState(entry.admin_user_id ?? "");

  const save = (event: React.FormEvent) => {
    event.preventDefault();
    update.mutate(
      {
        staffId: entry.id,
        payload: {
          payroll_ref: blank(payrollRef),
          // Midnight Vietnam time on the day they left.
          left_at: leftAt ? `${leftAt}T00:00:00+07:00` : null,
          admin_user_id: blank(adminUserId),
        },
      },
      {
        onSuccess: () => {
          toast({ title: t(`${K}.saved`) });
          onDone();
        },
        onError: (error: ApiError) =>
          toast({
            variant: "destructive",
            title: t(`${K}.saveFailed`),
            description: adminReferralErrorMessage(error, t, locale),
          }),
      },
    );
  };

  return (
    <li className="p-4">
      <form onSubmit={save} className="space-y-3">
        <p className="text-sm font-medium text-foreground">
          {entry.full_name ?? entry.user_id}
        </p>
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="space-y-1">
            <Label htmlFor={`payroll-${entry.id}`} className="text-xs">
              {t(`${K}.payrollRef`)}
            </Label>
            <Input
              id={`payroll-${entry.id}`}
              value={payrollRef}
              onChange={(event) => setPayrollRef(event.target.value)}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor={`left-${entry.id}`} className="text-xs">
              {t(`${K}.leftAt`)}
            </Label>
            <Input
              id={`left-${entry.id}`}
              type="date"
              value={leftAt}
              onChange={(event) => setLeftAt(event.target.value)}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor={`admin-${entry.id}`} className="text-xs">
              {t(`${K}.adminUserId`)}
            </Label>
            <Input
              id={`admin-${entry.id}`}
              value={adminUserId}
              onChange={(event) => setAdminUserId(event.target.value)}
              className="font-mono"
            />
          </div>
        </div>
        <p className="text-xs text-muted-foreground">{t(`${K}.leftHint`)}</p>
        <div className="flex gap-2">
          <Button type="submit" size="sm" disabled={update.isPending}>
            {update.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
            {t(`${K}.save`)}
          </Button>
          <Button type="button" size="sm" variant="ghost" onClick={onDone}>
            {t("common.cancel")}
          </Button>
        </div>
      </form>
    </li>
  );
}
