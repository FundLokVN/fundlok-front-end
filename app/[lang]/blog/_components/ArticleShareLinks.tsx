import {
  FacebookIcon,
  LinkedInIcon,
  TelegramIcon,
  XIcon,
} from "@/components/social-icons";
import { createServerTranslator } from "@/lib/i18n/server";
import { localizedPath } from "@/lib/locale-routing";
import type { SeoLocale } from "@/lib/seo";
import { SITE_URL } from "@/lib/site";
import s from "./article.module.css";

const platforms = [
  {
    name: "Facebook",
    Icon: FacebookIcon,
    endpoint: "https://www.facebook.com/sharer/sharer.php?u=",
  },
  {
    name: "LinkedIn",
    Icon: LinkedInIcon,
    endpoint: "https://www.linkedin.com/sharing/share-offsite/?url=",
  },
  { name: "X", Icon: XIcon, endpoint: "https://twitter.com/intent/tweet?url=" },
  {
    name: "Telegram",
    Icon: TelegramIcon,
    endpoint: "https://t.me/share/url?url=",
  },
];

export function ArticleShareLinks({
  slug,
  locale,
}: {
  slug: string;
  locale: SeoLocale;
}) {
  const t = createServerTranslator(locale);
  const url = new URL(localizedPath(`/blog/${slug}`, locale), SITE_URL);
  const encoded = encodeURIComponent(url.href);

  return (
    <div className={s.socials}>
      {platforms.map(({ name, Icon, endpoint }) => {
        const label = t("blog.article.shareOn", { platform: name });
        return (
          <a
            key={name}
            href={endpoint + encoded}
            target="_blank"
            rel="noopener noreferrer"
            title={label}
            aria-label={label}
          >
            <Icon width={20} height={20} />
          </a>
        );
      })}
    </div>
  );
}
