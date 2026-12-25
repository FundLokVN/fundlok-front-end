"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, FileText, Loader2, Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  BlogOutlineNotSaved,
  useConfirmBlogProposal,
} from "@/hooks/use-admin-assistant";
import { useToast } from "@/hooks/use-toast";
import {
  EMAIL_HANDOFF_EVENT,
  isAdminHref,
  storeEmailHandoff,
} from "@/lib/admin-assistant";
import { apiErrorMessage } from "@/lib/api-error-message";
import { formatTimeIct } from "@/lib/format-date";
import { useTranslations } from "@/lib/i18n";
import { CONTROL_HOVER } from "@/lib/ui-tokens";
import { cn } from "@/lib/utils";
import type {
  AssistantProposal,
  BlogProposal,
  EmailProposal,
} from "@/services/admin-assistant.service";
import type { BlogPostDetail } from "@/services/admin-blog.service";
import { useAssistantContext } from "./AssistantContext";
import { describeAudience } from "./assistant-format";

/**
 * A draft the assistant prepared. Nothing happened yet: confirming opens the
 * email composer filled in (the admin still presses Send there) or creates a
 * draft blog post. Each card works once and lapses after 30 minutes.
 */
export function ProposalCard({ proposal }: { proposal: AssistantProposal }) {
  const { t } = useTranslations();
  const { proposalState, markProposal } = useAssistantContext();
  const [expired, setExpired] = useState(false);
  const state = proposalState[proposal.id];
  const closed = Boolean(state) || expired;

  // Checked on the click itself, so a card left open for an hour cannot act.
  const stillValid = () => {
    if (Date.now() <= Date.parse(proposal.expires_at)) return true;
    setExpired(true);
    return false;
  };

  return (
    <div className="space-y-3 rounded-md border bg-muted/20 p-3">
      <div className="flex items-start gap-2">
        {proposal.kind === "email_draft" ? (
          <Mail className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
        ) : (
          <FileText className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
        )}
        <div className="min-w-0 space-y-0.5">
          <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
            {t(
              proposal.kind === "email_draft"
                ? "admin.assistant.proposal.email.badge"
                : "admin.assistant.proposal.blog.badge",
            )}
          </p>
          <p className="text-sm font-medium break-words text-foreground">
            {proposal.kind === "email_draft"
              ? proposal.preview.subject
              : proposal.preview.title}
          </p>
        </div>
      </div>

      {proposal.kind === "email_draft" ? (
        <EmailPreview proposal={proposal} />
      ) : (
        <BlogPreview proposal={proposal} />
      )}

      {closed ? (
        <p className="text-xs text-muted-foreground">
          {expired
            ? t("admin.assistant.proposal.expired")
            : state === "used"
              ? t("admin.assistant.proposal.used")
              : t("admin.assistant.proposal.dismissed")}
        </p>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          {proposal.kind === "email_draft" ? (
            <ConfirmEmail proposal={proposal} stillValid={stillValid} />
          ) : (
            <ConfirmBlog proposal={proposal} stillValid={stillValid} />
          )}
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className={cn("h-8", CONTROL_HOVER)}
            onClick={() => markProposal(proposal.id, "dismissed")}
          >
            {t("admin.assistant.proposal.dismiss")}
          </Button>
          <span className="ml-auto text-[11px] text-muted-foreground">
            {t("admin.assistant.proposal.validUntil", {
              time: formatTimeIct(proposal.expires_at),
            })}
          </span>
        </div>
      )}
    </div>
  );
}

function EmailPreview({ proposal }: { proposal: EmailProposal }) {
  const { t, locale } = useTranslations();
  const { preview } = proposal;
  const audience = describeAudience(proposal.confirm.body.audience, locale, t);
  return (
    <div className="space-y-2 text-xs">
      <p className="text-muted-foreground">
        {t("admin.assistant.proposal.email.audience", {
          audience,
          count: preview.audience_count,
        })}
      </p>
      {preview.audience_over_limit && (
        <Notice>
          {t("admin.assistant.proposal.email.overLimit", {
            limit: preview.composer_limit,
          })}
        </Notice>
      )}
      {preview.heading && (
        <p className="font-medium text-foreground">{preview.heading}</p>
      )}
      <p className="line-clamp-6 whitespace-pre-line text-foreground/80">
        {preview.body_text}
      </p>
      {preview.button_label &&
        (preview.button_url ? (
          <p className="break-all text-muted-foreground">
            {t("admin.assistant.proposal.email.button", {
              label: preview.button_label,
              url: preview.button_url,
            })}
          </p>
        ) : (
          <Notice>
            {t("admin.assistant.proposal.email.buttonNoLink", {
              label: preview.button_label,
            })}
          </Notice>
        ))}
      {preview.placeholders.length > 0 && (
        <Notice>
          {t("admin.assistant.proposal.email.placeholders", {
            list: preview.placeholders.join(", "),
          })}
        </Notice>
      )}
      {preview.unverified_numbers.length > 0 && (
        <Notice>
          {t("admin.assistant.answer.unverified", {
            list: preview.unverified_numbers.join(", "),
          })}
        </Notice>
      )}
      <p className="text-muted-foreground">
        {t("admin.assistant.proposal.email.note")}
      </p>
    </div>
  );
}

