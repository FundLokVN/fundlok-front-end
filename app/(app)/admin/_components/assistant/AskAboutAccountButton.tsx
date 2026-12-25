"use client";

import { Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { AttachedAccount } from "@/hooks/use-admin-assistant";
import { useTranslations } from "@/lib/i18n";
import { CONTROL_HOVER } from "@/lib/ui-tokens";
import { cn } from "@/lib/utils";
import { useAskAboutAccount } from "./AssistantContext";

/**
 * Opens Ask FundLok with this account attached (backend spec §5.4). Nothing
 * where that is not on offer: the assistant is off, or the backend is older.
 */
export function AskAboutAccountButton({
  account,
  className,
}: {
  account: AttachedAccount;
  className?: string;
}) {
  const { t } = useTranslations();
  const ask = useAskAboutAccount();
  if (!ask) return null;
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      className={cn(CONTROL_HOVER, className)}
      onClick={(event) => ask(account, event.currentTarget)}
    >
      <Sparkles aria-hidden className="text-primary" />
      {t("admin.assistant.account.ask")}
    </Button>
  );
}
