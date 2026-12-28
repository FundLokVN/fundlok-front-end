"use client";

import { useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Info,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { apiErrorMessage } from "@/lib/api-error-message";
import { formatTimeIct } from "@/lib/format-date";
import { useTranslations } from "@/lib/i18n";
import type { ApiError } from "@/lib/types";
import { CONTROL_HOVER } from "@/lib/ui-tokens";
import { cn } from "@/lib/utils";
import { useAssistantContext, type ProposalState } from "./AssistantContext";

/** Refusals that end a card. Nothing was changed by the request they answer. */
const ENDS_THE_CARD: Record<string, ProposalState> = {
  ADMIN_ASSIST_CARD_USED: "alreadyUsed",
  ADMIN_ASSIST_CARD_EXPIRED: "expired",
  ADMIN_ASSIST_CARD_CHANGED: "changed",
  ADMIN_ASSIST_CARD_UNKNOWN: "refused",
  // The person became staff after the card was made.
  BD_CALL_STAFF_ACCOUNT: "changed",
  BD_ALLOCATION_CHANGED: "changed",
  BD_OWNER_NOT_STAFF: "changed",
};

/** What every card can do: act once, and only while it is valid. */
export function useProposal(proposal: { id: string; expires_at: string }) {
  const { t, locale } = useTranslations();
  const { proposalState, markProposal } = useAssistantContext();
  const [error, setError] = useState<string | null>(null);
  const mark = (state: ProposalState) => markProposal(proposal.id, state);

  // Checked on the click itself, so a card left open for an hour cannot act.
  const stillValid = () => {
    if (Date.now() <= Date.parse(proposal.expires_at)) return true;
    mark("expired");
    return false;
  };

  /**
   * Sends the request a card confirms and settles the card by its answer. Any
   * other failure, a lost connection included, leaves it open to try again:
   * the server lets a card through once, so nothing can happen twice.
   */
  const confirm = async (request: () => Promise<unknown>) => {
    if (!stillValid()) return false;
    setError(null);
    try {
      await request();
      mark("used");
      return true;
    } catch (err) {
      const ended = ENDS_THE_CARD[(err as ApiError | null)?.code ?? ""];
      if (ended) mark(ended);
      else
        setError(
          [
            t("admin.assistant.proposal.failed"),
            apiErrorMessage(err, locale, ""),
          ]
            .filter(Boolean)
            .join(" "),
        );
      return false;
    }
  };

  return {
    state: proposalState[proposal.id] as ProposalState | undefined,
    error,
    mark,
    stillValid,
    confirm,
  };
}

/** The frame of a card: what it is, its preview, and Confirm or how it ended. */
export function ProposalFrame({
  proposal,
  icon: Icon,
  badge,
  title,
  done,
  error,
  pending,
  confirm,
  children,
}: {
  proposal: { id: string; expires_at: string };
  icon: LucideIcon;
  badge: string;
  title: React.ReactNode;
  /** What to say once it is confirmed; "Done." when left out. */
  done?: string;
  error?: string | null;
  pending?: boolean;
  /** The Confirm button, or null when this card cannot be confirmed here. */
  confirm: React.ReactNode;
  children: React.ReactNode;
}) {
  const { t } = useTranslations();
  const { state, mark } = useProposal(proposal);
  return (
    <div className="space-y-3 rounded-md border bg-muted/20 p-3">
      <div className="flex items-start gap-2">
        <Icon aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
        <div className="min-w-0 space-y-0.5">
          <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
            {badge}
          </p>
          <div className="text-sm font-medium break-words text-foreground">
            {title}
          </div>
        </div>
      </div>

      {children}

      {state ? (
        <Ending state={state} done={done} />
      ) : (
        <>
          {error && (
            <p role="alert" className="text-xs text-destructive">
              {error}
            </p>
          )}
          <div className="flex flex-wrap items-center gap-2">
            {confirm}
            <Button
              type="button"
              size="sm"
              variant="ghost"
              className={cn("h-8", CONTROL_HOVER)}
              disabled={pending}
              onClick={() => mark("dismissed")}
            >
              {t("admin.assistant.proposal.dismiss")}
            </Button>
            <span className="ml-auto text-[11px] text-muted-foreground">
              {t("admin.assistant.proposal.validUntil", {
                time: formatTimeIct(proposal.expires_at),
              })}
            </span>
          </div>
        </>
      )}
    </div>
  );
}

function Ending({ state, done }: { state: ProposalState; done?: string }) {
  const { t } = useTranslations();
  const refused = state === "changed" || state === "refused";
  const Icon = state === "used" ? CheckCircle2 : refused ? AlertTriangle : Info;
  return (
    <p
      data-state={state}
      className={cn(
        "flex items-start gap-1.5 text-xs",
        state === "used"
          ? "text-emerald-700 dark:text-emerald-400"
          : refused
            ? "text-amber-700 dark:text-amber-400"
            : "text-muted-foreground",
      )}
    >
      <Icon aria-hidden className="mt-px h-3.5 w-3.5 shrink-0" />
      <span className="min-w-0 break-words">
        {(state === "used" && done) || t(`admin.assistant.proposal.${state}`)}
      </span>
    </p>
  );
}

export function ProposalNotice({ children }: { children: React.ReactNode }) {
  return (
    <p className="flex items-start gap-1.5 text-amber-700 dark:text-amber-400">
      <AlertTriangle aria-hidden className="mt-px h-3.5 w-3.5 shrink-0" />
      <span className="min-w-0 break-words">{children}</span>
    </p>
  );
}

/** The facts a card is confirmed on, one per line. */
export function ProposalFacts({ children }: { children: React.ReactNode }) {
  return <dl className="space-y-1.5">{children}</dl>;
}

export function ProposalFact({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex gap-2">
      <dt className="w-20 shrink-0 text-muted-foreground">{label}</dt>
      <dd className="min-w-0 flex-1 break-words text-foreground">{children}</dd>
    </div>
  );
}

/** "Draft → Published", read out as "from Draft to Published". */
export function ProposalChange({ from, to }: { from: string; to: string }) {
  const { t } = useTranslations();
  return (
    <>
      <span className="sr-only">
        {t("admin.assistant.proposal.fromTo", { from, to })}
      </span>
      <span aria-hidden className="flex flex-wrap items-center gap-1.5">
        <span className="text-muted-foreground">{from}</span>
        <ArrowRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
        <span className="font-medium">{to}</span>
      </span>
    </>
  );
}