function BlogPreview({ proposal }: { proposal: BlogProposal }) {
  const { t } = useTranslations();
  const { preview } = proposal;
  const competing = preview.posts_already_targeting_keyword;
  return (
    <div className="space-y-2 text-xs">
      <p className="text-muted-foreground">
        {t("admin.assistant.proposal.blog.keyword", {
          keyword: preview.focus_keyword,
        })}
      </p>
      {competing.length > 0 && (
        <Notice>
          {t("admin.assistant.proposal.blog.competing", {
            count: competing.length,
            titles: competing.map((post) => `“${post.title}”`).join(", "),
          })}
        </Notice>
      )}
      <p className="text-foreground/80">{preview.excerpt}</p>
      <div>
        <p className="mb-1 font-medium text-foreground">
          {t("admin.assistant.proposal.blog.outline")}
        </p>
        <ol className="list-decimal space-y-0.5 pl-5 text-foreground/80">
          {preview.sections.map((section, i) => (
            <li key={i}>{section.heading}</li>
          ))}
        </ol>
      </div>
      <p className="text-muted-foreground">
        {t("admin.assistant.proposal.blog.note")}
      </p>
    </div>
  );
}

function Notice({ children }: { children: React.ReactNode }) {
  return (
    <p className="flex items-start gap-1.5 text-amber-700 dark:text-amber-400">
      <AlertTriangle className="mt-px h-3.5 w-3.5 shrink-0" />
      <span>{children}</span>
    </p>
  );
}

function ConfirmEmail({
  proposal,
  stillValid,
}: {
  proposal: EmailProposal;
  stillValid: () => boolean;
}) {
  const { t } = useTranslations();
  const router = useRouter();
  const { markProposal, setOpen } = useAssistantContext();
  return (
    <Button
      type="button"
      size="sm"
      className="h-8"
      onClick={() => {
        if (!stillValid()) return;
        storeEmailHandoff(proposal.confirm.body);
        markProposal(proposal.id, "used");
        setOpen(false);
        // A composer already on screen picks it up from the event; one that
        // mounts after the navigation reads it on mount.
        window.dispatchEvent(new Event(EMAIL_HANDOFF_EVENT));
        router.push("/admin/email");
      }}
    >
      {t("admin.assistant.proposal.email.confirm")}
    </Button>
  );
}

function ConfirmBlog({
  proposal,
  stillValid,
}: {
  proposal: BlogProposal;
  stillValid: () => boolean;
}) {
  const { t, locale } = useTranslations();
  const router = useRouter();
  const { toast } = useToast();
  const { markProposal, setOpen } = useAssistantContext();
  const { mutateAsync, isPending } = useConfirmBlogProposal();
  // Set once the draft exists but its outline was not saved: a retry saves
  // into this draft instead of creating another one.
  const [created, setCreated] = useState<BlogPostDetail | null>(null);

  return (
    <Button
      type="button"
      size="sm"
      className="h-8"
      disabled={isPending}
      onClick={async () => {
        // The draft already exists on a retry, so the card's expiry no longer applies.
        if (!created && !stillValid()) return;
        try {
          const post = await mutateAsync({ proposal, created });
          markProposal(proposal.id, "used");
          const href = proposal.confirm.open.replace("{id}", post.id);
          setOpen(false);
          router.push(isAdminHref(href) ? href : `/admin/blog/${post.id}`);
        } catch (error) {
          const outlineLost = error instanceof BlogOutlineNotSaved;
          if (outlineLost) setCreated(error.post);
          toast({
            variant: "destructive",
            title: t(
              outlineLost
                ? "admin.assistant.proposal.blog.outlineFailed"
                : "admin.assistant.proposal.blog.failed",
            ),
            description: apiErrorMessage(
              outlineLost ? error.cause : error,
              locale,
              t("admin.assistant.errors.FAILED"),
            ),
          });
        }
      }}
    >
      {isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
      {t(
        isPending
          ? "admin.assistant.proposal.blog.creating"
          : created
            ? "admin.assistant.proposal.blog.retry"
            : "admin.assistant.proposal.blog.confirm",
      )}
    </Button>
  );
}
