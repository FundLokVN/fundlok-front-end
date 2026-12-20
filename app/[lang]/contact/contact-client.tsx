"use client";
import Link from "next/link";
import { ArrowUpRight, Mail, MapPin, MessagesSquare } from "lucide-react";
import SiteHeader from "@/components/site-header";
import { ContactForm } from "@/components/contact-form";
import { useTranslations } from "@/lib/i18n";
import s from "../support.module.css";

export default function ContactClient({ footer }: { footer: React.ReactNode }) {
  const { t, localize } = useTranslations();
  return (
    <div className="min-h-dvh bg-card text-foreground">
      <SiteHeader />
      <div className={s.page}>
        <div className={s.contact}>
          <div className={s.wrap}>
            <section>
              <p className={s.kicker}>{t("contactPage.eyebrow")}</p>
              <h1>{t("contactPage.title")}</h1>
              <p className={s.deck}>{t("contactPage.description")}</p>
              <address>
                <div>
                  <Mail aria-hidden />
                  <div>
                    <h2>{t("contactPage.emailLabel")}</h2>
                    <a href="mailto:support@fundlok.com">support@fundlok.com</a>
                  </div>
                </div>
                <div>
                  <MapPin aria-hidden />
                  <div>
                    <h2>{t("contactPage.locationLabel")}</h2>
                    {t("contactPage.locationValue")}
                  </div>
                </div>
              </address>
              <Link className={s.help} href={localize("/faq")}>
                <MessagesSquare aria-hidden size={20} />
                {t("faqPage.title")}
                <ArrowUpRight aria-hidden size={18} />
              </Link>
            </section>
            <section className={s.form}>
              <h2>{t("contactPage.form.heading")}</h2>
              <ContactForm />
            </section>
          </div>
        </div>
      </div>
      {footer}
    </div>
  );
}
