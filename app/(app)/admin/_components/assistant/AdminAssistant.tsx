"use client";

import { Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetTrigger } from "@/components/ui/sheet";
import { useTranslations } from "@/lib/i18n";
import { CONTROL_HOVER } from "@/lib/ui-tokens";
import { cn } from "@/lib/utils";
import { AssistantProvider, useAssistantContext } from "./AssistantContext";
import { AssistantPanel } from "./AssistantPanel";

/**
 * "Ask FundLok" in the admin top bar (backend docs/specs/admin/admin-assistant.md).
 * Shown only to the admins the backend switches it on for. The conversation
 * lives in the admin layout, so it survives moving between admin screens.
 */
export function AdminAssistant() {
  return (
    <AssistantProvider>
      <AssistantLauncher />
    </AssistantProvider>
  );
}

function AssistantLauncher() {
  const { t } = useTranslations();
  const { status, open, setOpen } = useAssistantContext();
  if (!status?.enabled) return null;

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className={cn(
            "h-9 gap-1.5 px-2.5 text-muted-foreground",
            CONTROL_HOVER,
          )}
          aria-label={t("admin.assistant.open")}
        >
          <Sparkles className="h-4 w-4 text-primary" />
          <span className="hidden sm:inline">{t("admin.assistant.open")}</span>
        </Button>
      </SheetTrigger>
      <AssistantPanel />
    </Sheet>
  );
}
