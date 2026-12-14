"use client";

import { useState } from "react";
import Link from "next/link";
import { m } from "framer-motion";
import { EASE_OUT } from "@/lib/motion";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  MapPin,
  CheckCircle2,
  Rocket,
  ArrowRight,
  Target,
  Copy,
  Check,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  isProjectOpen,
  repeatSource,
  type Project,
} from "@/services/projects.service";
import { useTranslations } from "@/lib/i18n";
import { industryLabel } from "@/lib/industry-label";
import { cn } from "@/lib/utils";
// eslint-disable-next-line no-restricted-imports -- hero tier; also reads the theme's tagline and icon, which getIndustryChrome does not return
import { getIndustryChrome, getIndustryTheme } from "./sme-dashboard-config";
import { formatDate, formatDateTime } from "@/lib/format-date";
import { enumLabel } from "@/lib/enum-labels";
import { formatCurrency } from "@/lib/format-currency";
import { CONTROL_HOVER } from "@/lib/ui-tokens";
import { useVerificationGate } from "@/hooks/use-verification-gate";
import { LoanApplicationSection } from "./loan-application/LoanApplicationSection";

type ProjectAddress = {
  street?: string;
  city?: string;
  state?: string;
  postal_code?: string;
  country?: string;
};

/**
 * One line from whichever address parts are filled in. Joining them blindly
 * printed "undefined" for a missing postal code and ", ," for a missing city.
 *
 * Each part goes through String(): the address is free-form JSON
 * (dict[str, Any] on the backend), so a postal code can arrive as a number,
 * and calling .trim() on one would take the whole dashboard down.
 */
function formatAddress(address: unknown): string {
  const parts = address as ProjectAddress | null | undefined;
  return [
    parts?.street,
    parts?.city,
    parts?.state,
    parts?.postal_code,
    parts?.country,
  ]
    .map((part) => (part == null ? "" : String(part)).trim())
    .filter(Boolean)
    .join(", ");
}

interface SmeDashboardProps {
  projects: Project[];
}

/**
 * To the application form. An SME without an approved KYB verifies in a new
 * tab; this one continues to the application once it's approved.
 */
function ApplyButton({ label, tour }: { label: string; tour?: string }) {
  const { needsVerification, openVerification } = useVerificationGate();
  return (
    <Button asChild size="lg" className="gap-2" data-tour={tour}>
      <Link
        href="/project-application"
        onClick={(event) => {
          if (needsVerification("/project-application")) {
            event.preventDefault();
            openVerification("/project-application");
          }
        }}
      >
        {label}
        <ArrowRight className="h-4 w-4" />
      </Link>
    </Button>
  );
}

