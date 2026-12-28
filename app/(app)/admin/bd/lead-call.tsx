import { useState } from "react";
import { PhoneCall } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { useWrite } from "@/hooks/use-bd";
import { useTranslations } from "@/lib/i18n";
import { formatDate } from "@/lib/format-date";
import { CONTROL_HOVER } from "@/lib/ui-tokens";
import { cn } from "@/lib/utils";
import type { Lead } from "@/services/bd.service";
import { bdCallTone } from "../_components/bd-calls/bd-call-config";
import { ErrorText, Phone, useLabels } from "./shared";

export const callOutcomes = [
  "INTERESTED",
  "FOLLOW_UP",
  "NOT_INTERESTED",
  "NO_ANSWER",
  "WRONG_CONTACT",
  "DO_NOT_CONTACT",
];
const tones: Record<string, string> = {
  FOLLOW_UP: "CALL_BACK",
  WRONG_CONTACT: "WRONG_NUMBER",
  DO_NOT_CONTACT: "DO_NOT_CALL",
};

export function LeadCallCell({
  lead,
  onLog,
}: {
  lead: Lead;
  onLog: (lead: Lead) => void;
}) {
  const { t, locale } = useTranslations();
  const { label } = useLabels();
  const outcome = lead.last_call_outcome;
  if (lead.call_count === undefined) return <span>—</span>;
  const linked = lead.linked_user_id || lead.status === "SIGNED_UP";
  return (
    <div className="flex items-center gap-2">
      <div className="flex flex-col items-start gap-1">
        <Badge
          variant="outline"
          className={
            outcome
              ? bdCallTone(tones[outcome] ?? outcome)
              : "text-muted-foreground"
          }
        >
          {outcome ? label(outcome) : t("admin.bdCall.notCalled")}
        </Badge>
        {lead.call_count > 0 && lead.last_called_at && (
          <span className="whitespace-nowrap text-xs tabular-nums text-muted-foreground">
            {t("admin.bdCall.callSummary")
              .replace("{count}", String(lead.call_count))
              .replace("{date}", formatDate(lead.last_called_at, locale))}
          </span>
        )}
      </div>
      {!linked && lead.status !== "DO_NOT_CONTACT" && (
        <Button
          type="button"
          size="icon-sm"
          variant="ghost"
          className={cn("shrink-0 text-muted-foreground", CONTROL_HOVER)}
          title={t("admin.bdCall.logCall")}
          aria-label={t("admin.bdCall.logCallFor").replace(
            "{name}",
            lead.brand,
          )}
          onClick={(event) => {
            event.stopPropagation();
            onLog(lead);
          }}
        >
          <PhoneCall aria-hidden />
        </Button>
      )}
    </div>
  );
}

export function LeadCallDialog({
  lead,
  close,
}: {
  lead: Lead;
  close: () => void;
}) {
  const { t } = useTranslations();
  const { label } = useLabels();
  const write = useWrite();
  const [outcome, choose] = useState("");
  const [note, setNote] = useState("");
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !write.isPending) close();
      }}
    >
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t("admin.bdCall.dialogTitle")}</DialogTitle>
          <DialogDescription>
            {t("admin.bdCall.dialogDescription").replace("{name}", lead.brand)}
          </DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (!outcome || write.isPending) return;
            write.mutate(
              {
                kind: "activity",
                id: lead.id,
                body: { channel: "CALL", outcome, note: note.trim() || null },
              },
              { onSuccess: close },
            );
          }}
        >
          {lead.consent_route === "NONE" && (
            <p role="alert" className="text-sm text-destructive">
              {label("consentWarning")}
            </p>
          )}
          {lead.business_phone && (
            <Phone value={lead.business_phone} status={lead.status} />
          )}
          <fieldset disabled={write.isPending}>
            <legend className="mb-2 text-sm font-medium">
              {t("admin.bdCall.outcomeLabel")}
            </legend>
            <div className="grid gap-2 sm:grid-cols-2">
              {callOutcomes.map((v) => (
                <label
                  key={v}
                  className={cn(
                    "flex cursor-pointer items-center gap-2 rounded-md border px-3 py-2 text-sm",
                    CONTROL_HOVER,
                    outcome === v && "border-primary bg-primary/5",
                  )}
                >
                  <input
                    type="radio"
                    name="outcome"
                    value={v}
                    checked={outcome === v}
                    onChange={() => choose(v)}
                    required
                  />
                  {label(v)}
                </label>
              ))}
            </div>
          </fieldset>
          <label className="grid gap-2 text-sm">
            {t("admin.bdCall.noteLabel")}
            <Textarea
              value={note}
              disabled={write.isPending}
              maxLength={500}
              rows={3}
              onChange={(e) => setNote(e.target.value)}
              placeholder={t("admin.bdCall.notePlaceholder")}
            />
          </label>
          <ErrorText error={write.error} />
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={write.isPending}
              onClick={close}
            >
              {t("common.cancel")}
            </Button>
            <Button type="submit" disabled={!outcome || write.isPending}>
              {t("admin.bdCall.save")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
