"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { FileText, Loader2, Mail, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  BlogOutlineNotSaved,
  useConfirmBlogProposal,
  type AttachedAccount,
  type AttachedLead,
} from "@/hooks/use-admin-assistant";
import { useToast } from "@/hooks/use-toast";
import {
  EMAIL_HANDOFF_EVENT,
  isAdminHref,
  storeEmailHandoff,
} from "@/lib/admin-assistant";
import { apiErrorMessage } from "@/lib/api-error-message";
import { useTranslations } from "@/lib/i18n";
import type {
  AssistantProposal,
  BlogProposal,
  EmailProposal,
} from "@/services/admin-assistant.service";
import type { BlogPostDetail } from "@/services/admin-blog.service";
import { useAssistantContext } from "./AssistantContext";
import { describeAudience } from "./assistant-format";
import { BdActionCard } from "./BdActionCard";
import { CallLogCard } from "./CallLogCard";
import { PublishPostCard, UnpublishPostCard } from "./PostStatusCard";
import { ProposalFrame, ProposalNotice, useProposal } from "./ProposalFrame";
import { SuspendAccountCard } from "./SuspendAccountCard";

/**
 * Something the assistant prepared. Nothing happened yet: confirming opens the
 * email composer filled in (the admin still presses Send there), creates a
 * draft blog post, or sends the dashboard's own request for one action. Each
 * card works once and expires at the time shown. `account` is the one the
 * question was asked with, which the composer may no longer have attached.
 */
export function ProposalCard({
  proposal,
  account,
  lead,
}: {
  proposal: AssistantProposal;
  account: AttachedAccount | null;
  lead?: AttachedLead;
}) {
  switch (proposal.kind) {
    case "email_draft":
      return <EmailCard proposal={proposal} />;
    case "blog_post_draft":
      return <BlogDraftCard proposal={proposal} />;
    case "bd_action":
      return <BdActionCard proposal={proposal} lead={lead} />;
    case "call_log":
      return <CallLogCard proposal={proposal} account={account} />;
    case "blog_publish":
      return <PublishPostCard proposal={proposal} />;
    case "blog_unpublish":
      return <UnpublishPostCard proposal={proposal} />;
    case "account_suspend":
      return <SuspendAccountCard proposal={proposal} account={account} />;
    default:
      return <NewerCard proposal={proposal} />;
  }
}

/** A card from a newer backend than this tab: say so, and confirm nothing. */
function NewerCard({ proposal }: { proposal: never }) {
  const { t } = useTranslations();
  const { id, expires_at, title } = proposal as AssistantProposal;
  return (
    <ProposalFrame
      proposal={{ id, expires_at }}
      icon={RefreshCw}
      badge={t("admin.assistant.proposal.newer.badge")}
      title={title}
      confirm={null}
    >
      <p className="text-xs text-muted-foreground">
        {t("admin.assistant.proposal.newer.note")}
      </p>
    </ProposalFrame>
  );
}

function EmailCard({ proposal }: { proposal: EmailProposal }) {
  const { t } = useTranslations();
  return (
    <ProposalFrame
      proposal={proposal}
      icon={Mail}
      badge={t("admin.assistant.proposal.email.badge")}
      title={proposal.preview.subject}
      confirm={<ConfirmEmail proposal={proposal} />}
    >
      <EmailPreview proposal={proposal} />
    </ProposalFrame>
  );
}

function BlogDraftCard({ proposal }: { proposal: BlogProposal }) {
  const { t } = useTranslations();
  return (
    <ProposalFrame
      proposal={proposal}
      icon={FileText}
      badge={t("admin.assistant.proposal.blog.badge")}
      title={proposal.preview.title}
      confirm={<ConfirmBlog proposal={proposal} />}
    >
      <BlogPreview proposal={proposal} />
    </ProposalFrame>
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
        <ProposalNotice>
          {t("admin.assistant.proposal.email.overLimit", {
            limit: preview.composer_limit,
          })}
        </ProposalNotice>
      )}
      {preview.heading && (
        <p className="font-medium text-foreground">{preview.heading}</p>
      )}
      <p className="line-clamp-6 whitespace-pre-line text-foreground/80">
        {preview.body_text}
      </p>
      {preview.placeholders.length > 0 && (
        <ProposalNotice>
          {t("admin.assistant.proposal.email.placeholders", {
            list: preview.placeholders.join(", "),
          })}
        </ProposalNotice>
      )}
      {preview.unverified_numbers.length > 0 && (
        <ProposalNotice>
          {t("admin.assistant.answer.unverified", {
            list: preview.unverified_numbers.join(", "),
          })}
        </ProposalNotice>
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
        <ProposalNotice>
          {t("admin.assistant.proposal.blog.competing", {
            count: competing.length,
            titles: competing.map((post) => `“${post.title}”`).join(", "),
          })}
        </ProposalNotice>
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

function ConfirmEmail({ proposal }: { proposal: EmailProposal }) {
  const { t } = useTranslations();
  const router = useRouter();
  const { setOpen } = useAssistantContext();
  const { mark, stillValid } = useProposal(proposal);
  return (
    <Button
      type="button"
      size="sm"
      className="h-8"
      onClick={() => {
        if (!stillValid()) return;
        storeEmailHandoff(proposal.confirm.body);
        mark("used");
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

function ConfirmBlog({ proposal }: { proposal: BlogProposal }) {
  const { t, locale } = useTranslations();
  const router = useRouter();
  const { toast } = useToast();
  const { setOpen } = useAssistantContext();
  const { mark, stillValid } = useProposal(proposal);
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
          mark("used");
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
