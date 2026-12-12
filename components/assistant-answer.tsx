const LIST_ITEM = /^\s*[-•]\s+/;

/** A Lok Bot answer as paragraphs, with lines that start with "- " shown as a
 * bulleted list. Plain text only: nothing in the answer is read as HTML. */
export function AssistantAnswer({ text }: { text: string }) {
  const blocks: (string | string[])[] = [];
  for (const line of text.split("\n")) {
    if (!line.trim()) continue;
    if (LIST_ITEM.test(line)) {
      const item = line.replace(LIST_ITEM, "");
      const last = blocks.at(-1);
      if (Array.isArray(last)) last.push(item);
      else blocks.push([item]);
    } else {
      blocks.push(line);
    }
  }
  return (
    <div className="flex flex-col gap-2">
      {blocks.map((block, index) =>
        Array.isArray(block) ? (
          <ul key={index} className="flex list-disc flex-col gap-1 pl-5">
            {block.map((item, itemIndex) => (
              <li key={itemIndex}>{item}</li>
            ))}
          </ul>
        ) : (
          <p key={index}>{block}</p>
        ),
      )}
    </div>
  );
}
