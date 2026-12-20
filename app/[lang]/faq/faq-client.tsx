"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  ChartNoAxesCombined,
  Compass,
  MessagesSquare,
  Plus,
  Search,
  Store,
  X,
} from "lucide-react";
import SiteHeader from "@/components/site-header";
import { useTranslations } from "@/lib/i18n";
import { FAQ_CATEGORIES, faqQuestionNumbers } from "@/lib/faq-questions";
import s from "../support.module.css";

const icons = { general: Compass, msme: Store, investor: ChartNoAxesCombined };

// Vietnamese keyboards often omit tone marks. Đ does not decompose under NFD.
function normalize(text: string) {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replaceAll("đ", "d")
    .replace(/\s+/g, " ")
    .trim();
}

export default function FaqClient({ footer }: { footer: React.ReactNode }) {
  const { t, localize, messages } = useTranslations();
  const [search, setSearch] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const query = normalize(search);
  const groups = FAQ_CATEGORIES.map((key) => {
    const title = t("faqPage." + key + ".title");
    const items = faqQuestionNumbers(messages.faqPage, key)
      .map((n) => ({
        n,
        question: t("faqPage." + key + ".q" + n),
        answer: t("faqPage." + key + ".a" + n),
      }))
      .filter((item) =>
        normalize([title, item.question, item.answer].join(" ")).includes(
          query,
        ),
      );
    return { key, title, items, Icon: icons[key] };
  });
  const count = groups.reduce((sum, g) => sum + g.items.length, 0);
  function clear() {
    setSearch("");
    input.current?.focus();
  }
  return (
    <div className="min-h-dvh bg-card text-foreground">
      <SiteHeader />
      <div className={s.page}>
        <div className={s.banner}>
          <div className={s.wrap}>
            <p className={s.kicker}>{t("faqPage.eyebrow")}</p>
            <h1>{t("faqPage.title")}</h1>
            <p className={s.deck}>{t("faqPage.subtitle")}</p>
            <div role="search" className={s.search}>
              <Search aria-hidden size={21} />
              <input
                ref={input}
                type="search"
                aria-label={t("faqPage.search")}
                placeholder={t("faqPage.search")}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Escape") clear();
                }}
              />
              {search && (
                <button
                  type="button"
                  onClick={clear}
                  aria-label={t("faqPage.clear")}
                >
                  <X size={20} />
                </button>
              )}
            </div>
          </div>
        </div>
        <div className={s.wrap}>
          <div className={s.faq}>
            <nav aria-label={t("faqPage.topics")}>
              <p className={s.kicker}>{t("faqPage.topics")}</p>
              {groups.map(({ key, title, items, Icon }) => (
                <a
                  key={key}
                  href={items.length ? "#faq-" + key : undefined}
                  aria-disabled={!items.length}
                >
                  <Icon aria-hidden size={19} />
                  {title}
                  <span>{items.length}</span>
                </a>
              ))}
              <Link href={localize("/contact")}>
                <MessagesSquare aria-hidden size={19} />
                {t("faqPage.ctaButton")}
                <ArrowUpRight aria-hidden size={17} />
              </Link>
            </nav>
            <div>
              <p role="status" className={s.status}>
                {query ? t("faqPage.matches", { count }) : ""}
              </p>
              {!count && (
                <div className={s.empty}>
                  <h2>{t("faqPage.empty")}</h2>
                  <button onClick={clear}>{t("faqPage.clear")}</button>
                </div>
              )}
              {groups.map(
                ({ key, title, items }) =>
                  items.length > 0 && (
                    <section key={key} id={"faq-" + key}>
                      <h2>{title}</h2>
                      {items.map(({ n, question, answer }) => (
                        <details key={n}>
                          <summary>
                            {question}
                            <Plus aria-hidden size={19} />
                          </summary>
                          <p>{answer}</p>
                        </details>
                      ))}
                    </section>
                  ),
              )}
            </div>
          </div>
          <aside className={s.cta}>
            <div>
              <h2>{t("faqPage.ctaTitle")}</h2>
              <p>{t("faqPage.ctaText")}</p>
            </div>
            <Link href={localize("/contact")}>
              {t("faqPage.ctaButton")}
              <ArrowUpRight aria-hidden size={18} />
            </Link>
          </aside>
        </div>
      </div>
      {footer}
    </div>
  );
}
