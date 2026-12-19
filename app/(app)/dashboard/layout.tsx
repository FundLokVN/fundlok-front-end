import type { Metadata } from "next";
import { Sidebar } from "@/components/sidebar";
import { DashboardHeader } from "./_components/DashboardHeader";
import { ClientAssistant } from "@/components/client-assistant";
import { getServerTranslations } from "@/lib/i18n/server";
import { ProductTour, ProductTourProvider } from "@/components/product-tour";
import { NewNotificationsAlert } from "@/components/new-notifications-alert";
import { ReferralCaptureHandler } from "@/components/referral-capture-handler";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getServerTranslations();
  return {
    // A plain string here would stop the root "%s | FundLok" template from
    // reaching the pages below, so re-declare it for this section.
    title: { default: t("seo.dashboardTitle"), template: "%s | FundLok" },
    description: t("seo.dashboardDescription"),
  };
}

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    // The provider wraps the sidebar AND the page, because the walkthrough is
    // driven from two places: it opens itself on a first visit, and the help
    // button in each page's header replays it.
    <ProductTourProvider>
      <div className="flex h-screen overflow-hidden">
        {/* Persistent Sidebar */}
        <Sidebar />

        {/* Main Content Area */}
        <div className="flex-1 relative overflow-y-auto bg-background focus:outline-none">
          <DashboardHeader />
          <div className="py-6">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 md:px-8">
              {children}
            </div>
          </div>
        </div>

        {/* First-run walkthrough. Renders nothing once dismissed, and nothing at
          all on a viewport where the sidebar is hidden. */}
        <ProductTour />

        <NewNotificationsAlert />
        <ClientAssistant />
        {/* Sends a referral code kept from a link or sign-up, once. */}
        <ReferralCaptureHandler />
      </div>
    </ProductTourProvider>
  );
}
