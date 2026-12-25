"use client";

import { PhoneCall } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/lib/format-date";
import { CONTROL_HOVER } from "@/lib/ui-tokens";
import { cn } from "@/lib/utils";
import type { AdminUserRow } from "@/services/admin.service";
import { BdCallBadge } from "./BdCallBadge";
import { isStaffRole } from "./bd-call-config";

type Translate = (
  key: string,
  values?: Record<string, string | number>,
) => string;

/**
 * The users table's BD call column: the latest outcome, how many calls and
 * when the last one was, and a button that logs another.
 *
 * Staff are never called, so they get a dash. A backend that predates the
 * call log sends none of the fields: the cell is empty rather than claiming
 * "Not called".
 */
export function BdCallCell({
  user,
  t,
  locale,
  onLog,
}: {
  user: AdminUserRow;
  t: Translate;
  locale: string;
  onLog: (user: AdminUserRow) => void;
}) {
  if (isStaffRole(user.role)) {
    return <span className="text-muted-foreground">—</span>;
  }
  if (user.call_count === undefined) return null;

  const name = user.full_name || user.email;
  return (
    <div className="flex items-center gap-2">
      <div className="flex min-w-0 flex-col items-start gap-1">
        <BdCallBadge outcome={user.last_call_outcome} t={t} />
        {user.call_count > 0 && user.last_called_at && (
          <span className="whitespace-nowrap text-xs tabular-nums text-muted-foreground">
            {t("admin.bdCall.callSummary")
              .replace("{count}", String(user.call_count))
              .replace("{date}", formatDate(user.last_called_at, locale))}
          </span>
        )}
      </div>
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        className={cn("shrink-0 text-muted-foreground", CONTROL_HOVER)}
        title={t("admin.bdCall.logCall")}
        aria-label={t("admin.bdCall.logCallFor").replace("{name}", name)}
        // The row opens the user panel on click; this button only logs a call.
        onClick={(event) => {
          event.stopPropagation();
          onLog(user);
        }}
      >
        <PhoneCall aria-hidden />
      </Button>
    </div>
  );
}
