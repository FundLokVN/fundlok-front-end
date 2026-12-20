"use client";
import { useState } from "react";
import { ChevronDown, ListTree } from "lucide-react";
import type { TocEntry } from "@/lib/blog/render";
import type { BlogLocale } from "@/lib/blog/types";
import s from "./article.module.css";

export function TableOfContents({
  entries,
  title,
  language,
}: {
  entries: TocEntry[];
  title: string;
  language: BlogLocale;
}) {
  const [expanded, setExpanded] = useState(false);
  return (
    <nav className={s.toc} aria-label={title} data-testid="blog-toc">
      <p>
        <ListTree size={19} aria-hidden />
        {title}
      </p>
      <button
        type="button"
        aria-controls="blog:sections"
        aria-expanded={expanded}
        onClick={() => setExpanded(!expanded)}
      >
        <ListTree size={19} aria-hidden />
        {title}
        <ChevronDown size={17} aria-hidden />
      </button>
      <ol id="blog:sections" lang={language}>
        {entries.map((entry) => (
          <li key={entry.id} className={entry.level === 3 ? s.sub : undefined}>
            <a href={"#" + entry.id}>{entry.text}</a>
          </li>
        ))}
      </ol>
    </nav>
  );
}
