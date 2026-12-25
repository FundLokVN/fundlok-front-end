"use client";

import { useState } from "react";
import { Loader2, PhoneCall } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useLogUserCall } from "@/hooks/use-admin";
import type { AttachedAccount } from "@/hooks/use-admin-assistant";
import { formatDate } from "@/lib/format-date";
import { useTranslations } from "@/lib/i18n";
import type { CallLogProposal } from "@/services/admin-assistant.service";
import { BD_CALL_NOTE_MAX_LENGTH } from "@/services/admin.service";
import { bdCallOutcomeLabel } from "../bd-calls/bd-call-config";
import { CardNote, CardPerson, personOn } from "./CardPerson";
import {
  ProposalFact,
  ProposalFacts,
  ProposalFrame,
  ProposalNotice,
  useProposal,
} from "./ProposalFrame";

/**
 * "Log that they asked for a call back": the assistant picked the outcome, the
 * admin types the note here and confirms. The same request as the users
 * table's own "Log call".
 */
export function CallLogCard({
  proposal,
  account,
}: {
  proposal: CallLogProposal;
  account: AttachedAccount | null;
}) {
  const { t, locale } = useTranslations();
  const { state, error, confirm } = useProposal(proposal);
  const { mutateAsync, isPending } = useLogUserCall();
  const [note, setNote] = useState("");
  const { preview, target } = proposal;
  const person = personOn(target, account);
  const tooLong = note.trim().length > BD_CALL_NOTE_MAX_LENGTH;

  return (
    <ProposalFrame
      proposal={proposal}
      icon={PhoneCall}
      badge={t("admin.assistant.proposal.call.badge")}
      title={<CardPerson person={person} target={target} />}
      done={t("admin.assistant.proposal.call.done")}
      error={error}
      confirm={
        person && (
          <Button
            type="button"
            size="sm"
            className="h-8"
            disabled={isPending || tooLong}
            onClick={() =>
              confirm(() =>
                mutateAsync({
                  userId: target.id,
                  body: { ...proposal.confirm.body, note: note.trim() || null },
                  proposalId: proposal.id,
                }),
              )
            }
          >
            {isPending && (
              <Loader2 aria-hidden className="h-3.5 w-3.5 animate-spin" />
            )}
            {t("admin.assistant.proposal.call.confirm")}
          </Button>
        )
      }
    >
      <div className="space-y-2 text-xs">
        <ProposalFacts>
          <ProposalFact label={t("admin.assistant.proposal.call.last")}>
            {preview.last_call
              ? t("admin.assistant.proposal.call.lastValue", {
                  outcome: bdCallOutcomeLabel(t, preview.last_call.outcome),
                  date: formatDate(preview.last_call.called_at, locale),
                  count: preview.calls,
                })
              : t("admin.bdCall.notCalled")}
          </ProposalFact>
          <ProposalFact label={t("admin.assistant.proposal.call.new")}>
            <span className="font-medium">
              {bdCallOutcomeLabel(t, preview.outcome)}
            </span>
          </ProposalFact>
        </ProposalFacts>
        {preview.last_call?.outcome === "DO_NOT_CALL" && (
          <ProposalNotice>{t("admin.bdCall.doNotCallWarning")}</ProposalNotice>
        )}
        {person && !state && (
          <CardNote
            value={note}
            onChange={setNote}
            label={t("admin.bdCall.noteLabel")}
            placeholder={t("admin.bdCall.notePlaceholder")}
            max={BD_CALL_NOTE_MAX_LENGTH}
            disabled={isPending}
          />
        )}
        <p className="text-muted-foreground">
          {t("admin.assistant.proposal.call.effect")}
        </p>
      </div>
    </ProposalFrame>
  );
}
