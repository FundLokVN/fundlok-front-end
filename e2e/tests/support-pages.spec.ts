import { test, expect } from "@playwright/test";
import { t } from "../support/i18n";
import { STUB_BLOG_POSTS } from "../stub-api/fixtures";

for (const locale of ["vi", "en"] as const) {
  const prefix = locale === "vi" ? "" : "/en";
  const text = (key: string) => t(key, {}, locale);
  const width = locale === "vi" ? 320 : 1280;
  test.describe("Public resources " + locale, () => {
    test.use({ viewport: { width, height: 840 } });
    test("FAQ search covers answers, accents and empty results", async ({
      page,
    }) => {
      await page.goto(prefix + "/faq");
      const main = page.getByRole("main");
      const input = main.getByRole("searchbox");
      const items = main.locator("details");
      const total = await items.count();
      expect(total).toBeGreaterThan(0);
      await input.fill(locale === "vi" ? "dau tu" : "investor");
      await expect(main.locator("#faq-investor")).toBeVisible();
      await expect.poll(() => items.count()).toBeLessThan(total);
      await input.fill(locale === "vi" ? "GTGT" : "VAT");
      await expect(main.getByText(text("faqPage.msme.q2"))).toBeVisible();
      await main.getByText(text("faqPage.msme.q2")).click();
      await expect(main.getByText(text("faqPage.msme.a2"))).toBeVisible();
      await input.fill("nomatch-9999");
      await expect(items).toHaveCount(0);
      await main
        .getByRole("button", { name: text("faqPage.clear") })
        .last()
        .click();
      await expect(input).toBeFocused();
      await expect(items).toHaveCount(total);
      await main.locator('a[href="#faq-msme"]').click();
      await expect(page).toHaveURL(/#faq-msme$/);
      await expect(main.locator("aside a")).toHaveAttribute(
        "href",
        prefix + "/contact",
      );
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBe(width);
    });
    test("contact retains a linked purpose and sends the entered fields", async ({
      page,
    }) => {
      await page.route("**/api/contact", (route) =>
        route.fulfill({ json: { status: "ok", message: "ok" } }),
      );
      await page.goto(prefix + "/contact?purpose=partnership");
      const main = page.getByRole("main");
      await expect(main.getByRole("combobox")).toContainText(
        text("contactPage.form.purposes.partnership"),
      );
      await expect(
        main.locator('address a[href="mailto:support@fundlok.com"]'),
      ).toBeVisible();
      await expect(main.locator('section a[href$="/faq"]')).toHaveAttribute(
        "href",
        prefix + "/faq",
      );
      const fields = {
        name: "Demo User",
        email: "test@example.org",
        subject: "Partner inquiry",
        message: "Testing the local form.",
      };
      for (const [key, value] of Object.entries(fields)) {
        await main
          .locator("form")
          .getByLabel(text("contactPage.form." + key + "Placeholder"), {
            exact: true,
          })
          .fill(value);
      }
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBe(width);
      const request = page.waitForRequest(
        (r) => r.method() === "POST" && r.url().endsWith("/api/contact"),
      );
      await main
        .getByRole("button", { name: text("contactPage.form.sendMessage") })
        .click();
      expect((await request).postDataJSON()).toMatchObject({
        ...fields,
        purpose: "partnership",
      });
      await expect(main.locator('input[name="email"]')).toHaveValue("");
    });
    test("blog features the newest post without a cover", async ({ page }) => {
      await page.goto(prefix + "/blog");
      const first = page.getByRole("article").first();
      await expect(first.getByText(text("blog.latest"))).toBeVisible();
      await expect(first.getByRole("link")).toHaveAttribute(
        "href",
        prefix + "/blog/" + STUB_BLOG_POSTS[0].slug,
      );
      await expect(first.locator("img")).toHaveAttribute(
        "src",
        "/images/rate-storefront.svg",
      );
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBe(width);
    });
  });
}
