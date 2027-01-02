import type { Metadata } from "next";

import en from "@/lib/i18n/en.json";
import vi from "@/lib/i18n/vi.json";
import {
  localeAlternates,
  OG_IMAGES,
  OG_LOCALE,
  pageLocale,
  seoStringsFor,
  type LangParams,
} from "@/lib/seo";
import { SITE_URL } from "@/lib/site";
import { UsefulArticles } from "../blog/_components/UsefulArticles";
import { RateDetails } from "./_components/RateDetails";
import RateClient from "./rate-client";
import { RATE_FAQ_NUMBERS } from "./rate-faq";
import SiteFooter from "@/components/site-footer";

// /fr/..., /anything/...: not a language, so a 404 rather than a third build.
// Set per page, not on app/[lang]/layout.tsx: Next applies the strictest value
// of every segment to the whole route, which would also 404 the blog's posts,
// whose slugs are only known at request time.
export const dynamicParams = false;

// For the article block. BLOG_REVALIDATE_SECONDS; Next needs the literal here.
export const revalidate = 3600;

// The posts that help someone weighing up a loan; the newest fill any gap.
const BORROWER_ARTICLES = [
  "vay-von-tra-gop-hang-ngay-cach-hoat-dong-va-chi-phi-thuc-te",
  "vay-von-cho-doanh-nghiep-nhap-hang",
  "ban-duoc-300-trieu-dong-vi-sao-doanh-nghiep-van-thieu-30-trieu-khi-den-han",
];

export async function generateMetadata({
  params,
}: {
  params: LangParams;
}): Promise<Metadata> {
  const { locale, seo } = seoStringsFor(await pageLocale(params));
  const title = seo.rateTitle;
  const description = seo.rateDescription;

  return {
    // absolute: rateTitle already carries the brand suffix; the root template
    // would otherwise append a second "| FundLok".
    title: { absolute: title },
    description,
    keywords: [
      "SME financing rate",
      "indicative rate",
      "business loan rate Vietnam",
      "revenue based financing",
      "working capital rate",
      "FundLok rate",
    ],
    alternates: localeAlternates("/rate", locale),
    openGraph: {
      title,
      description,
      url: localeAlternates("/rate", locale).canonical,
      siteName: "FundLok",
      type: "website",
      locale: OG_LOCALE[locale],
      images: OG_IMAGES[locale],
    },
    twitter: { card: "summary_large_image", title, description },
    robots: { index: true, follow: true },
  };
}

export default async function RatePage({ params }: { params: LangParams }) {
  // Same strings the FAQ section at the bottom of the page renders, so the
  // rich-result data can never describe Q&As in a language the page does not
  // show (see the note on app/[lang]/faq/page.tsx).
  const locale = await pageLocale(params);
  const seo = (locale === "en" ? en : vi).seo;
  const rateFaqSchema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    url: `${SITE_URL}/rate`,
    mainEntity: RATE_FAQ_NUMBERS.map((n) => ({
      "@type": "Question",
      name: seo[`rateFaqQ${n}`],
      acceptedAnswer: { "@type": "Answer", text: seo[`rateFaqA${n}`] },
    })),
  };
  return (
    <>
      <script type="application/ld+json" id="rate-faq-jsonld">
        {JSON.stringify(rateFaqSchema)}
      </script>
      <RateClient
        details={<RateDetails locale={locale} />}
        articles={
          <UsefulArticles
            locale={locale}
            first={BORROWER_ARTICLES}
            className="mx-auto w-[min(89%,72rem)] border-t py-10 lg:py-16"
          />
        }
        footer={<SiteFooter locale={locale} />}
      />
    </>
  );
}
