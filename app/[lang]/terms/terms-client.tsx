"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import {
  Shield,
  FileText,
  Search,
  CheckCircle2,
  Lock,
  Building2,
  ArrowLeft,
  Share2,
  Check,
  ChevronRight,
} from "lucide-react";
import SiteHeader from "@/components/site-header";
import styles from "./terms.module.css";
import { useTranslations } from "@/lib/i18n";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import type { TermsSection } from "./terms-content";

export function TermsClient({
  version,
  preface,
  sections,
  footer,
}: {
  version: string;
  /** Above Article 1: which language prevails and how the Terms are signed. */
  preface: string[];
  /** The terms in this page's language, from page.tsx (see terms-content.ts). */
  sections: TermsSection[];
  footer: React.ReactNode;
}) {
  const { t, localize } = useTranslations();

  const [searchQuery, setSearchQuery] = useState("");
  const [copiedLink, setCopiedLink] = useState(false);

  const handleCopyLink = () => {
    if (typeof window !== "undefined") {
      navigator.clipboard.writeText(window.location.href);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    }
  };

  const filteredSections = useMemo(() => {
    if (!searchQuery.trim()) return sections;
    const q = searchQuery.toLowerCase();
    return sections
      .map((sec) => ({
        ...sec,
        items: sec.items.filter((item) =>
          `${item.heading ?? ""} ${item.content.join(" ")}`
            .toLowerCase()
            .includes(q),
        ),
      }))
      .filter((sec) => sec.items.length > 0);
  }, [searchQuery, sections]);

  return (
    <div className={styles.page}>
      <SiteHeader />
      <header className={styles.forest}>
        <div className={`${styles.wrap} ${styles.hero}`}>
          <Link
            href={localize("/")}
            className="inline-flex items-center gap-2 mb-6 text-sm font-medium text-white/80 hover:text-white transition-colors group"
          >
            <ArrowLeft className="h-4 w-4 transition-transform group-hover:-translate-x-1" />
            {t("termsPage.backToHome")}
          </Link>
          <div className="space-y-4">
            <div className={styles.label}>
              <Shield className="size-4" />
              {t("termsPage.badge")}
            </div>

            <h1 className="font-bold">{t("termsPage.title")}</h1>

            <div className="flex flex-wrap items-center gap-x-2 sm:gap-x-3 gap-y-2 text-xs sm:text-sm text-white/85">
              <span>
                {t("termsPage.version").replace("{version}", version)}
              </span>
              <span aria-hidden>•</span>
              <span>{t("termsPage.lastUpdated")}</span>
              <span className="hidden sm:inline" aria-hidden>
                •
              </span>
              <button
                type="button"
                onClick={handleCopyLink}
                className="inline-flex items-center gap-1.5 text-(--lime) hover:underline cursor-pointer font-medium transition-colors"
              >
                {copiedLink ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-500" />
                    <span className="text-(--lime)">
                      {t("termsPage.shareCopied")}
                    </span>
                  </>
                ) : (
                  <>
                    <Share2 className="h-3.5 w-3.5" />
                    <span>{t("termsPage.share")}</span>
                  </>
                )}
              </button>
            </div>

            <div className="space-y-1 text-sm sm:text-[15px] leading-relaxed max-w-3xl">
              {preface.map((line, idx) => (
                <p key={idx}>{line}</p>
              ))}
            </div>
          </div>
        </div>
      </header>
      <div className={`${styles.wrap} pt-7 pb-16`}>
        {/* Mandatory notice: how FundLok works and how money moves */}
        <aside
          aria-label={t("termsPage.noticeTitle")}
          className={`${styles.notice} mb-7 p-5 md:p-6`}
        >
          <div className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2">
            <div className="sm:row-span-2 h-10 w-10 shrink-0 rounded-xl bg-(--forest) flex items-center justify-center text-(--lime)">
              <Building2 className="h-5 w-5" />
            </div>
            <div className="contents">
              <h2 className="text-base font-bold self-center sm:self-start">
                {t("termsPage.noticeTitle")}
              </h2>
              <p className="col-span-2 sm:col-span-1 sm:col-start-2 text-sm sm:text-[15px] leading-relaxed">
                {t("termsPage.noticeBanner")}
              </p>
            </div>
          </div>
        </aside>

        {/* Content Layout: Sticky Sidebar Navigation + Terms Body */}
        <div className="grid gap-7 lg:grid-cols-[290px_minmax(0,1fr)]">
          {/* Sidebar Navigation */}
          <nav
            aria-label={t("termsPage.tableOfContents")}
            // Stays in view while the terms scroll; capped to the viewport so
            // a short screen scrolls the list rather than losing its end.
            className="hidden lg:block space-y-6 sticky top-24 self-start max-h-[calc(100dvh-7rem)] overflow-y-auto"
          >
            <div className={`${styles.box} ${styles.contents} p-4`}>
              <h3 className="text-xs font-bold uppercase tracking-wider text-(--action) mb-3 px-2 pt-2">
                {t("termsPage.tableOfContents")}
              </h3>
              <ul className="space-y-1 text-sm">
                {sections.map((sec) => (
                  <li key={sec.id}>
                    <a
                      href={`#${sec.id}`}
                      className="flex items-center justify-between rounded-lg px-2.5 py-2 font-medium transition-colors group"
                    >
                      <span className="min-w-0 break-words">{sec.title}</span>
                      <ChevronRight className="h-3.5 w-3.5 shrink-0 opacity-0 group-hover:opacity-100 transition-opacity" />
                    </a>
                  </li>
                ))}
              </ul>
            </div>

            <div className={`${styles.box} p-5 space-y-2.5`}>
              <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
                <Lock className="h-4 w-4 text-emerald-500" />
                {t("termsPage.complianceTitle")}
              </div>
              <p className="text-xs text-muted-foreground leading-relaxed">
                {t("termsPage.complianceDesc")}
              </p>
            </div>
          </nav>

          {/* Main Legal Content */}
          <section className="space-y-5">
            {/* Search Filter */}
            <div className={`${styles.search} relative`}>
              <Search className="absolute left-4 top-3.5 size-5 text-(--action)" />
              <Input
                type="search"
                aria-label={t("termsPage.searchPlaceholder")}
                placeholder={t("termsPage.searchPlaceholder")}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="h-12 pl-12"
              />
            </div>

            {filteredSections.length === 0 ? (
              <div className="text-center py-16 space-y-3 rounded-2xl border border-border/60 bg-card/30">
                <FileText className="h-10 w-10 text-muted-foreground/50 mx-auto" />
                <p className="text-muted-foreground text-sm font-medium">
                  {t("termsPage.noResults")}
                </p>
              </div>
            ) : (
              filteredSections.map((sec) => (
                <article
                  key={sec.id}
                  id={sec.id}
                  className={`${styles.box} p-5 md:p-8 scroll-mt-24 space-y-6`}
                >
                  <div className="border-b border-border/50 pb-4">
                    <span className={styles.label}>{sec.badge}</span>
                    <h2 className="text-2xl md:text-3xl font-bold tracking-tight mt-2">
                      {sec.title}
                    </h2>
                  </div>

                  <div className="space-y-8">
                    {sec.items.map((item, idx) => (
                      <div key={idx} className="space-y-3">
                        {/* Only Article 3's clauses carry their own label;
                            elsewhere the numbered text runs on. */}
                        {item.heading && (
                          <h3 className="text-base font-bold text-foreground flex items-center gap-2">
                            <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" />
                            <span>{item.heading}</span>
                          </h3>
                        )}
                        <div
                          className={`space-y-4 text-[15px] sm:text-base leading-[1.75] ${item.heading ? "pl-6" : ""}`}
                        >
                          {item.content.map((paragraph, pIdx) => (
                            <p key={pIdx}>{paragraph}</p>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </article>
              ))
            )}

            {/* Support Callout Box */}
            <div
              className={`${styles.notice} p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4`}
            >
              <div>
                <h4 className="text-base font-bold">
                  {t("termsPage.supportTitle")}
                </h4>
                <p className="text-xs text-muted-foreground mt-1">
                  {t("termsPage.supportDesc")}
                </p>
              </div>
              <Button asChild variant="outline" className="shrink-0">
                <Link href={localize("/contact")}>
                  {t("auth.footer.supportLink")}
                </Link>
              </Button>
            </div>
          </section>
        </div>
      </div>

      {/* Server-rendered by page.tsx: see components/site-footer.tsx. */}
      {footer}
    </div>
  );
}

export default TermsClient;
