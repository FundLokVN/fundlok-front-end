import type { Metadata } from "next";
import { getServerTranslations } from "@/lib/i18n/server";
import { ReferralsClient } from "./client";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getServerTranslations();
  return {
    title: t("seo.referralsTitle"),
    description: t("seo.referralsDescription"),
  };
}

export default function ReferralsPage() {
  return <ReferralsClient />;
}
