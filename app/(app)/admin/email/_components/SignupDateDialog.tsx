"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useSignupRecipients } from "@/hooks/use-admin-email";
import { useTranslations } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import type { SignupRoleFilter } from "@/services/admin-email.service";
import {
  SIGNUP_PRESETS,
  type SignupPreset,
  isoDay,
  presetDays,
  signupRange,
} from "./signup-range";

// "Add by sign-up date": everyone with an active, verified account who signed
// up between two days (inclusive, the admin's own time zone), optionally of
// one role. The dialog shows how many match before anything is added; the
// To-list merge (duplicates, the per-email cap) is the field's job.

const ROLE_ALL = "ALL";
const ROLES: SignupRoleFilter[] = ["SME", "INVESTOR", "NONE"];

export function SignupDateDialog({
  open,
  initialRole,
  onClose,
  onCloseAutoFocus,
  countToAdd,
  onAdd,
}: {
  open: boolean;
  initialRole: SignupRoleFilter | typeof ROLE_ALL;
  onClose: () => void;
  onCloseAutoFocus: (event: Event) => void;
  countToAdd: (emails: string[]) => number;
  onAdd: (emails: string[]) => void;
}) {
  const { t } = useTranslations();

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent
        className="sm:max-w-lg"
        onCloseAutoFocus={onCloseAutoFocus}
      >
        <DialogHeader>
          <DialogTitle>{t("admin.email.signupDate.title")}</DialogTitle>
          <DialogDescription>
            {t("admin.email.signupDate.description")}
          </DialogDescription>
        </DialogHeader>
        {/* Mounted per opening, so each opening starts from "last 7 days". */}
        {open && (
          <SignupDateBody
            initialRole={initialRole}
            onCancel={onClose}
            countToAdd={countToAdd}
            onAdd={(emails) => {
              onAdd(emails);
              onClose();
            }}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function SignupDateBody({
  initialRole,
  onCancel,
  countToAdd,
  onAdd,
}: {
  initialRole: SignupRoleFilter | typeof ROLE_ALL;
  onCancel: () => void;
  countToAdd: (emails: string[]) => number;
  onAdd: (emails: string[]) => void;
}) {
  const { t } = useTranslations();
  const [preset, setPreset] = useState<SignupPreset>("last7");
  const [days, setDays] = useState(() => presetDays("last7"));
  const [role, setRole] = useState<string>(initialRole);

  const range = signupRange(days.from, days.to);
  const { data, isFetching, isError } = useSignupRecipients(
    range.ok ? { from: range.from, to: range.to } : null,
    role === ROLE_ALL ? null : (role as SignupRoleFilter),
  );
  const emails =
    range.ok && !isError ? (data ?? []).map((user) => user.email) : [];
  const addCount = countToAdd(emails);
  const today = isoDay(new Date());

  const choosePreset = (next: Exclude<SignupPreset, "custom">) => {
    setPreset(next);
    setDays(presetDays(next));
  };

  const setDay = (which: "from" | "to", value: string) => {
    setPreset("custom");
    setDays((current) => ({ ...current, [which]: value }));
  };

  return (
    <div className="flex flex-col gap-4">
      <div
        role="radiogroup"
        aria-label={t("admin.email.signupDate.presetsLabel")}
        className="flex flex-wrap gap-2"
      >
        {SIGNUP_PRESETS.map((id) => (
          <Button
            key={id}
            type="button"
            size="sm"
            role="radio"
            aria-checked={preset === id}
            variant={preset === id ? "default" : "outline"}
            onClick={() => choosePreset(id)}
          >
            {t(`admin.email.signupDate.presets.${id}`)}
          </Button>
        ))}
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="signup-from">
            {t("admin.email.signupDate.from")}
          </Label>
          <Input
            id="signup-from"
            type="date"
            max={days.to || today}
            value={days.from}
            onChange={(event) => setDay("from", event.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="signup-to">{t("admin.email.signupDate.to")}</Label>
          <Input
            id="signup-to"
            type="date"
            min={days.from || undefined}
            max={today}
            value={days.to}
            onChange={(event) => setDay("to", event.target.value)}
          />
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="signup-role">{t("admin.email.signupDate.role")}</Label>
        <Select value={role} onValueChange={setRole}>
          <SelectTrigger id="signup-role" className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ROLE_ALL}>
              {t("admin.email.signupDate.roles.ALL")}
            </SelectItem>
            {ROLES.map((id) => (
              <SelectItem key={id} value={id}>
                {t(`admin.email.signupDate.roles.${id}`)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <p
        role="status"
        aria-live="polite"
        className={cn(
          "flex min-h-5 items-center gap-2 text-sm",
          !range.ok || isError ? "text-destructive" : "text-muted-foreground",
        )}
      >
        {!range.ok ? (
          t(`admin.email.signupDate.errors.${range.reason}`)
        ) : isError ? (
          t("admin.email.picker.loadFailed")
        ) : isFetching && !data ? (
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
        ) : (
          t("admin.email.signupDate.matches").replace(
            "{count}",
            String(emails.length),
          )
        )}
      </p>

      <DialogFooter className="gap-2 sm:gap-2">
        <Button type="button" variant="outline" onClick={onCancel}>
          {t("common.cancel")}
        </Button>
        <Button
          type="button"
          disabled={isFetching || addCount === 0}
          onClick={() => onAdd(emails)}
        >
          {addCount === 1
            ? t("admin.email.signupDate.addOne")
            : t("admin.email.signupDate.add").replace(
                "{count}",
                String(addCount),
              )}
        </Button>
      </DialogFooter>
    </div>
  );
}
