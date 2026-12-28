"use client";

import Link from "next/link";
import { Suspense } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import {
  LayoutDashboard,
  PhoneCall,
  ContactRound,
  Users,
  Briefcase,
  Calculator,
  ScrollText,
  ServerCog,
  ScanFace,
  Mail,
  KeyRound,
  MessagesSquare,
  Newspaper,
  type LucideIcon,
  Landmark,
  ArrowLeftRight,
  Gift,
} from "lucide-react";
import { useCurrentUser } from "@/hooks/use-authentication";
import { useTranslations } from "@/lib/i18n";
import { CONTROL_ICON_IDLE, CONTROL_IDLE } from "@/lib/ui-tokens";
import { cn } from "@/lib/utils";

interface NavItem {
  labelKey: string;
  href: string;
  icon: LucideIcon;
  // When true, only SYSTEM_ADMIN sees this entry.
  systemAdminOnly?: boolean;
}

const overview: NavItem = {
  labelKey: "admin.sidebar.overview",
  href: "/admin",
  icon: LayoutDashboard,
};

const navGroups: { labelKey: string; items: NavItem[] }[] = [
  {
    labelKey: "admin.sidebar.operations",
    items: [
      { labelKey: "admin.sidebar.users", href: "/admin/users", icon: Users },
      {
        labelKey: "admin.sidebar.projects",
        href: "/admin/projects",
        icon: Briefcase,
      },
      {
        labelKey: "admin.sidebar.kycReviews",
        href: "/admin/kyc-reviews",
        icon: ScanFace,
      },
      {
        labelKey: "admin.sidebar.bankAccounts",
        href: "/admin/bank-accounts",
        icon: Landmark,
      },
      {
        labelKey: "admin.sidebar.transactions",
        href: "/admin/transactions",
        icon: ArrowLeftRight,
      },
      {
        labelKey: "admin.sidebar.rates",
        href: "/admin/rates",
        icon: Calculator,
      },
      {
        labelKey: "admin.sidebar.referrals",
        href: "/admin/referrals",
        icon: Gift,
      },
    ],
  },
  {
    labelKey: "admin.bd.title",
    items: [
      {
        labelKey: "admin.bd.calls",
        href: "/admin/bd?tab=calls",
        icon: PhoneCall,
      },
      {
        labelKey: "admin.bd.outreach",
        href: "/admin/bd?tab=outreach",
        icon: ContactRound,
      },
    ],
  },
  {
    labelKey: "admin.sidebar.communications",
    items: [
      {
        labelKey: "admin.sidebar.email",
        href: "/admin/email",
        icon: Mail,
      },
      { labelKey: "admin.sidebar.blog", href: "/admin/blog", icon: Newspaper },
    ],
  },
  {
    labelKey: "admin.sidebar.administration",
    items: [
      {
        labelKey: "admin.sidebar.auditLogs",
        href: "/admin/audit-logs",
        icon: ScrollText,
      },
      {
        labelKey: "admin.sidebar.security",
        href: "/admin/security",
        icon: KeyRound,
      },
      {
        labelKey: "admin.sidebar.lokBotChats",
        href: "/admin/lok-bot-chats",
        icon: MessagesSquare,
        systemAdminOnly: true,
      },
      {
        labelKey: "admin.sidebar.systemSettings",
        href: "/admin/system",
        icon: ServerCog,
        systemAdminOnly: true,
      },
    ],
  },
];

type NavigationProps = { onNavigate?: () => void };

export function AdminNavigation(props: NavigationProps) {
  const pathname = usePathname();
  if (pathname !== "/admin/bd")
    return <NavigationLinks {...props} current={pathname} />;
  return (
    <Suspense fallback={<NavigationLinks {...props} current={pathname} />}>
      <BdNavigation {...props} />
    </Suspense>
  );
}

function BdNavigation(props: NavigationProps) {
  const tab =
    useSearchParams().get("tab") === "outreach" ? "outreach" : "calls";
  return <NavigationLinks {...props} current={`/admin/bd?tab=${tab}`} />;
}

function NavigationLinks({
  onNavigate,
  current,
}: NavigationProps & { current: string }) {
  const { data: user } = useCurrentUser();
  const { t } = useTranslations();

  const renderLink = (item: NavItem) => {
    const isPage = current === item.href;
    const active =
      isPage || (item.href !== "/admin" && current.startsWith(item.href + "/"));

    return (
      <Link
        key={item.href}
        href={item.href}
        onClick={onNavigate}
        aria-current={isPage ? "page" : active ? "location" : undefined}
        className={cn(
          "group flex min-h-10 items-center gap-2.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
          active ? "bg-primary/10 text-primary" : CONTROL_IDLE,
        )}
      >
        <item.icon
          aria-hidden
          className={cn(
            "size-4 shrink-0",
            active ? "text-primary" : CONTROL_ICON_IDLE,
          )}
        />
        <span>{t(item.labelKey)}</span>
      </Link>
    );
  };

  return (
    <nav
      aria-label={t("header.navigationMenu")}
      className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-y-contain px-3 py-3"
    >
      {renderLink(overview)}
      {navGroups.map(({ labelKey, items }) => (
        <div
          key={labelKey}
          className="space-y-0.5"
          role="group"
          aria-label={t(labelKey)}
        >
          <p
            aria-hidden
            className="px-3 pb-1 text-xs font-medium text-muted-foreground"
          >
            {t(labelKey)}
          </p>
          {items
            .filter(
              (item) => !item.systemAdminOnly || user?.role === "SYSTEM_ADMIN",
            )
            .map(renderLink)}
        </div>
      ))}
    </nav>
  );
}
