import type { Metadata } from "next";
import { Suspense } from "react";
import AdminUsersClient from "./client";
import { AdminPageLoader } from "../_components/AdminPageLoader";
import { getServerTranslations } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getServerTranslations();
  return {
    title: t("admin.sidebar.users"),
  };
}

// The client reads its filters with useSearchParams, which needs a Suspense
// boundary in the App Router.
export default function AdminUsersPage() {
  return (
    <Suspense fallback={<AdminPageLoader />}>
      <AdminUsersClient />
    </Suspense>
  );
}
