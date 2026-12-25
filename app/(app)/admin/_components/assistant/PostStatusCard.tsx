"use client";

import Link from "next/link";
import { FileCheck2, FileMinus2, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  useBlogPostVersion,
  usePublishBlogPost,
  useSubmitBlogSitemap,
  useUnpublishBlogPost,
} from "@/hooks/use-admin-blog";
import { useToast } from "@/hooks/use-toast";
import { documentParts, seoChecklist } from "@/lib/blog/seo-checklist";
import { formatDate } from "@/lib/format-date";
import { useTranslations } from "@/lib/i18n";
import type {
  BlogPublishProposal,
  BlogUnpublishProposal,
} from "@/services/admin-assistant.service";
import type { BlogPostDetail } from "@/services/admin-blog.service";
import {
  checklistInput,
  draftFromPost,
  missingForPublish,
} from "../../blog/_components/post-editor";
import { refreshPublicBlog } from "../../blog/actions";
import { useAssistantContext } from "./AssistantContext";
import { formatFigure } from "./assistant-format";
import {
  ProposalChange,
  ProposalFact,
  ProposalFacts,
  ProposalFrame,
  ProposalNotice,
  useProposal,
} from "./ProposalFrame";

/** Expire the public blog's cache, as the editor does after the same writes. */
async function refreshBlog(): Promise<boolean> {
  try {
    return (await refreshPublicBlog()).ok;
  } catch {
    return false;
  }
}

/** Puts the saved version of a post online: the editor's own Publish. */
export function PublishPostCard({
  proposal,
}: {
  proposal: BlogPublishProposal;
}) {
  const { t } = useTranslations();
  const { toast } = useToast();
  const { target, preview } = proposal;
  const { version } = proposal.confirm.body;
  const { state, error, confirm } = useProposal(proposal);
  const publish = usePublishBlogPost(target.id, proposal.id);
  const submitSitemap = useSubmitBlogSitemap();
  // The saved post, for the editor's own checks. Without it (it changed, or did
  // not load) the server's checks still decide.
  const { data: post } = useBlogPostVersion(target.id, version);
  // The editor also asks for the cover's alt text, which the server does not.
  const missing = post
    ? missingForPublish(draftFromPost(post), documentParts(post.content).text)
    : [];

  const onConfirm = async () => {
    if (!(await confirm(() => publish.mutateAsync(version)))) return;
    // Google is asked to re-read the sitemap only once the post is in it.
    if (await refreshBlog()) submitSitemap.mutate();
    else toast({ title: t("admin.blog.toast.cacheNotRefreshed") });
  };

  return (
    <ProposalFrame
      proposal={proposal}
      icon={FileCheck2}
      badge={t("admin.assistant.proposal.publish.badge")}
      title={preview.title}
      done={t("admin.blog.toast.published", { slug: preview.slug })}
      error={error}
      confirm={
        <Button
          type="button"
          size="sm"
          className="h-8"
          disabled={publish.isPending || missing.length > 0}
          onClick={() => void onConfirm()}
        >
          {publish.isPending && (
            <Loader2 aria-hidden className="h-3.5 w-3.5 animate-spin" />
          )}
          {t("admin.assistant.proposal.publish.confirm")}
        </Button>
      }
    >
      <div className="space-y-2 text-xs">
        <ProposalFacts>
          <ProposalFact label={t("admin.blog.columns.status")}>
            <ProposalChange
              from={t("admin.blog.status.draft")}
              to={t("admin.blog.status.published")}
            />
          </ProposalFact>
          <PostAddress postId={target.id} slug={preview.slug} />
        </ProposalFacts>
        {post && !state && <SeoResults post={post} />}
        {missing.length > 0 && !state && (
          <ProposalNotice>
            {t("admin.blog.toast.publishMissing", {
              fields: missing
                .map((field) => t(`admin.blog.missing.${field}`))
                .join(", "),
            })}
          </ProposalNotice>
        )}
        <p className="text-muted-foreground">
          {t("admin.assistant.proposal.publish.effect")}
        </p>
      </div>
    </ProposalFrame>
  );
}

