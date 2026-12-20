"use client";
import Image from "next/image";
import { ArrowUpRight, Expand } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { useTranslations } from "@/lib/i18n";
import { achievementsData } from "./achievements-data";
import styles from "./why-us.module.css";

export function AchievementsGallery() {
  const { locale, t } = useTranslations();
  return (
    <ol className={styles.gallery}>
      {achievementsData[locale].map(
        ({ year, title, subtitle, description, images, pdf }) => (
          <li key={year}>
            <p className={styles.year}>{year}</p>
            <div className={styles.photos}>
              {images.map((src, i) => {
                const alt = t("achievements.photoAlt", {
                  title,
                  number: i + 1,
                });
                return (
                  <Dialog key={src}>
                    <DialogTrigger
                      className={styles.photo}
                      aria-label={t("specialPage.enlarge", { photo: alt })}
                    >
                      <Image src={src} fill alt={alt} unoptimized />
                      <Expand aria-hidden size={17} />
                    </DialogTrigger>
                    <DialogContent
                      className="sm:max-w-4xl p-4"
                      aria-describedby={undefined}
                    >
                      <DialogTitle className="pr-9 text-base">
                        {alt}
                      </DialogTitle>
                      <div className="relative h-[min(66dvh,680px)]">
                        <Image
                          src={src}
                          fill
                          unoptimized
                          alt={alt}
                          className="object-contain"
                        />
                      </div>
                    </DialogContent>
                  </Dialog>
                );
              })}
            </div>
            <h3>{title}</h3>
            <p className={styles.source}>{subtitle}</p>
            <p>{description}</p>
            {pdf && (
              <a
                className={styles.link}
                href={pdf}
                target="_blank"
                rel="noopener noreferrer"
              >
                {t("specialPage.pdf")}
                <ArrowUpRight size={16} aria-hidden />
              </a>
            )}
          </li>
        ),
      )}
    </ol>
  );
}
