import type { Metadata } from "next";
import { Suspense } from "react";
import { getServerTranslations } from "@/lib/i18n/server";
import { AdminPageLoader } from "../_components/AdminPageLoader";
import AdminReferralsClient from "./client";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getServerTranslations();
  return { title: t("admin.sidebar.referrals") };
}

// The client reads `?tab=` and `?user=` with useSearchParams, which needs a
// Suspense boundary in the App Router.
export default function AdminReferralsPage() {
  return (
    <Suspense fallback={<AdminPageLoader />}>
      <AdminReferralsClient />
    </Suspense>
  );
}