/** Takes a post off the public blog, showing the traffic it would lose. */
export function UnpublishPostCard({
  proposal,
}: {
  proposal: BlogUnpublishProposal;
}) {
  const { t, locale } = useTranslations();
  const { toast } = useToast();
  const { target, preview } = proposal;
  const { error, confirm } = useProposal(proposal);
  const unpublish = useUnpublishBlogPost(target.id, proposal.id);
  const figure = (value: number) => formatFigure(value, "count", locale, t);

  const onConfirm = async () => {
    const { version } = proposal.confirm.body;
    if (!(await confirm(() => unpublish.mutateAsync(version)))) return;
    if (!(await refreshBlog()))
      toast({ title: t("admin.blog.toast.cacheNotRefreshed") });
  };

  return (
    <ProposalFrame
      proposal={proposal}
      icon={FileMinus2}
      badge={t("admin.assistant.proposal.unpublish.badge")}
      title={preview.title}
      done={t("admin.blog.toast.unpublished")}
      error={error}
      confirm={
        <Button
          type="button"
          size="sm"
          variant="destructive"
          className="h-8"
          disabled={unpublish.isPending}
          onClick={() => void onConfirm()}
        >
          {unpublish.isPending && (
            <Loader2 aria-hidden className="h-3.5 w-3.5 animate-spin" />
          )}
          {t("admin.assistant.proposal.unpublish.confirm")}
        </Button>
      }
    >
      <div className="space-y-2 text-xs">
        <ProposalFacts>
          <ProposalFact label={t("admin.blog.columns.status")}>
            <ProposalChange
              from={t("admin.blog.status.published")}
              to={t("admin.blog.status.draft")}
            />
          </ProposalFact>
          <PostAddress postId={target.id} slug={preview.slug} />
          <ProposalFact label={t("admin.blog.columns.views")}>
            {figure(preview.views)}
          </ProposalFact>
          <ProposalFact label={t("admin.assistant.proposal.unpublish.google")}>
            {preview.search_data_through
              ? t("admin.assistant.proposal.unpublish.googleValue", {
                  clicks: figure(preview.clicks),
                  impressions: figure(preview.impressions),
                  days: preview.window_days,
                  date: formatDate(preview.search_data_through, locale),
                })
              : t("admin.assistant.proposal.unpublish.googleNone")}
          </ProposalFact>
        </ProposalFacts>
        <p className="text-muted-foreground">
          {t("admin.blog.actions.unpublishBody")}
        </p>
      </div>
    </ProposalFrame>
  );
}

/** Where the post lives, linked to its editor so it can be read first. */
function PostAddress({ postId, slug }: { postId: string; slug: string }) {
  const { t } = useTranslations();
  const { setOpen } = useAssistantContext();
  return (
    <ProposalFact label={t("admin.assistant.proposal.address")}>
      <span className="[overflow-wrap:anywhere]">/blog/{slug}</span>
      {" · "}
      <Link
        href={`/admin/blog/${postId}`}
        onClick={() => setOpen(false)}
        className="underline underline-offset-2 hover:text-primary"
      >
        {t("admin.assistant.proposal.openEditor")}
      </Link>
    </ProposalFact>
  );
}

/** The editor's SEO checklist for the saved post: the score and what fails. */
function SeoResults({ post }: { post: BlogPostDetail }) {
  const { t } = useTranslations();
  const { checks, passed, total } = seoChecklist(
    checklistInput(draftFromPost(post), post.content),
  );
  const failed = checks.filter((check) => check.state === "fail");
  if (total === 0)
    return (
      <ProposalNotice>
        {t("admin.assistant.proposal.publish.noKeyword")}
      </ProposalNotice>
    );
  return (
    <div className="space-y-1">
      <p>
        {t("admin.blog.checklist.title")}:{" "}
        {t("admin.blog.checklist.summary", { passed, total })}
      </p>
      {failed.length > 0 && (
        <ul className="list-disc space-y-0.5 pl-4 text-amber-700 dark:text-amber-400">
          {failed.map((check) => (
            <li key={check.id}>{t(`admin.blog.checklist.${check.id}.fail`)}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
