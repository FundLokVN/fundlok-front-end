import type { Metadata } from "next";
import { AdminSidebar } from "./_components/AdminSidebar";
import { AdminHeader } from "./_components/AdminHeader";
import { AssistantProvider } from "./_components/assistant/AssistantContext";
import { getServerTranslations } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getServerTranslations();
  return {
    // A plain string here would stop the root "%s | FundLok" template from
    // reaching the pages below, so re-declare it for this section.
    title: { default: t("seo.adminTitle"), template: "%s | FundLok" },
    description: t("seo.adminDescription"),
  };
}

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { t } = await getServerTranslations();
  return (
    <AssistantProvider>
      <div className="relative flex h-dvh overflow-hidden">
        <a
          href="#admin-content"
          className="sr-only focus:not-sr-only focus:absolute focus:top-3 focus:left-3 focus:z-50 focus:rounded-md focus:bg-background focus:px-3 focus:py-2 focus:text-sm focus:font-medium"
        >
          {t("admin.sidebar.skipToContent")}
        </a>
        {/* Persistent Admin Sidebar (desktop) */}
        <AdminSidebar />

        {/* Main Content Area */}
        <div className="relative min-w-0 flex-1 overflow-y-auto overscroll-y-contain bg-background">
          {/* Top bar: mobile navigation drawer + language and theme switchers */}
          <AdminHeader />

          <div className="py-5 sm:py-6">
            <div
              id="admin-content"
              tabIndex={-1}
              className="mx-auto max-w-7xl scroll-mt-20 px-4 outline-none sm:px-6 md:px-8"
            >
              {children}
            </div>
          </div>
        </div>
      </div>
    </AssistantProvider>
  );
}
