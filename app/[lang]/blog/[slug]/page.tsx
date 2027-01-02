import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Image from "next/image";
import { isBlogMediaUrl } from "@/lib/blog/links";
import { ArticleShareLinks } from "../_components/ArticleShareLinks";
import { CopyArticleLink } from "../_components/CopyArticleLink";
import s from "../_components/article.module.css";
import { ArrowLeft, ArrowUp, ChevronRight } from "lucide-react";

import SiteFooter from "@/components/site-footer";
import SiteHeader from "@/components/site-header";
import {
  BLOG_URL,
  blogPostUrl,
  blogPostingJsonLd,
  breadcrumbJsonLd,
  serializeJsonLd,
} from "@/lib/blog/json-ld";
import { articleNextStep } from "@/lib/blog/next-step";
import { extractToc, renderBlogContent } from "@/lib/blog/render";
import type { PublicBlogPost } from "@/lib/blog/types";
import { createServerTranslator } from "@/lib/i18n/server";
import { localizedPath } from "@/lib/locale-routing";
import { OG_IMAGES, OG_LOCALE, type SeoLocale } from "@/lib/seo";
import { getPublishedPost } from "@/lib/server/blog-api";
import { SITE_URL } from "@/lib/site";
import { BlogCover } from "../_components/BlogCover";
import { BlogView } from "../_components/BlogView";
import { PostMeta } from "../_components/PostMeta";
import { TableOfContents } from "../_components/TableOfContents";

/**
 * /blog/<slug> and /en/blog/<slug>: one published post, rendered on the server
 * from its TipTap JSON (lib/blog/render.tsx; never raw HTML). The page around
 * the post follows the URL's language; the post itself is the Vietnamese one
 * until posts get English fields, so the English URL names the Vietnamese one
 * as canonical and is not in the sitemap.
 *
 * No post is built ahead of time: generateStaticParams returns [] so each
 * slug renders on its first visit and is then cached like a static page,
 * regenerated at most hourly and expired at once by the admin editor. That is
 * also why app/[lang]/layout.tsx no longer sets `dynamicParams = false`.
 */

type PostParams = Promise<{ lang: string; slug: string }>;

// BLOG_REVALIDATE_SECONDS; Next needs the literal here.
export const revalidate = 3600;

export function generateStaticParams(): { slug: string }[] {
  return [];
}

async function loadPost(
  params: PostParams,
): Promise<{ lang: SeoLocale; post: PublicBlogPost | null }> {
  const { lang, slug } = await params;
  if (lang !== "vi" && lang !== "en") return { lang: "vi", post: null };
  return { lang, post: await getPublishedPost(slug) };
}

export async function generateMetadata({
  params,
}: {
  params: PostParams;
}): Promise<Metadata> {
  const { lang, post } = await loadPost(params);
  if (!post) return {};
  const title = post.seo_title || post.title;
  const description = post.excerpt;
  const url = `/blog/${post.slug}`;
  const images = post.cover_image_url
    ? [{ url: post.cover_image_url, alt: post.cover_alt ?? post.title }]
    : OG_IMAGES[lang];

  return {
    // The root template appends "| FundLok". An SEO title an admin already
    // branded ("… | FundLok") would otherwise carry the brand twice.
    title: /fundlok/i.test(title) ? { absolute: title } : title,
    description,
    // Same post at both URLs: the Vietnamese one is canonical, no hreflang.
    alternates: { canonical: url },
    openGraph: {
      type: "article",
      title,
      description,
      url: localizedPath(url, lang),
      siteName: "FundLok",
      locale: OG_LOCALE[lang],
      publishedTime: post.published_at,
      modifiedTime: post.updated_at,
      authors: [SITE_URL],
      images,
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: images.map((image) => image.url),
    },
    robots: { index: true, follow: true },
  };
}

