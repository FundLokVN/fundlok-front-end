import { describe, expect, it, vi } from "vitest";

import type { PublicBlogPostSummary } from "@/lib/blog/types";

vi.mock("@/lib/server/blog-api", () => ({ listPublishedPosts: vi.fn() }));

const { pickArticles } = await import("./UsefulArticles");

const posts = ["a", "b", "c", "d"].map(
  (slug) => ({ slug }) as PublicBlogPostSummary,
);
const slugs = (first: string[]) =>
  pickArticles(posts, first).map((post) => post.slug);

describe("pickArticles", () => {
  it("shows the newest three by default", () => {
    expect(slugs([])).toEqual(["a", "b", "c"]);
  });

  it("puts the chosen posts first, skipping any no longer published", () => {
    expect(slugs(["d", "gone", "b"])).toEqual(["d", "b", "a"]);
  });
});
