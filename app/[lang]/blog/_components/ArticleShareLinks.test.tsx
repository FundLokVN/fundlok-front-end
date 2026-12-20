import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { SITE_URL } from "@/lib/site";
import { ArticleShareLinks } from "./ArticleShareLinks";

it.each([
  ["vi", "Chia sẻ qua", "/blog/example"],
  ["en", "Share on", "/en/blog/example"],
] as const)(
  "shares the %s article through each platform",
  (locale, label, path) => {
    render(<ArticleShareLinks slug="example" locale={locale} />);
    for (const [name, host, param] of [
      ["Facebook", "www.facebook.com", "u"],
      ["LinkedIn", "www.linkedin.com", "url"],
      ["X", "twitter.com", "url"],
      ["Telegram", "t.me", "url"],
    ]) {
      const link = screen.getByRole("link", { name: `${label} ${name}` });
      const url = new URL(link.getAttribute("href")!);
      expect(url.hostname).toBe(host);
      expect(url.searchParams.get(param)).toBe(new URL(path, SITE_URL).href);
      expect(link).toHaveAttribute("target", "_blank");
    }
  },
);
