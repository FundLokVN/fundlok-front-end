"use client";

import { useState } from "react";
import { AlertTriangle, Loader2, Phone } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Textarea } from "@/components/ui/textarea";
import { useLogUserCall } from "@/hooks/use-admin";
import { useToast } from "@/hooks/use-toast";
import { apiErrorMessage } from "@/lib/api-error-message";
import { useTranslations } from "@/lib/i18n";
import { formatVietnameseMobile } from "@/lib/phone-verification";
import type { ApiError } from "@/lib/types";
import { CONTROL_HOVER } from "@/lib/ui-tokens";
import { cn } from "@/lib/utils";
import {
  BD_CALL_NOTE_MAX_LENGTH,
  BD_CALL_OUTCOMES,
  type BdCallOutcome,
} from "@/services/admin.service";
import { bdCallOutcomeLabel, type BdCallTarget } from "./bd-call-config";

interface LogCallDialogProps {
  // Who the call is with; null = closed.
  target: BdCallTarget | null;
  onOpenChange: (open: boolean) => void;
}

/**
 * Log one BD call: pick how it went, add a short note if useful, save.
 *
 * Every save is a new entry in the member's history; nothing is edited or
 * overwritten. Render it with `key={target?.id}` so a fresh target starts
 * with an empty form.
 */
export function LogCallDialog({ target, onOpenChange }: LogCallDialogProps) {
  const { t, locale } = useTranslations();
  const { toast } = useToast();
  const { mutateAsync: logCall, isPending } = useLogUserCall();
  const [outcome, setOutcome] = useState<BdCallOutcome | null>(null);
  const [note, setNote] = useState("");

  const trimmedLength = note.trim().length;
  const noteTooLong = trimmedLength > BD_CALL_NOTE_MAX_LENGTH;
  const canSave = !!target && outcome !== null && !noteTooLong && !isPending;

  const handleSave = async () => {
    if (!target || outcome === null) return;
    try {
      await logCall({
        userId: target.id,
        body: { outcome, note: note.trim() || null },
      });
      toast({ title: t("admin.bdCall.saved") });
      onOpenChange(false);
    } catch (err) {
      // The account became staff after the table loaded: say so in the
      // site's language rather than "try again".
      const staff = (err as ApiError | null)?.code === "BD_CALL_STAFF_ACCOUNT";
      toast({
        variant: "destructive",
        title: t("admin.bdCall.saveFailed"),
        description: staff
          ? t("admin.bdCall.staffAccount")
          : apiErrorMessage(err, locale, t("common.tryAgain")),
      });
    }
  };

  return (
    <Dialog
      open={target !== null}
      // Escape, the overlay and the close button wait for a save in flight:
      // closing early let the same call be saved twice, and the late success
      // closed whichever dialog was open by then.
      onOpenChange={(open) => {
        if (!open && isPending) return;
        onOpenChange(open);
      }}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t("admin.bdCall.dialogTitle")}</DialogTitle>
          <DialogDescription>
            {t("admin.bdCall.dialogDescription").replace(
              "{name}",
              target?.name ?? "",
            )}
          </DialogDescription>
        </DialogHeader>

        {target && (
          <form
            className="space-y-4"
            onSubmit={(event) => {
              event.preventDefault();
              if (canSave) void handleSave();
            }}
          >
            {target.phone ? (
              <Button
                asChild
                variant="outline"
                size="sm"
                className={cn("w-full justify-start gap-2", CONTROL_HOVER)}
              >
                <a href={`tel:${target.phone}`}>
                  <Phone aria-hidden />
                  <span className="tabular-nums">
                    {t("admin.bdCall.callNumber").replace(
                      "{phone}",
                      formatVietnameseMobile(target.phone),
                    )}
                  </span>
                </a>
              </Button>
            ) : (
              <p className="rounded-lg border border-border bg-muted/30 p-3 text-xs text-muted-foreground">
                {t("admin.bdCall.noPhone")}
              </p>
            )}

            {target.lastOutcome === "DO_NOT_CALL" && (
              <p
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive"
              >
                <AlertTriangle className="mt-px h-4 w-4 shrink-0" aria-hidden />
                <span>{t("admin.bdCall.doNotCallWarning")}</span>
              </p>
            )}

            <fieldset className="space-y-2" disabled={isPending}>
              <legend className="text-sm font-medium text-foreground">
                {t("admin.bdCall.outcomeLabel")}
              </legend>
              <RadioGroup
                value={outcome ?? ""}
                onValueChange={(value) => setOutcome(value as BdCallOutcome)}
                aria-label={t("admin.bdCall.outcomeLabel")}
                className="grid gap-1.5 sm:grid-cols-2"
              >
                {BD_CALL_OUTCOMES.map((value) => {
                  const id = `bd-call-outcome-${value}`;
                  return (
                    <Label
                      key={value}
                      htmlFor={id}
                      className={cn(
                        "flex cursor-pointer items-center gap-2 rounded-md border border-border px-3 py-2 text-sm font-normal",
                        CONTROL_HOVER,
                        outcome === value && "border-primary bg-primary/5",
                      )}
                    >
                      <RadioGroupItem id={id} value={value} />
                      {bdCallOutcomeLabel(t, value)}
                    </Label>
                  );
                })}
              </RadioGroup>
            </fieldset>

            <div className="space-y-1.5">
              <Label htmlFor="bd-call-note">
                {t("admin.bdCall.noteLabel")}
              </Label>
              <Textarea
                id="bd-call-note"
                rows={3}
                value={note}
                disabled={isPending}
                aria-invalid={noteTooLong || undefined}
                aria-describedby="bd-call-note-count"
                placeholder={t("admin.bdCall.notePlaceholder")}
                onChange={(event) => setNote(event.target.value)}
              />
              <p
                id="bd-call-note-count"
                className={cn(
                  "text-right text-xs tabular-nums",
                  noteTooLong ? "text-destructive" : "text-muted-foreground",
                )}
              >
                {t("admin.bdCall.noteCount")
                  .replace("{count}", String(trimmedLength))
                  .replace("{max}", String(BD_CALL_NOTE_MAX_LENGTH))}
              </p>
            </div>

            <DialogFooter className="gap-2 sm:gap-2">
              <Button
                type="button"
                variant="outline"
                className={CONTROL_HOVER}
                disabled={isPending}
                onClick={() => onOpenChange(false)}
              >
                {t("common.cancel")}
              </Button>
              <Button type="submit" disabled={!canSave}>
                {isPending && (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                )}
                {t("admin.bdCall.save")}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
