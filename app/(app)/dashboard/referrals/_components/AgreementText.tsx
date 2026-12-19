import { Fragment } from "react";

// Renders the referral agreement's Markdown as plain React text: headings,
// paragraphs, list items and **bold**. No HTML is ever injected, and the text
// shown is exactly the text whose hash the acceptance sends back.
export function AgreementText({ text }: { text: string }) {
  const blocks = text.split(/\n{2,}/).map((block) => block.trim());
  return (
    <div className="space-y-3 text-sm leading-relaxed text-foreground">
      {blocks.filter(Boolean).map((block, index) => {
        const heading = /^(#{1,4})\s+(.*)$/.exec(block);
        if (heading && !block.includes("\n")) {
          const level = heading[1].length;
          return (
            <p
              key={index}
              className={
                level <= 2
                  ? "pt-2 text-base font-semibold"
                  : "pt-1 font-semibold"
              }
            >
              <Inline text={heading[2]} />
            </p>
          );
        }
        const lines = block.split("\n");
        if (lines.every((line) => /^\s*([-*]|\d+[.)])\s+/.test(line))) {
          return (
            <ul key={index} className="list-disc space-y-1 pl-5">
              {lines.map((line, i) => (
                <li key={i}>
                  <Inline text={line.replace(/^\s*([-*]|\d+[.)])\s+/, "")} />
                </li>
              ))}
            </ul>
          );
        }
        return (
          <p key={index} className="whitespace-pre-line">
            <Inline text={block} />
          </p>
        );
      })}
    </div>
  );
}

function Inline({ text }: { text: string }) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return (
    <>
      {parts.map((part, i) =>
        /^\*\*[^*]+\*\*$/.test(part) ? (
          <strong key={i}>{part.slice(2, -2)}</strong>
        ) : (
          <Fragment key={i}>{part}</Fragment>
        ),
      )}
    </>
  );
}
