import Link from "next/link";

import type { PublicBlogPostSummary } from "@/lib/blog/types";
import { createServerTranslator } from "@/lib/i18n/server";
import { localizedPath } from "@/lib/locale-routing";
import type { SeoLocale } from "@/lib/seo";
import { listPublishedPosts } from "@/lib/server/blog-api";
import { cn } from "@/lib/utils";
import { BlogCover } from "./BlogCover";

const COUNT = 3;

/** The `first` slugs that are published, then the newest posts, up to three. */
export function pickArticles(
  posts: PublicBlogPostSummary[],
  first: readonly string[],
): PublicBlogPostSummary[] {
  const chosen = first.flatMap(
    (slug) => posts.find((post) => post.slug === slug) ?? [],
  );
  return [...chosen, ...posts.filter((post) => !chosen.includes(post))].slice(
    0,
    COUNT,
  );
}

/**
 * "Bài viết hữu ích": three blog posts on a marketing page. Shows nothing when
 * the blog API cannot be read: the home page and /rate must build and render
 * without it. The page's own `revalidate` brings the block back.
 */
export async function UsefulArticles({
  locale,
  first = [],
  className,
}: {
  locale: SeoLocale;
  first?: readonly string[];
  className?: string;
}) {
  const posts = pickArticles(
    await listPublishedPosts().catch((error: unknown) => {
      console.warn("[blog] Useful articles hidden:", error);
      return [];
    }),
    first,
  );
  if (posts.length === 0) return null;
  const t = createServerTranslator(locale);

  return (
    <section aria-labelledby="useful-articles" className={className}>
      <div className="mb-8 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
        <h2
          id="useful-articles"
          className="text-3xl font-semibold tracking-tight text-foreground"
        >
          {t("blog.usefulArticles")}
        </h2>
        <Link
          href={localizedPath("/blog", locale)}
          className="text-sm font-semibold text-emerald-700 underline underline-offset-4 dark:text-emerald-300"
        >
          {t("blog.allArticles")}
        </Link>
      </div>
      <ul className="grid gap-8 md:grid-cols-3">
        {posts.map((post) => (
          <li key={post.slug} lang="vi" className="min-w-0">
            <Link
              href={localizedPath(`/blog/${post.slug}`, locale)}
              className={cn(
                "group block",
                !post.cover_image_url && "border-t pt-5",
              )}
            >
              <BlogCover
                src={post.cover_image_url}
                alt=""
                sizes="(min-width: 768px) 360px, 90vw"
                className="mb-4 rounded-xl"
              />
              <h3 className="font-semibold leading-snug text-foreground group-hover:underline">
                {post.title}
              </h3>
              <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-muted-foreground">
                {post.excerpt}
              </p>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
