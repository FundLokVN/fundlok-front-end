import type { Metadata } from "next";
import AdminBdClient from "./client";
import { getServerTranslations } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getServerTranslations();
  return {
    title: t("admin.bd.title"),
  };
}

export default function AdminBdPage() {
  return <AdminBdClient />;
}
