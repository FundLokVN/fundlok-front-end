import type { Metadata } from "next";

import SiteFooter from "@/components/site-footer";
import SiteHeader from "@/components/site-header";
import { createServerTranslator } from "@/lib/i18n/server";
import { VIETQR_PATH } from "@/lib/locale-routing";
import {
  localeAlternates,
  OG_IMAGES,
  OG_LOCALE,
  pageLocale,
  type LangParams,
} from "@/lib/seo";
import VietQrGenerator from "./generator";
import { banks } from "./vietqr";

export const dynamicParams = false;

const quickBanks = banks.slice(0, 7);

export async function generateMetadata({
  params,
}: {
  params: LangParams;
}): Promise<Metadata> {
  const locale = await pageLocale(params);
  const t = createServerTranslator(locale);
  const title = t("vietqrPage.seoTitle");
  const description = t("vietqrPage.description");
  const alternates = localeAlternates(VIETQR_PATH, locale);
  return {
    title,
    description,
    alternates,
    openGraph: {
      title,
      description,
      url: alternates.canonical,
      type: "website",
      siteName: "FundLok",
      locale: OG_LOCALE[locale],
      images: OG_IMAGES[locale],
    },
    twitter: { card: "summary_large_image", title, description },
    robots: { index: true, follow: true },
  };
}

export default async function VietQrPage({ params }: { params: LangParams }) {
  const locale = await pageLocale(params);
  const t = createServerTranslator(locale);

  return (
    <div className="flex min-h-[100dvh] flex-col bg-background text-foreground">
      <SiteHeader />
      <div className="mx-auto w-full max-w-6xl flex-1 px-5 py-10 sm:px-6 sm:py-14">
        <header className="mb-7 max-w-3xl sm:mb-9">
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
            {t("vietqrPage.title")}
          </h1>
          <p className="mt-3 text-base leading-relaxed text-muted-foreground">
            {t("vietqrPage.description")}
          </p>
        </header>
        <nav
          aria-label={t("vietqrPage.guide.banks")}
          className="mb-4 flex flex-wrap items-center gap-2"
        >
          <p className="mr-1 text-sm font-medium">
            {t("vietqrPage.guide.banks")}
          </p>
          {quickBanks.map(({ bin, name }) => (
            <a
              key={bin}
              id={`bank=${bin}`}
              href={`#bank=${bin}`}
              className="scroll-mt-24 rounded-full border bg-card px-3 py-1.5 text-sm font-medium hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
            >
              {name}
            </a>
          ))}
        </nav>
        <VietQrGenerator />
        <div className="mt-10 grid gap-8 md:grid-cols-[minmax(0,1fr)_minmax(0,0.85fr)]">
          <section className="space-y-4" aria-labelledby="vietqr-how">
            <h2 id="vietqr-how" className="text-xl font-semibold">
              {t("vietqrPage.guide.howTitle")}
            </h2>
            <ol className="list-decimal space-y-3 pl-5 text-sm leading-relaxed text-muted-foreground marker:font-semibold marker:text-foreground">
              <li>{t("vietqrPage.guide.bankStep")}</li>
              <li>{t("vietqrPage.guide.paymentStep")}</li>
              <li>{t("vietqrPage.guide.downloadStep")}</li>
            </ol>
          </section>
          <section className="space-y-4" aria-labelledby="vietqr-uses">
            <h2 id="vietqr-uses" className="text-xl font-semibold">
              {t("vietqrPage.guide.usesTitle")}
            </h2>
            <div className="space-y-2">
              <h3 className="text-sm font-semibold">
                {t("vietqrPage.guide.printTitle")}
              </h3>
              <p className="text-sm leading-relaxed text-muted-foreground">
                {t("vietqrPage.guide.printBody")}
              </p>
            </div>
            <div className="space-y-2">
              <h3 className="text-sm font-semibold">
                {t("vietqrPage.guide.shareTitle")}
              </h3>
              <p className="text-sm leading-relaxed text-muted-foreground">
                {t("vietqrPage.guide.shareBody")}
              </p>
            </div>
          </section>
        </div>
      </div>
      <SiteFooter locale={locale} />
    </div>
  );
}
