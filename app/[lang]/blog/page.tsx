import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { ArrowUpRight, BookOpenText } from "lucide-react";
import { isBlogMediaUrl } from "@/lib/blog/links";
import s from "./blog.module.css";

import SiteFooter from "@/components/site-footer";
import SiteHeader from "@/components/site-header";
import { createServerTranslator } from "@/lib/i18n/server";
import { localizedPath } from "@/lib/locale-routing";
import { OG_IMAGES, OG_LOCALE, pageLocale, type LangParams } from "@/lib/seo";
import { listPublishedPosts, readAtBuildOrDefer } from "@/lib/server/blog-api";
import { BlogCover } from "./_components/BlogCover";
import { PostMeta } from "./_components/PostMeta";

/**
 * /blog (rewritten here as /vi/blog) and /en/blog: every published post,
 * newest first. The page around the posts follows the URL's language; the
 * posts are the Vietnamese ones (one title, one summary) until they get
 * English fields, so /en/blog names /blog as its canonical and is not in the
 * sitemap.
 *
 * Built once and regenerated in the background at most hourly; the admin
 * editor expires it at once on every publish (BLOG_CACHE_TAG). Reads no
 * cookies or headers, like every page under app/[lang]/.
 */

// BLOG_REVALIDATE_SECONDS; Next needs the literal here.
export const revalidate = 3600;

// /fr/blog, /anything/blog: not a language.
export const dynamicParams = false;

export async function generateMetadata({
  params,
}: {
  params: LangParams;
}): Promise<Metadata> {
  const lang = await pageLocale(params);
  const t = createServerTranslator(lang);
  const title = t("blog.metaTitle");
  const description = t("blog.metaDescription");
  return {
    title,
    description,
    // The posts are the same at both URLs, so both name /blog as canonical
    // and neither carries hreflang alternates.
    alternates: { canonical: "/blog" },
    openGraph: {
      title,
      description,
      url: localizedPath("/blog", lang),
      siteName: "FundLok",
      type: "website",
      locale: OG_LOCALE[lang],
      images: OG_IMAGES[lang],
    },
    twitter: { card: "summary_large_image", title, description },
    robots: { index: true, follow: true },
  };
}

export default async function BlogIndexPage({
  params,
}: {
  params: LangParams;
}) {
  const lang = await pageLocale(params);
  const t = createServerTranslator(lang);
  const posts = await readAtBuildOrDefer(listPublishedPosts);

  return (
    // Opaque and full height like every marketing page: the page-fade
    // transition (app/[lang]/template.tsx) fades this in over the old page,
    // which shows through anything transparent until the fade ends.
    <div className="relative flex min-h-[100dvh] w-full flex-col overflow-x-clip bg-background text-foreground">
      <SiteHeader />
      <div className={s.page}>
        <header>
          <h1>{t("blog.heading")}</h1>
          <p>{t("blog.subtitle")}</p>
        </header>
        {posts.length === 0 ? (
          <p className={s.empty}>{t("blog.empty")}</p>
        ) : (
          posts.map((post, index) => {
            const lead = index === 0;
            return (
              <article className={lead ? s.lead : s.entry} key={post.slug}>
                {isBlogMediaUrl(post.cover_image_url) ? (
                  <BlogCover
                    src={post.cover_image_url}
                    alt={post.cover_alt}
                    sizes={
                      lead
                        ? "(min-width: 900px) 540px, 90vw"
                        : "(min-width: 700px) 270px, 90vw"
                    }
                    preload={lead}
                    className={s.cover}
                  />
                ) : lead ? (
                  <Image
                    alt=""
                    src="/images/rate-storefront.svg"
                    width={580}
                    height={312}
                    unoptimized
                    loading="eager"
                    className={s.scene}
                  />
                ) : (
                  <div className={s.art} aria-hidden>
                    <BookOpenText size={60} />
                  </div>
                )}
                <div className={s.copy}>
                  {lead && <p className={s.label}>{t("blog.latest")}</p>}
                  <PostMeta post={post} t={t} locale={lang} />
                  <h2 lang="vi">
                    <Link href={localizedPath(`/blog/${post.slug}`, lang)}>
                      {post.title}
                    </Link>
                  </h2>
                  {post.excerpt && (
                    <p lang="vi" className={s.excerpt}>
                      {post.excerpt}
                    </p>
                  )}
                  <span className={s.read} aria-hidden>
                    {t("blog.readMore")}
                    <ArrowUpRight size={17} />
                  </span>
                </div>
              </article>
            );
          })
        )}
      </div>
      <SiteFooter locale={lang} />
    </div>
  );
}