export function SmeDashboard({ projects }: SmeDashboardProps) {
  // Newest first (GET /projects): the current request, then earlier ones.
  const [project, ...previous] = projects;
  const { locale, t } = useTranslations();
  const [copied, setCopied] = useState(false);
  // Every request has ended (repaid, round failed or cancelled, or refused).
  const canApplyAgain = !!project && !projects.some(isProjectOpen);

  // No project yet → invite the SME to apply. "Apply for funding" links to
  // /project-application, which the proxy KYB-gates: an unverified SME is sent
  // through /kyc first, then returned to the application form.
  if (!project) {
    return (
      <m.div
        initial={{ y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, ease: EASE_OUT }}
        className="flex-1"
      >
        <Card className="mx-auto flex max-w-2xl flex-col items-center gap-6 rounded-2xl border border-dashed bg-card p-8 text-center md:p-12">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            <Rocket className="h-8 w-8" />
          </div>
          <div className="space-y-2">
            <h2 className="text-2xl font-bold tracking-tight text-foreground">
              {t("dashboard.sme.emptyTitle")}
            </h2>
            <p className="mx-auto max-w-md text-sm leading-relaxed text-muted-foreground">
              {t("dashboard.sme.emptyDescription")}
            </p>
          </div>
          <ApplyButton label={t("dashboard.sme.emptyCta")} tour="sme-apply" />
        </Card>
      </m.div>
    );
  }

  const theme = getIndustryTheme(project.industry);
  const chrome = getIndustryChrome(project.industry, "hero");

  const address = formatAddress(project.address);
  // Same fallback as the project card: words, not an icon beside nothing.
  const industry =
    industryLabel(project.industry, t).trim() ||
    t("dashboard.projectCard.noIndustry");
  const createdDate = project.created_at
    ? new Date(project.created_at)
    : new Date();
  const daysActive = Math.floor(
    (new Date().getTime() - createdDate.getTime()) / (1000 * 3600 * 24),
  );

  return (
    <m.div
      initial={{ y: -12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: EASE_OUT }}
      className="flex-1 space-y-6 md:space-y-8 relative"
    >
      {canApplyAgain && (
        <Card className="flex flex-col gap-4 rounded-2xl border border-dashed bg-card p-6 md:flex-row md:items-center md:justify-between">
          <div className="space-y-1">
            <h2 className="text-lg font-semibold text-foreground">
              {t("dashboard.sme.applyAgainTitle")}
            </h2>
            <p className="max-w-xl text-sm leading-relaxed text-muted-foreground">
              {t(
                repeatSource(projects)
                  ? "dashboard.sme.applyAgainRepeatDescription"
                  : "dashboard.sme.applyAgainDescription",
              )}
            </p>
          </div>
          <ApplyButton label={t("dashboard.sme.applyAgainCta")} />
        </Card>
      )}

      {/* Unified Responsive Hero Card */}
      <Card
        className={cn(
          "overflow-hidden border bg-card shadow-sm relative transition duration-300",
          chrome.surface,
        )}
      >
        <div
          aria-hidden="true"
          className={cn("pointer-events-none absolute inset-0", chrome.pattern)}
        />
        <div
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute -top-24 -right-24 h-64 w-64 rounded-full",
            chrome.glow,
          )}
        />
        <div className="grid gap-6 p-6 md:p-8 lg:grid-cols-[1.35fr_0.65fr] items-stretch relative z-10">
          {/* Left Column: Project Profile Details */}
          <div className="min-w-0 space-y-6 flex flex-col justify-between">
            {/* Header / Eyebrow */}
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-border/60 bg-muted/60 px-2.5 py-0.5 text-xs font-medium text-muted-foreground">
                  <span
                    className={cn("h-1.5 w-1.5 rounded-full", theme.pulseColor)}
                  />
                  <span>{t("dashboard.sme.profileEyebrow")}</span>
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <h2 className="text-3xl font-bold tracking-tight text-foreground">
                  {project.legal_name}
                </h2>
                <Badge
                  variant={
                    project.status === "ACTIVE" ? "default" : "secondary"
                  }
                  className={cn(
                    "text-xs px-2.5 py-0.5 rounded-full font-semibold",
                    project.status === "ACTIVE"
                      ? "bg-primary text-primary-foreground"
                      : "bg-muted text-muted-foreground",
                  )}
                >
                  {enumLabel(t, "projectStatus", project.status || "DRAFT")}
                </Badge>
              </div>
              <p className="text-sm text-muted-foreground leading-relaxed italic">
                {locale === "vi" ? theme.taglineVi : theme.tagline}
              </p>
            </div>

            {/* Structured Key Values Metrics Grid. Four across only from xl:
                the breakpoints follow the viewport, but this column sits beside
                the sidebar (and, from lg, the snapshot card), so at md/lg four
                tiles ran into each other ("Agriculture0100000003"). */}
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4 pt-2">
              <div className="rounded-xl border border-border/60 bg-muted/30 p-3 space-y-1">
                <p className="stat-label">{t("dashboard.sme.industry")}</p>
                <p
                  className={cn(
                    "text-sm font-semibold flex items-center gap-1.5",
                    theme.accentColor,
                  )}
                >
                  <theme.icon className="h-4 w-4 shrink-0" />
                  {industry}
                </p>
              </div>

              <div className="rounded-xl border border-border/60 bg-muted/30 p-3 space-y-1">
                <p className="stat-label">{t("dashboard.sme.taxId")}</p>
                <p className="text-sm font-semibold font-mono text-foreground">
                  {project.tax_id}
                </p>
              </div>

              <div className="rounded-xl border border-border/60 bg-muted/30 p-3 space-y-1">
                <p className="stat-label">
                  {t("dashboard.sme.incorporationDate")}
                </p>
                <p className="text-sm font-semibold text-foreground">
                  {project.incorporation_date
                    ? formatDate(project.incorporation_date, locale)
                    : t("common.na")}
                </p>
              </div>

              <div className="rounded-xl border border-border/60 bg-muted/30 p-3 space-y-1">
                <p className="stat-label">{t("dashboard.sme.daysActive")}</p>
                <p className="text-sm font-semibold text-foreground">
                  {t("dashboard.sme.dayCount", {
                    count: Math.max(0, daysActive),
                  })}
                </p>
              </div>
            </div>

            {/* Address & Record Info. On lg the record details sit in the
                snapshot card beside the reference ID instead, so the ID is
                not printed twice on one screen. */}
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-1 pt-4 border-t border-border/40 text-sm">
              <div className="space-y-2">
                <h4 className="font-semibold text-foreground flex items-center gap-2 text-xs">
                  <MapPin className={cn("h-3.5 w-3.5", theme.accentColor)} />
                  {t("dashboard.sme.registeredAddress")}
                </h4>
                <p className="text-muted-foreground text-xs leading-relaxed max-w-sm">
                  {address || t("dashboard.sme.noAddress")}
                </p>
              </div>

              <div className="space-y-2 lg:hidden">
                <h4 className="font-semibold text-foreground flex items-center gap-2 text-xs">
                  <CheckCircle2
                    className={cn("h-3.5 w-3.5", theme.accentColor)}
                  />
                  {t("dashboard.sme.systemRecordDetails")}
                </h4>
                <div className="space-y-1 text-xs text-muted-foreground">
                  <div className="flex items-center gap-1.5 font-mono">
                    <span className="text-[11px] text-muted-foreground">
                      ID:
                    </span>
                    <span className="truncate max-w-[200px]">{project.id}</span>
                  </div>
                  <p>
                    {t("dashboard.sme.createdAt")}:{" "}
                    {project.created_at
                      ? formatDateTime(project.created_at, locale)
                      : t("common.na")}
                  </p>
                </div>
              </div>
            </div>

            {/* Loan purpose */}
            <div className="rounded-xl border border-border/50 bg-muted/20 p-3.5 space-y-1 text-sm">
              <h4 className="font-semibold text-foreground flex items-center gap-2 text-xs">
                <Target className={cn("h-3.5 w-3.5", theme.accentColor)} />
                {t("dashboard.sme.loanPurpose")}
              </h4>
              <p
                className={cn(
                  "text-xs leading-relaxed",
                  project.loan_application?.purpose
                    ? "text-muted-foreground"
                    : "text-muted-foreground/70 italic",
                )}
              >
                {project.loan_application?.purpose?.trim() ||
                  t("dashboard.sme.noLoanPurpose")}
              </p>
            </div>
          </div>

          {/* Right Column: Project Quick Snapshot Card */}
          <div className="hidden lg:flex flex-col justify-between h-full rounded-2xl border border-border/60 bg-muted/20 p-5 shadow-xs">
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div
                    className={cn(
                      "p-2.5 rounded-xl bg-background shadow-xs ring-1 ring-border/50",
                      theme.accentColor,
                    )}
                  >
                    <theme.icon className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-foreground">
                      {industry}
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      {t("dashboard.sme.businessSector")}
                    </p>
                  </div>
                </div>
                <Badge
                  variant="outline"
                  className={cn(
                    "text-[11px] font-semibold",
                    project.status === "ACTIVE"
                      ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                      : "border-border bg-muted/60 text-muted-foreground",
                  )}
                >
                  {enumLabel(t, "projectStatus", project.status || "DRAFT")}
                </Badge>
              </div>

              {/* Quick ID Copy */}
              <div className="rounded-xl border border-border/50 bg-background/80 p-3 space-y-1.5 shadow-2xs">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-medium text-muted-foreground">
                    {t("dashboard.sme.referenceId")}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(project.id);
                      setCopied(true);
                      setTimeout(() => setCopied(false), 2000);
                    }}
                    className="flex items-center gap-1 text-[11px] font-semibold text-primary hover:underline cursor-pointer"
                    title={t("dashboard.sme.copyReferenceId")}
                  >
                    {copied ? (
                      <>
                        <Check className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
                        <span className="text-emerald-600 dark:text-emerald-400">
                          {t("dashboard.sme.copied")}
                        </span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" />
                        <span>{t("dashboard.sme.copy")}</span>
                      </>
                    )}
                  </button>
                </div>
                <p className="font-mono text-xs text-foreground truncate select-all">
                  {project.id}
                </p>
              </div>

              <p className="px-1 text-[11px] text-muted-foreground">
                {t("dashboard.sme.createdAt")}:{" "}
                {project.created_at
                  ? formatDateTime(project.created_at, locale)
                  : t("common.na")}
              </p>
            </div>

            <div className="pt-3 border-t border-border/40">
              <Button
                asChild
                variant="outline"
                size="sm"
                className="w-full gap-1.5 text-xs font-semibold"
              >
                <Link href={`/dashboard/projects/${project.id}`}>
                  <span>{t("dashboard.projectCard.viewDetails")}</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </Button>
            </div>
          </div>
        </div>
      </Card>

      {/* Loan application section: the upload wizard while DRAFT, then the
          read-only status panel. */}
      <LoanApplicationSection
        project={project}
        locale={locale}
        theme={theme}
        t={t}
      />

      {/* Earlier requests: each page keeps its own round, investors and
          repayments. */}
      {previous.length > 0 && (
        <section aria-labelledby="sme-previous-requests" className="space-y-3">
          <div className="space-y-1">
            <h2
              id="sme-previous-requests"
              className="text-base font-semibold text-foreground"
            >
              {t("dashboard.sme.previousTitle")}
            </h2>
            <p className="text-sm text-muted-foreground">
              {t("dashboard.sme.previousDescription")}
            </p>
          </div>
          <ul className="divide-y divide-border overflow-hidden rounded-2xl border bg-card">
            {previous.map((earlier) => {
              const amount = earlier.loan_application?.requested_amount;
              return (
                <li key={earlier.id}>
                  <Link
                    href={`/dashboard/projects/${earlier.id}`}
                    className={cn(
                      "flex items-center justify-between gap-4 p-4",
                      CONTROL_HOVER,
                    )}
                  >
                    <div className="min-w-0 space-y-0.5">
                      <p className="truncate text-sm font-medium text-foreground">
                        {earlier.legal_name}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {[
                          earlier.created_at &&
                            formatDate(earlier.created_at, locale),
                          amount != null &&
                            t("dashboard.sme.previousRequested").replace(
                              "{amount}",
                              formatCurrency(Number(amount), locale),
                            ),
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-3">
                      <Badge
                        variant="outline"
                        className="border-border bg-muted/60 text-[11px] font-semibold text-muted-foreground"
                      >
                        {enumLabel(t, "projectStatus", earlier.status)}
                      </Badge>
                      <ArrowRight
                        className="h-4 w-4 text-muted-foreground"
                        aria-hidden
                      />
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </m.div>
  );
}
