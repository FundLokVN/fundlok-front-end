import en from "./en.json";
import vi from "./vi.json";

/** Translation mock that validates both dictionaries and returns the selected text. */
export function testTranslator(locale: "en" | "vi" = "en") {
  return (key: string, values?: Record<string, string | number>) => {
    const lookup = (dictionary: typeof en) =>
      key
        .split(".")
        .reduce<unknown>(
          (node, segment) =>
            node && typeof node === "object"
              ? (node as Record<string, unknown>)[segment]
              : undefined,
          dictionary,
        );
    const english = lookup(en);
    const vietnamese = lookup(vi);
    if (typeof english !== "string" || typeof vietnamese !== "string") {
      throw new Error(`Missing translation: ${key}`);
    }
    return (locale === "en" ? english : vietnamese).replace(
      /\{(\w+)\}/g,
      (placeholder, name: string) => String(values?.[name] ?? placeholder),
    );
  };
}
