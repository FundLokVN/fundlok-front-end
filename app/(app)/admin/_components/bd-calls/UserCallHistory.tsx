"use client";

import { useState } from "react";
import { Loader2, PhoneCall } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useAdminUserCalls } from "@/hooks/use-admin";
import { useTranslations } from "@/lib/i18n";
import { formatDateTime } from "@/lib/format-date";
import { CONTROL_HOVER } from "@/lib/ui-tokens";
import { cn } from "@/lib/utils";
import { BdCallBadge } from "./BdCallBadge";
import { LogCallDialog } from "./LogCallDialog";
import type { BdCallTarget } from "./bd-call-config";

interface UserCallHistoryProps {
  target: BdCallTarget;
  // From the users table row; absent on a backend that predates the call log.
  callCount?: number;
}

/**
 * The user panel's BD call section: every call logged with this member,
 * newest first, and a button to log another. Members only: the panel does not
 * render it for staff accounts.
 */
export function UserCallHistory({ target, callCount }: UserCallHistoryProps) {
  const { t, locale } = useTranslations();
  const { data: calls, isLoading, isError } = useAdminUserCalls(target.id);
  const [logging, setLogging] = useState(false);
  // The newest call decides the warning, even before the table refetches.
  const lastOutcome = calls?.[0]?.outcome ?? target.lastOutcome;
  const shown = calls?.length ?? 0;

  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <h4 className="flex items-center gap-2 text-sm font-semibold text-foreground">
            <PhoneCall className="h-4 w-4 text-primary" aria-hidden />
            {t("admin.bdCall.historyTitle")}
          </h4>
          <p className="text-xs leading-relaxed text-muted-foreground">
            {t("admin.bdCall.historyDescription")}
          </p>
        </div>
        <Button
          type="button"
          size="sm"
          variant="outline"
          className={cn("shrink-0", CONTROL_HOVER)}
          onClick={() => setLogging(true)}
        >
          <PhoneCall aria-hidden />
          {t("admin.bdCall.logCall")}
        </Button>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-4">
          <Loader2
            className="h-5 w-5 animate-spin text-muted-foreground"
            aria-hidden
          />
        </div>
      ) : isError ? (
        <p role="alert" className="text-xs text-destructive">
          {t("admin.bdCall.historyLoadFailed")}
        </p>
      ) : shown === 0 ? (
        <p className="rounded-xl border border-dashed border-border p-3 text-xs text-muted-foreground">
          {t("admin.bdCall.historyEmpty")}
        </p>
      ) : (
        <ol className="space-y-2">
          {calls?.map((call) => (
            <li
              key={call.id}
              className="space-y-1.5 rounded-xl border border-border bg-card p-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <BdCallBadge outcome={call.outcome} t={t} />
                <span className="text-xs tabular-nums text-muted-foreground">
                  {formatDateTime(call.called_at, locale)}
                </span>
              </div>
              <p className="text-xs text-muted-foreground">
                {call.caller
                  ? t("admin.bdCall.historyBy").replace(
                      "{name}",
                      call.caller.full_name || call.caller.email || "—",
                    )
                  : t("admin.bdCall.historyDeletedCaller")}
              </p>
              {call.note && (
                <p className="whitespace-pre-wrap break-words text-sm text-foreground">
                  {call.note}
                </p>
              )}
            </li>
          ))}
        </ol>
      )}

      {callCount !== undefined && callCount > shown && shown > 0 && (
        <p className="text-xs text-muted-foreground">
          {t("admin.bdCall.historyMore")
            .replace("{shown}", String(shown))
            .replace("{total}", String(callCount))}
        </p>
      )}

      <LogCallDialog
        key={logging ? target.id : "closed"}
        target={logging ? { ...target, lastOutcome } : null}
        onOpenChange={(open) => {
          if (!open) setLogging(false);
        }}
      />
    </section>
  );
}
