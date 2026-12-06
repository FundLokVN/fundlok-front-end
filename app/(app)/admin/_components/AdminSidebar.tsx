"use client";

import Link from "next/link";
import { Loader2, LogOut, ShieldCheck } from "lucide-react";
import { cn } from "@/lib/utils";
import { useLogout } from "@/hooks/use-authentication";
import { useTranslations } from "@/lib/i18n";
import Logo from "@/components/logo";
import { CONTROL_ICON_IDLE, CONTROL_IDLE } from "@/lib/ui-tokens";
import { AdminNavigation } from "./AdminNavigation";

export function AdminSidebar() {
  const { mutate: logout, isPending: isLoggingOut } = useLogout();
  const { t } = useTranslations();

  return (
    <aside className="hidden h-full shrink-0 flex-col border-r bg-card lg:flex lg:w-56 xl:w-64">
      <div className="flex flex-col flex-1 min-h-0">
        {/* Brand */}
        <div className="flex h-16 shrink-0 items-center justify-between gap-2 px-4 border-b">
          <Link
            href="/admin"
            className="flex min-w-0 items-center font-bold tracking-tight text-primary"
          >
            <Logo
              alt="FundLok"
              containerClassName="relative w-28 h-8 overflow-hidden shrink-0"
            />
          </Link>
          <span className="inline-flex shrink-0 items-center gap-1 rounded-md bg-primary/10 px-2 py-0.5 text-xs font-semibold text-primary">
            <ShieldCheck className="h-3.5 w-3.5" />
            {t("admin.sidebar.badge")}
          </span>
        </div>

        <AdminNavigation />

        {/* Logout */}
        <div className="shrink-0 border-t p-3">
          <button
            type="button"
            onClick={() => logout()}
            disabled={isLoggingOut}
            className={cn(
              "group flex w-full items-center px-3 py-2 text-sm font-medium rounded-md transition duration-200 disabled:opacity-60 disabled:pointer-events-none",
              CONTROL_IDLE,
            )}
          >
            {isLoggingOut ? (
              <Loader2 className="mr-3 h-5 w-5 shrink-0 animate-spin" />
            ) : (
              <LogOut
                className={cn("mr-3 h-5 w-5 shrink-0", CONTROL_ICON_IDLE)}
              />
            )}
            {t("admin.sidebar.logout")}
          </button>
        </div>
      </div>
    </aside>
  );
}
