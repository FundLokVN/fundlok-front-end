import type { Metadata } from "next";

import {
  localeAlternates,
  OG_IMAGES,
  OG_LOCALE,
  pageLocale,
  seoStringsFor,
  type LangParams,
} from "@/lib/seo";
import ContactClient from "./contact-client";
import SiteFooter from "@/components/site-footer";
import { SITE_URL } from "@/lib/site";

// /fr/..., /anything/...: not a language, so a 404 rather than a third build.
// Set per page, not on app/[lang]/layout.tsx: Next applies the strictest value
// of every segment to the whole route, which would also 404 the blog's posts,
// whose slugs are only known at request time.
export const dynamicParams = false;

export async function generateMetadata({
  params,
}: {
  params: LangParams;
}): Promise<Metadata> {
  const { locale, seo } = seoStringsFor(await pageLocale(params));
  const title = seo.contactTitle;
  const description = seo.contactDescription;

  return {
    // absolute: contactTitle already carries the brand; the root template
    // would otherwise append a second "| FundLok".
    title: { absolute: title },
    description,
    keywords: [
      "FundLok contact",
      "FundLok support",
      "FundLok partnerships",
      "SME financing contact",
      "private credit platform",
      "contact FundLok",
      "funding inquiries",
      "business financing support",
    ],
    alternates: localeAlternates("/contact", locale),
    openGraph: {
      title,
      description,
      url: localeAlternates("/contact", locale).canonical,
      siteName: "FundLok",
      type: "website",
      locale: OG_LOCALE[locale],
      images: OG_IMAGES[locale],
    },
    twitter: { card: "summary_large_image", title, description },
    robots: { index: true, follow: true },
  };
}

const contactJsonLd = {
  "@context": "https://schema.org",
  "@type": "ContactPage",
  name: "Contact FundLok",
  description:
    "Reach out to FundLok for partnerships, support, and general inquiries.",
  url: `${SITE_URL}/contact`,
  mainEntity: {
    "@type": "Organization",
    name: "FundLok",
    email: "support@fundlok.com",
    url: SITE_URL,
  },
};

export default async function ContactPage({ params }: { params: LangParams }) {
  const locale = await pageLocale(params);
  return (
    <>
      <script type="application/ld+json" id="contact-jsonld">
        {JSON.stringify(contactJsonLd)}
      </script>
      <ContactClient footer={<SiteFooter locale={locale} />} />
    </>
  );
}
