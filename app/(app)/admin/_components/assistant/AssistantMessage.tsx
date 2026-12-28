"use client";

import Link from "next/link";
import { AlertTriangle, ArrowRight, Info, Loader2 } from "lucide-react";
import type {
  AssistantItem,
  AttachedAccount,
} from "@/hooks/use-admin-assistant";
import { isAdminHref } from "@/lib/admin-assistant";
import { formatDateTime } from "@/lib/format-date";
import { useTranslations } from "@/lib/i18n";
import { CONTROL_HOVER } from "@/lib/ui-tokens";
import { cn } from "@/lib/utils";
import { AssistantChart } from "./AssistantChart";
import { useAssistantContext } from "./AssistantContext";
import { AssistantMarkdown } from "./AssistantMarkdown";
import { formatFigure, type Translate } from "./assistant-format";
import { ProposalCard } from "./ProposalCard";

/** A label from the dictionary, or `fallback` when it has none. */
function labelOr(t: Translate, key: string, fallback: string): string {
  const value = t(key);
  return value === key ? fallback : value;
}

/** What the assistant is doing right now, in the admin's language. */
export function phaseLabel(
  t: Translate,
  phase: AssistantItem["phase"],
): string {
  if (!phase || phase.phase === "thinking")
    return t("admin.assistant.phase.thinking");
  if (phase.phase === "writing") return t("admin.assistant.phase.writing");
  const tool = labelOr(t, `admin.assistant.tools.${phase.tool}`, "");
  return tool ? t("admin.assistant.phase.tool", { tool }) : phase.text;
}

/** The admin's words for a refusal or a failure, by its X-Error-Code. */
export function errorLabel(
  t: Translate,
  error: AssistantItem["error"],
): string {
  const kind = error?.code?.replace(/^ADMIN_ASSIST_/, "") ?? "";
  if (kind) {
    const known = labelOr(t, `admin.assistant.errors.${kind}`, "");
    if (known) return known;
  }
  // A 422 without a code is a refused model or a message that is too long.
  return error?.status === 422 && error.message
    ? error.message
    : t("admin.assistant.errors.FAILED");
}

export function AssistantMessage({
  item,
  account,
}: {
  item: AssistantItem;
  /** The account the question before this answer was asked with. */
  account: AttachedAccount | null;
}) {
  const { t, locale } = useTranslations();
  const { setOpen } = useAssistantContext();
  const close = () => setOpen(false);
  const final = item.final;

  if (item.state === "streaming" && !item.text) {
    return (
      <p
        className="flex items-center gap-2 text-sm text-muted-foreground"
        role="status"
      >
        <Loader2 className="h-4 w-4 animate-spin" />
        {phaseLabel(t, item.phase)}
      </p>
    );
  }

  if (item.state === "error") {
    return (
      <p className="flex items-start gap-2 rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
        {errorLabel(t, item.error)}
      </p>
    );
  }

  if (item.state === "stopped" && !item.text) {
    return (
      <p className="text-sm text-muted-foreground">
        {t("admin.assistant.answer.stopped")}
      </p>
    );
  }

  return (
    <div className="space-y-3">
      {final && final.highlights.length > 0 && (
        <dl className="grid grid-cols-2 gap-2">
          {final.highlights.map((highlight, i) => (
            <div key={i} className="rounded-md border bg-card p-2.5">
              <dt className="text-[11px] leading-tight text-muted-foreground">
                {highlight.label}
              </dt>
              <dd className="mt-1 text-base font-semibold tabular-nums text-foreground">
                {formatFigure(highlight.value, highlight.unit, locale, t, {
                  compact: highlight.unit === "VND",
                })}
              </dd>
            </div>
          ))}
        </dl>
      )}

      <AssistantMarkdown text={item.text} onNavigate={close} />

      {item.state === "streaming" && (
        <p className="flex items-center gap-2 text-xs text-muted-foreground">
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
          {phaseLabel(t, item.phase)}
        </p>
      )}

      {final?.chart && <AssistantChart chart={final.chart} />}

      {final?.partial && (
        <Notice tone="info">{t("admin.assistant.answer.partial")}</Notice>
      )}
      {!!final?.masked_in_images && (
        <Notice tone="info">
          {t("admin.assistant.answer.masked", {
            count: final.masked_in_images,
          })}
        </Notice>
      )}
      {final && final.unverified_numbers.length > 0 && (
        <Notice tone="warn">
          {t("admin.assistant.answer.unverified", {
            list: final.unverified_numbers.join(", "),
          })}
        </Notice>
      )}

      {final?.proposals.map((proposal) => (
        <ProposalCard
          key={proposal.id}
          proposal={proposal}
          account={account}
          lead={item.lead}
        />
      ))}

      {final && final.links.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {final.links
            .filter((link) => isAdminHref(link.href))
            .map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={close}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium text-foreground",
                  CONTROL_HOVER,
                )}
              >
                {link.label}
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            ))}
        </div>
      )}

      {final && (
        <div className="space-y-1 text-[11px] text-muted-foreground">
          {final.sources.length > 0 && (
            <details>
              <summary className="cursor-pointer select-none">
                {t("admin.assistant.answer.sources", {
                  count: final.sources.length,
                })}
              </summary>
              <ul className="mt-1 space-y-0.5 pl-3">
                {final.sources.map((source, i) => (
                  <li key={i}>
                    {labelOr(
                      t,
                      `admin.assistant.tools.${source.tool}`,
                      source.tool,
                    )}
                    {source.as_of &&
                      ` · ${t("admin.assistant.answer.asOf", {
                        time: formatDateTime(source.as_of, locale),
                      })}`}
                  </li>
                ))}
              </ul>
            </details>
          )}
          <p>
            {t("admin.assistant.answer.meta", {
              model: final.model,
              cost: final.cost_usd.toFixed(3),
            })}
          </p>
        </div>
      )}
    </div>
  );
}

function Notice({
  tone,
  children,
}: {
  tone: "info" | "warn";
  children: React.ReactNode;
}) {
  const Icon = tone === "warn" ? AlertTriangle : Info;
  return (
    <p
      className={cn(
        "flex items-start gap-2 rounded-md p-2.5 text-xs",
        tone === "warn"
          ? "bg-amber-500/10 text-amber-700 dark:text-amber-400"
          : "bg-muted text-muted-foreground",
      )}
    >
      <Icon className="mt-px h-3.5 w-3.5 shrink-0" />
      <span>{children}</span>
    </p>
  );
}
