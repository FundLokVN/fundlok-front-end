"use client";

import { useState } from "react";
import { Loader2, UserRoundX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useSetUserStatus } from "@/hooks/use-admin";
import type { AttachedAccount } from "@/hooks/use-admin-assistant";
import { enumLabel } from "@/lib/enum-labels";
import { useTranslations } from "@/lib/i18n";
import type { AccountSuspendProposal } from "@/services/admin-assistant.service";
import { AdminActionConfirmation } from "../AdminActionConfirmation";
import { CardNote, CardPerson, personOn } from "./CardPerson";
import {
  ProposalChange,
  ProposalFact,
  ProposalFacts,
  ProposalFrame,
  useProposal,
} from "./ProposalFrame";

// The endpoint sets no limit; this keeps the audit log readable.
const REASON_MAX_LENGTH = 500;

/**
 * "Suspend this account". The backend offers it only while its own switch is
 * on (spec Q14). It asks twice, like the Users page it stands in for.
 */
export function SuspendAccountCard({
  proposal,
  account,
}: {
  proposal: AccountSuspendProposal;
  account: AttachedAccount | null;
}) {
  const { t } = useTranslations();
  const { state, error, confirm } = useProposal(proposal);
  const { mutateAsync, isPending } = useSetUserStatus();
  const [reason, setReason] = useState("");
  const { preview, target } = proposal;
  const person = personOn(target, account);
  const effect = t("admin.assistant.proposal.suspend.effect");
  const blocked = isPending || reason.trim().length > REASON_MAX_LENGTH;

  return (
    <ProposalFrame
      proposal={proposal}
      icon={UserRoundX}
      badge={t("admin.assistant.proposal.suspend.badge")}
      title={<CardPerson person={person} target={target} />}
      done={t("admin.assistant.proposal.suspend.done")}
      error={error}
      confirm={
        person && (
          <AdminActionConfirmation
            trigger={
              <Button
                type="button"
                size="sm"
                variant="destructive"
                className="h-8"
                disabled={blocked}
              >
                {isPending && (
                  <Loader2 aria-hidden className="h-3.5 w-3.5 animate-spin" />
                )}
                {t("admin.assistant.proposal.suspend.confirm")}
              </Button>
            }
            title={t("admin.userPreview.confirmSuspendTitle")}
            description={`${person.name} (${person.email}). ${effect}`}
            cancelLabel={t("common.cancel")}
            confirmLabel={t("admin.userPreview.confirmSuspendAction")}
            confirmDisabled={blocked}
            destructive
            onConfirm={() =>
              void confirm(() =>
                mutateAsync({
                  id: target.id,
                  body: {
                    ...proposal.confirm.body,
                    note: reason.trim() || null,
                  },
                  proposalId: proposal.id,
                }),
              )
            }
          />
        )
      }
    >
      <div className="space-y-2 text-xs">
        <ProposalFacts>
          <ProposalFact label={t("admin.blog.columns.status")}>
            <ProposalChange
              from={enumLabel(t, "userStatus", preview.status_now)}
              to={enumLabel(t, "userStatus", preview.status_after)}
            />
          </ProposalFact>
        </ProposalFacts>
        {person && !state && (
          <CardNote
            value={reason}
            onChange={setReason}
            label={t("admin.assistant.proposal.suspend.reason")}
            placeholder={t("admin.assistant.proposal.suspend.reasonHint")}
            max={REASON_MAX_LENGTH}
            disabled={isPending}
          />
        )}
        <p className="text-muted-foreground">{effect}</p>
      </div>
    </ProposalFrame>
  );
}
