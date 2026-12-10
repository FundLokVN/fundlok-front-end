import type { Metadata } from "next";
import AdminLokBotChatsClient from "./client";
import { getServerTranslations } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getServerTranslations();
  return {
    title: t("admin.sidebar.lokBotChats"),
  };
}

export default function AdminLokBotChatsPage() {
  return <AdminLokBotChatsClient />;
}
