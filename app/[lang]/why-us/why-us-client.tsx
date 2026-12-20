"use client";

import Image from "next/image";
import Link from "next/link";
import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  ArrowLeftRight,
  CalendarDays,
  ChartNoAxesCombined,
  FileCheck2,
  Landmark,
  Scale,
  Store,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { useTranslations } from "@/lib/i18n";
import SiteHeader from "@/components/site-header";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AchievementsGallery } from "./achievements-gallery";
import styles from "./why-us.module.css";

const audiences = [
  { id: "sme", icon: Store, steps: [Wallet, CalendarDays, Scale] },
  {
    id: "investor",
    icon: ChartNoAxesCombined,
    steps: [FileCheck2, Landmark, Scale],
  },
] as const;

function Perspective({
  id,
  steps,
}: {
  id: string;
  steps: readonly LucideIcon[];
}) {
  const { t, localize } = useTranslations();
  const key = "specialPage." + id;
  return (
    <TabsContent value={id}>
      <ol className={styles.steps}>
        {steps.map((Icon, i) => (
          <li key={i}>
            <div className={styles.rule}>
              <Icon aria-hidden size={25} />
              <span aria-hidden>0{i + 1}</span>
            </div>
            <h3>{t(key + ".step" + i)}</h3>
            <p>{t(key + ".body" + i)}</p>
          </li>
        ))}
      </ol>
      <Link className={styles.link} href={localize("/rate?for=" + id)}>
        {t(key + ".link")}
        <ArrowRight aria-hidden size={18} />
      </Link>
    </TabsContent>
  );
}

export default function WhyUsClient({ footer }: { footer: React.ReactNode }) {
  const { t, localize } = useTranslations();
  return (
    <div className="bg-card text-foreground">
      <SiteHeader />
      <main className={styles.page}>
        <section className={styles.hero}>
          <div className={styles.wrap}>
            <div>
              <p className={styles.label}>{t("specialPage.title")}</p>
              <h1>
                {t("specialPage.headline")}{" "}
                <span>{t("specialPage.highlight")}</span>
              </h1>
              <p className={styles.intro}>{t("specialPage.subtitle")}</p>
              <div className={styles.actions}>
                <a className={styles.button} href="#model">
                  {t("specialPage.explore")}
                  <ArrowDown aria-hidden size={18} />
                </a>
                <a className={styles.link} href="#achievements">
                  {t("specialPage.recognition")}
                  <ArrowDown aria-hidden size={16} />
                </a>
              </div>
            </div>
            <div className={styles.scene} aria-hidden>
              <svg viewBox="0 0 600 400" fill="none">
                <g stroke="currentColor">
                  <circle cx="330" cy="284" r="274" opacity=".14" />
                  <circle
                    cx="330"
                    cy="284"
                    r="233"
                    strokeDasharray="4 8"
                    opacity=".5"
                  />
                </g>
                <g fill="currentColor">
                  <circle cx="102" cy="132" r="5" />
                  <circle cx="495" cy="119" r="4" />
                  <path d="M182 53q1 14 14 15-13 1-14 15-1-14-14-15 13-1 14-15M527 48q1 10 10 11-9 1-10 11-1-10-10-11 9-1 10-11" />
                </g>
              </svg>
              <Image
                src="/images/rate-storefront.svg"
                alt=""
                width={580}
                height={312}
                unoptimized
                loading="eager"
              />
            </div>
          </div>
        </section>
        <section className={styles.wrap} id="model">
          <Tabs defaultValue="sme">
            <div className={styles.row}>
              <h2>{t("specialPage.model")}</h2>
              <TabsList
                aria-label={t("specialPage.audience")}
                className="h-auto rounded-full p-1 max-sm:w-full"
              >
                {audiences.map(({ id, icon: Icon }) => (
                  <TabsTrigger
                    key={id}
                    value={id}
                    className="rounded-full px-2 sm:px-5 py-2.5 text-xs sm:text-sm font-semibold data-[state=active]:bg-primary data-[state=active]:text-primary-foreground dark:data-[state=active]:bg-primary dark:data-[state=active]:text-primary-foreground"
                  >
                    <Icon aria-hidden />
                    {t("specialPage." + id + ".title")}
                  </TabsTrigger>
                ))}
              </TabsList>
            </div>
            {audiences.map((a) => (
              <Perspective key={a.id} {...a} />
            ))}
          </Tabs>
          <aside className={styles.flow}>
            <ArrowLeftRight size={25} aria-hidden />
            <div>
              <h3>{t("specialPage.transfer")}</h3>
              <p>{t("specialPage.money")}</p>
            </div>
          </aside>
        </section>
        <section id="achievements" className={styles.history}>
          <div className={styles.wrap}>
            <p className={styles.label}>{t("specialPage.recognition")}</p>
            <h2>{t("specialPage.milestones")}</h2>
            <AchievementsGallery />
          </div>
        </section>
        <div className={styles.end}>
          <div className={styles.wrap}>
            <h2>{t("specialPage.next")}</h2>
            <div className={styles.actions}>
              <a href={localize("/login")} className={styles.button}>
                {t("header.enterApp")}
                <ArrowUpRight aria-hidden size={18} />
              </a>
              <Link href={localize("/faq")} className={styles.link}>
                {t("specialPage.faq")}
                <ArrowRight aria-hidden size={17} />
              </Link>
            </div>
          </div>
        </div>
      </main>
      {footer}
    </div>
  );
}
