"use client";

import { UserRound, X } from "lucide-react";
import type { AttachedAccount } from "@/hooks/use-admin-assistant";
import { accountReference } from "@/lib/admin-assistant";
import { useTranslations } from "@/lib/i18n";
import { cn } from "@/lib/utils";

/**
 * The account a question is about: its name, which stays in this browser, and
 * the reference Claude knows it by. Removable on the composer, plain on a
 * question already asked.
 */
export function AttachedAccountChip({
  account,
  onRemove,
  className,
}: {
  account: AttachedAccount;
  onRemove?: () => void;
  className?: string;
}) {
  const { t } = useTranslations();
  return (
    <span
      className={cn(
        "inline-flex max-w-full items-center gap-1.5 rounded-full border bg-muted/30 px-2.5 py-1 text-xs text-foreground",
        onRemove && "pr-1",
        className,
      )}
    >
      <UserRound aria-hidden className="h-3.5 w-3.5 shrink-0 text-primary" />
      <span className="sr-only">{t("admin.assistant.account.about")}: </span>
      <span className="min-w-0 truncate font-medium" title={account.name}>
        {account.name}
      </span>
      <span className="shrink-0 font-mono text-muted-foreground">
        {accountReference(account.id)}
      </span>
      {onRemove && (
        <button
          type="button"
          onClick={onRemove}
          aria-label={t("admin.assistant.account.remove", {
            name: account.name,
          })}
          className="shrink-0 rounded-full p-1.5 text-muted-foreground hover:text-foreground"
        >
          <X aria-hidden className="h-3 w-3" />
        </button>
      )}
    </span>
  );
}
