import { CalendarDays, PhoneCall, UsersRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { AttachedLead } from "@/hooks/use-admin-assistant";
import type { Actor } from "@/services/bd.service";
import { useConfirmBdAction, useSourceOwner, useStaff } from "@/hooks/use-bd";
import { formatDate } from "@/lib/format-date";
import { useTranslations } from "@/lib/i18n";
import type { BdActionProposal } from "@/services/admin-assistant.service";
import { useLabels } from "../../bd/shared";
import {
  ProposalFact,
  ProposalFacts,
  ProposalFrame,
  ProposalNotice,
  useProposal,
} from "./ProposalFrame";

function person(a?: Actor | null) {
  return a?.full_name ? a.full_name + " · " + a.email : a?.email;
}

export function BdActionCard({
  proposal,
  lead,
}: {
  proposal: BdActionProposal;
  lead?: AttachedLead;
}) {
  const { t, locale } = useTranslations();
  const { label } = useLabels();
  const { state, error, confirm } = useProposal(proposal);
  const mutation = useConfirmBdAction();
  const { action, batch, lead_id, from_owner, outcome, follow_up_on } =
    proposal.confirm.body;
  const { split, total, previous_date } = proposal.preview;
  const staff = useStaff(!!batch && !state);
  const recipient = (id: string) =>
    person(staff.data?.find((u) => u.id === id));
  const activeOwner = from_owner ? recipient(from_owner) : undefined;
  const lookup = !!from_owner && !!staff.data && !activeOwner && !state;
  const former = useSourceOwner(from_owner, lookup);
  const source = activeOwner ?? person(former.data);
  const ready =
    (lead_id ?? undefined) === lead?.id &&
    (!batch ||
      (batch.staff_ids.every((id) => id !== from_owner && !!recipient(id)) &&
        (!from_owner || !!source) &&
        split?.length === batch.staff_ids.length));
  const loading = (!!batch && staff.isPending) || (lookup && former.isPending);
  const prefix = "admin.assistant.bd.";
  const operation = outcome && follow_up_on ? "callAndDate" : action;
  const offline =
    (mutation.error as { code?: string } | null)?.code === "BD_OFFLINE";
  return (
    <ProposalFrame
      proposal={proposal}
      icon={batch ? UsersRound : outcome ? PhoneCall : CalendarDays}
      badge={t(prefix + action)}
      title={
        lead_id
          ? lead?.id === lead_id
            ? lead.brand + " · " + (lead.source_ref || lead_id.slice(0, 8))
            : t(prefix + "lead")
          : t(prefix + "total", { count: total ?? 0 })
      }
      done={t(prefix + "done." + operation, { count: total ?? 1 })}
      error={offline ? label("BD_OFFLINE") : error}
      pending={mutation.isPending}
      confirm={
        <Button
          type="button"
          size="sm"
          disabled={mutation.isPending || !ready}
          onClick={() => confirm(() => mutation.mutateAsync(proposal))}
        >
          {t(prefix + "confirm." + operation)}
        </Button>
      }
    >
      <div className="space-y-2 text-xs">
        {lead && lead.id === lead_id && lead.company_name && (
          <p>{lead.company_name}</p>
        )}
        {action === "reassign" && (
          <ProposalNotice>{t(prefix + "replace")}</ProposalNotice>
        )}
        <ProposalFacts>
          {batch && !lead_id && (
            <ProposalFact label={label("tier")}>
              {batch.tier ?? label("all")}
            </ProposalFact>
          )}
          {batch && (
            <ProposalFact label={t(prefix + "source")}>
              {from_owner ? (source ?? "—") : label("none")}
            </ProposalFact>
          )}
          {outcome && (
            <ProposalFact label={label("call_outcome")}>
              {label(outcome)}
            </ProposalFact>
          )}
          {follow_up_on && (
            <ProposalFact label={label("next_step_on")}>
              {previous_date && <>{formatDate(previous_date, locale)} → </>}
              {formatDate(follow_up_on, locale)} (ICT)
            </ProposalFact>
          )}
        </ProposalFacts>
        {batch && (
          <ul className="divide-y rounded border">
            {batch.staff_ids.map((id, i) => (
              <li key={id} className="flex items-center gap-2 p-2">
                <span className="min-w-0 flex-1 break-words">
                  {recipient(id) ?? "—"}
                </span>
                <strong className="tabular-nums">{split?.[i]}</strong>
              </li>
            ))}
          </ul>
        )}
        {batch && !lead_id && <p>{t(prefix + "priority")}</p>}
        {proposal.preview.has_more && (
          <ProposalNotice>{t(prefix + "more")}</ProposalNotice>
        )}
        {outcome && <p>{t(prefix + "callEffect")}</p>}
        {follow_up_on && <p>{t(prefix + "dateEffect")}</p>}
        {outcome === "DO_NOT_CONTACT" ? (
          <ProposalNotice>{t(prefix + "stop")}</ProposalNotice>
        ) : (
          <p className="text-muted-foreground">{t(prefix + "consent")}</p>
        )}
        {!ready && !state && (
          <ProposalNotice>
            {t(loading ? "admin.assistant.loading" : prefix + "stale")}
          </ProposalNotice>
        )}
      </div>
    </ProposalFrame>
  );
}
