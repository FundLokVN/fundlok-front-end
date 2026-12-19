import type { Metadata } from "next";
import { getServerTranslations } from "@/lib/i18n/server";
import { ReferralLinkClient } from "./referral-link-client";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getServerTranslations();
  return {
    title: t("seo.referralLinkTitle"),
    description: t("seo.referralLinkDescription"),
    // A personal link: nothing here for a search engine.
    robots: { index: false, follow: false },
  };
}

// A referral link, /r/{code} (attribution.md §4). Public: proxy.ts passes any
// path it does not handle, so signed-out visitors reach it.
export default async function ReferralLinkPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  return <ReferralLinkClient code={decodeURIComponent(code)} />;
}