export default async function BlogPostPage({ params }: { params: PostParams }) {
  const { lang, post } = await loadPost(params);
  if (!post) notFound();

  const t = createServerTranslator(lang);
  const toc = extractToc(post.content);
  const next = articleNextStep(post.slug);
  const crumbs = [
    { name: t("blog.breadcrumbHome"), url: SITE_URL },
    { name: t("blog.breadcrumbBlog"), url: BLOG_URL },
    { name: post.title, url: blogPostUrl(post.slug) },
  ];

  return (
    <>
      <BlogView slug={post.slug} locale={post.locale} />
      <script
        type="application/ld+json"
        id="blog-posting-jsonld"
        dangerouslySetInnerHTML={{
          __html: serializeJsonLd(blogPostingJsonLd(post)),
        }}
      />
      <script
        type="application/ld+json"
        id="blog-breadcrumb-jsonld"
        dangerouslySetInnerHTML={{
          __html: serializeJsonLd(breadcrumbJsonLd(crumbs)),
        }}
      />
      {/* Opaque and full height, like /blog: see the note there. */}
      <div className="relative flex min-h-[100dvh] w-full flex-col overflow-x-clip bg-background text-foreground">
        <SiteHeader />
        <article className={s.article} id="blog:top">
          <header className={s.hero}>
            <div className={s.wrap}>
              <nav aria-label={t("blog.breadcrumbLabel")}>
                <ol className={s.crumbs}>
                  <li>
                    <Link href={localizedPath("/", lang)}>
                      {t("blog.breadcrumbHome")}
                    </Link>
                    <ChevronRight size={14} aria-hidden />
                  </li>
                  <li>
                    <Link href={localizedPath("/blog", lang)}>
                      {t("blog.breadcrumbBlog")}
                    </Link>
                    <ChevronRight size={14} aria-hidden />
                  </li>
                  <li aria-current="page" lang={post.locale}>
                    {post.title}
                  </li>
                </ol>
              </nav>
              <div className={s.intro}>
                <div>
                  {lang !== post.locale && post.locale === "vi" && (
                    <p className={s.language}>
                      {t("blog.article.inVietnamese")}
                    </p>
                  )}
                  <h1 lang={post.locale}>{post.title}</h1>
                  {post.excerpt && (
                    <p lang={post.locale} className={s.excerpt}>
                      {post.excerpt}
                    </p>
                  )}
                  <PostMeta post={post} t={t} locale={lang} showUpdated />
                </div>
                {isBlogMediaUrl(post.cover_image_url) ? (
                  <div lang={post.locale}>
                    <BlogCover
                      src={post.cover_image_url}
                      alt={post.cover_alt}
                      sizes="(min-width: 940px) 440px, 92vw"
                      preload
                      className={s.cover}
                    />
                  </div>
                ) : (
                  <Image
                    className={s.illustration}
                    width={460}
                    height={290}
                    alt=""
                    src="/images/article-notebook.svg"
                    unoptimized
                    loading="eager"
                  />
                )}
              </div>
            </div>
          </header>
          <div className={s.reading}>
            <aside className={s.rail}>
              {toc.length >= 2 && (
                <TableOfContents
                  entries={toc}
                  language={post.locale}
                  title={t("blog.toc")}
                />
              )}
              <CopyArticleLink key={post.slug} />
              <ArticleShareLinks slug={post.slug} locale={lang} />
            </aside>
            <div className={s.column}>
              <div
                lang={post.locale}
                className={s.body}
                data-testid="blog-post-body"
              >
                {renderBlogContent(post.content)}
              </div>
              <aside className="mt-10 rounded-xl border bg-card p-5 sm:p-6">
                <p className="text-sm text-muted-foreground">
                  {t(`blog.nextStep.${next.key}.body`)}
                </p>
                <Link
                  href={localizedPath(next.path, lang)}
                  className="mt-2 inline-block font-semibold text-emerald-700 underline underline-offset-4 dark:text-emerald-300"
                >
                  {t(`blog.nextStep.${next.key}.link`)}
                </Link>
              </aside>
              <footer className={s.end}>
                <Link href={localizedPath("/blog", lang)}>
                  <ArrowLeft size={17} aria-hidden />
                  {t("blog.allArticles")}
                </Link>
                <a href="#blog:top">
                  {t("blog.article.backToTop")}
                  <ArrowUp size={17} aria-hidden />
                </a>
              </footer>
            </div>
          </div>
        </article>
        <SiteFooter locale={lang} />
      </div>
    </>
  );
}
