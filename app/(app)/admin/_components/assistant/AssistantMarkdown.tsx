"use client";

import Link from "next/link";
import { useMemo } from "react";
import {
  isAdminHref,
  parseMarkdown,
  type Block,
  type Inline,
} from "@/lib/admin-assistant";

function Inlines({
  parts,
  onNavigate,
}: {
  parts: Inline[];
  onNavigate?: () => void;
}) {
  return (
    <>
      {parts.map((part, i) => {
        switch (part.type) {
          case "strong":
            return (
              <strong key={i} className="font-semibold text-foreground">
                {part.text}
              </strong>
            );
          case "em":
            return <em key={i}>{part.text}</em>;
          case "code":
            return (
              <code
                key={i}
                className="rounded bg-muted px-1 py-0.5 font-mono text-[0.85em]"
              >
                {part.text}
              </code>
            );
          case "link":
            // Only this app's admin screens are followed; anything else stays text.
            return isAdminHref(part.href) ? (
              <Link
                key={i}
                href={part.href}
                onClick={onNavigate}
                className="font-medium text-primary underline underline-offset-2"
              >
                {part.text}
              </Link>
            ) : (
              <span key={i}>{part.text}</span>
            );
          default:
            return <span key={i}>{part.text}</span>;
        }
      })}
    </>
  );
}

function BlockView({
  block,
  onNavigate,
}: {
  block: Block;
  onNavigate?: () => void;
}) {
  switch (block.type) {
    case "heading":
      return (
        <p className="pt-1 text-sm font-semibold text-foreground">
          <Inlines parts={block.inline} onNavigate={onNavigate} />
        </p>
      );
    case "list": {
      const ListTag = block.ordered ? "ol" : "ul";
      return (
        <ListTag
          className={
            block.ordered
              ? "list-decimal space-y-1 pl-5"
              : "list-disc space-y-1 pl-5"
          }
        >
          {block.items.map((item, i) => (
            <li key={i}>
              <Inlines parts={item} onNavigate={onNavigate} />
            </li>
          ))}
        </ListTag>
      );
    }
    case "table":
      return (
        <div className="overflow-x-auto rounded-md border">
          <table className="w-full text-xs">
            <thead className="bg-muted/50">
              <tr>
                {block.header.map((cell, i) => (
                  <th key={i} className="px-2 py-1.5 text-left font-medium">
                    <Inlines parts={cell} onNavigate={onNavigate} />
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {block.rows.map((row, r) => (
                <tr key={r} className="border-t">
                  {row.map((cell, i) => (
                    <td key={i} className="px-2 py-1.5 tabular-nums">
                      <Inlines parts={cell} onNavigate={onNavigate} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    default:
      return (
        <p>
          <Inlines parts={block.inline} onNavigate={onNavigate} />
        </p>
      );
  }
}

/** An answer's text. Parsed into elements, so no HTML from it ever renders. */
export function AssistantMarkdown({
  text,
  onNavigate,
}: {
  text: string;
  onNavigate?: () => void;
}) {
  const blocks = useMemo(() => parseMarkdown(text), [text]);
  return (
    <div className="space-y-2 text-sm leading-relaxed text-foreground/90">
      {blocks.map((block, i) => (
        <BlockView key={i} block={block} onNavigate={onNavigate} />
      ))}
    </div>
  );
}
