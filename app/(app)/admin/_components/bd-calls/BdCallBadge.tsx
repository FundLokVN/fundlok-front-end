"use client";

import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { bdCallOutcomeLabel, bdCallTone } from "./bd-call-config";

type Translate = (
  key: string,
  values?: Record<string, string | number>,
) => string;

/** A call outcome as a badge; no outcome reads as "Not called". */
export function BdCallBadge({
  outcome,
  t,
  className,
}: {
  outcome: string | null | undefined;
  t: Translate;
  className?: string;
}) {
  if (!outcome) {
    return (
      <Badge
        variant="outline"
        className={cn("text-muted-foreground", className)}
      >
        {t("admin.bdCall.notCalled")}
      </Badge>
    );
  }
  return (
    <Badge variant="outline" className={cn(bdCallTone(outcome), className)}>
      {bdCallOutcomeLabel(t, outcome)}
    </Badge>
  );
}
