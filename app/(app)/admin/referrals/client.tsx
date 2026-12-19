"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useRequireAuth } from "@/hooks/use-authentication";
import { useTranslations } from "@/lib/i18n";
import { isAdminRole } from "@/services/authentication.service";
import { AdminPageLoader } from "../_components/AdminPageLoader";
import { AttributionTab } from "./_components/AttributionTab";
import { ReportsTab } from "./_components/ReportsTab";
import { SettingsTab } from "./_components/SettingsTab";
import { StaffTab } from "./_components/StaffTab";
import { StatementsTab } from "./_components/StatementsTab";

type Tab = "statements" | "attribution" | "staff" | "settings" | "reports";
const TABS: readonly Tab[] = [
  "statements",
  "attribution",
  "staff",
  "settings",
  "reports",
];

/**
 * /admin/referrals (docs/specs/referrals/screens.md, admin half).
 *
 * Every admin can read: statements, a customer's referral look-up with its
 * full change history, the settings, rate versions and the guardrail report.
 * Each read is audited on the backend. Every change (approve, carry, record a
 * payout, the staff register, settings, a new rate version, the payroll
 * export) is SYSTEM_ADMIN only, so those controls show for SYSTEM_ADMIN only.
 *
 * Support corrections are switched off on the backend (CORRECTION_DISABLED)
 * until their rules are signed off, so the look-up is read-only for now.
 */
export default function AdminReferralsClient() {
  const { user, isLoading } = useRequireAuth();
  const router = useRouter();
  const { t } = useTranslations();
  const params = useSearchParams();
  const wanted = params.get("tab") as Tab | null;
  const [tab, setTab] = useState<Tab>(
    wanted && TABS.includes(wanted) ? wanted : "statements",
  );
  const linkedUser = params.get("user");

  useEffect(() => {
    if (!isLoading && user && !isAdminRole(user.role)) {
      router.replace("/dashboard");
    }
  }, [isLoading, user, router]);

  if (isLoading || !user || !isAdminRole(user.role)) {
    return <AdminPageLoader />;
  }
  const canEdit = user.role === "SYSTEM_ADMIN";

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          {t("admin.referrals.title")}
        </h1>
        <p className="max-w-3xl text-sm text-muted-foreground">
          {t("admin.referrals.subtitle")}
        </p>
      </div>

      <Tabs
        value={tab}
        onValueChange={(value) => setTab(value as Tab)}
        className="gap-4"
      >
        <TabsList className="h-auto max-w-full flex-wrap justify-start">
          <TabsTrigger value="statements">
            {t("admin.referrals.tabs.statements")}
          </TabsTrigger>
          <TabsTrigger value="attribution">
            {t("admin.referrals.tabs.attribution")}
          </TabsTrigger>
          {canEdit && (
            <TabsTrigger value="staff">
              {t("admin.referrals.tabs.staff")}
            </TabsTrigger>
          )}
          <TabsTrigger value="settings">
            {t("admin.referrals.tabs.settings")}
          </TabsTrigger>
          <TabsTrigger value="reports">
            {t("admin.referrals.tabs.reports")}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="statements">
          <StatementsTab canEdit={canEdit} />
        </TabsContent>
        <TabsContent value="attribution">
          <AttributionTab initialUserId={linkedUser} />
        </TabsContent>
        {canEdit && (
          <TabsContent value="staff">
            <StaffTab />
          </TabsContent>
        )}
        <TabsContent value="settings">
          <SettingsTab canEdit={canEdit} />
        </TabsContent>
        <TabsContent value="reports">
          <ReportsTab canEdit={canEdit} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
