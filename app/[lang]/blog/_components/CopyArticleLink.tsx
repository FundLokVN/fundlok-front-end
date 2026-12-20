"use client";

import { useState, useRef, useEffect } from "react";
import { Check, Link2 } from "lucide-react";
import { useTranslations } from "@/lib/i18n";
import s from "./article.module.css";

export function CopyArticleLink() {
  const { t } = useTranslations();
  const [status, setStatus] = useState<"idle" | "copied" | "failed">("idle");
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  async function copy() {
    const { origin, pathname } = window.location;
    try {
      await navigator.clipboard.writeText(origin + pathname);
      setStatus("copied");
    } catch {
      setStatus("failed");
    }
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setStatus("idle"), 4000);
  }
  return (
    <div className={s.share}>
      <button type="button" onClick={copy}>
        {status === "copied" ? (
          <Check size={17} aria-hidden />
        ) : (
          <Link2 size={17} aria-hidden />
        )}
        <span aria-live="polite">
          {t(
            status === "copied"
              ? "blog.article.linkCopied"
              : "blog.article.copyLink",
          )}
        </span>
      </button>
      {status === "failed" && (
        <span role="alert">{t("blog.article.linkFailed")}</span>
      )}
    </div>
  );
}
