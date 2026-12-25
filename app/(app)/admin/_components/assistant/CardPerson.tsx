"use client";

import { useId } from "react";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { AttachedAccount } from "@/hooks/use-admin-assistant";
import { accountReference } from "@/lib/admin-assistant";
import { useTranslations } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { ProposalNotice } from "./ProposalFrame";

/**
 * The person a card is about, as this browser knows them: the account the
 * question was asked with, and only when the card is about that same account.
 */
export function personOn(
  target: { id: string },
  account: AttachedAccount | null,
): AttachedAccount | null {
  return account?.id === target.id ? account : null;
}

/** Name, email and reference; or that the card is not about who was asked. */
export function CardPerson({
  person,
  target,
}: {
  person: AttachedAccount | null;
  target: { id: string };
}) {
  const { t } = useTranslations();
  const reference = accountReference(target.id);
  if (!person) {
    return (
      <div className="text-xs font-normal">
        <ProposalNotice>
          {t("admin.assistant.proposal.otherAccount", { reference })}
        </ProposalNotice>
      </div>
    );
  }
  return (
    <>
      <p>
        {person.name}{" "}
        <span className="font-mono text-xs font-normal text-muted-foreground">
          {reference}
        </span>
      </p>
      {person.email !== person.name && (
        <p className="text-xs font-normal text-muted-foreground [overflow-wrap:anywhere]">
          {person.email}
        </p>
      )}
    </>
  );
}

/** The admin's own note, typed on the card so that Claude never sees it. */
export function CardNote({
  value,
  onChange,
  label,
  placeholder,
  max,
  disabled,
}: {
  value: string;
  onChange: (value: string) => void;
  label: string;
  placeholder: string;
  max: number;
  disabled: boolean;
}) {
  const { t } = useTranslations();
  const id = useId();
  const length = value.trim().length;
  const tooLong = length > max;
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id} className="text-xs">
        {label}
      </Label>
      <Textarea
        id={id}
        rows={2}
        value={value}
        disabled={disabled}
        aria-invalid={tooLong || undefined}
        aria-describedby={`${id}-hint`}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
        className="min-h-14"
      />
      <p
        id={`${id}-hint`}
        className="flex justify-between gap-2 text-[11px] text-muted-foreground"
      >
        <span>{t("admin.assistant.proposal.noteHint")}</span>
        <span
          className={cn("shrink-0 tabular-nums", tooLong && "text-destructive")}
        >
          {t("admin.bdCall.noteCount", { count: length, max })}
        </span>
      </p>
    </div>
  );
}
