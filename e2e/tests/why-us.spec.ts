import { test, expect } from "@playwright/test";
import { t } from "../support/i18n";

for (const locale of ["en", "vi"] as const) {
  const prefix = locale === "en" ? "/en" : "";
  test(
    "Why FundLok audience links and award gallery in " + locale,
    async ({ page }) => {
      const width = locale === "vi" ? 320 : 1440;
      await page.setViewportSize({ width, height: 840 });
      await page.goto(prefix + "/why-us");
      const main = page.getByRole("main");
      await expect(main.getByRole("heading", { level: 1 })).toContainText(
        t("specialPage.headline", {}, locale),
      );
      await expect(
        main.getByRole("tabpanel").getByRole("link"),
      ).toHaveAttribute("href", prefix + "/rate?for=sme");
      await main.getByRole("tab").first().press("ArrowRight");
      await expect(
        main.getByRole("tabpanel").getByRole("link"),
      ).toHaveAttribute("href", prefix + "/rate?for=investor");
      await expect(
        main.getByText(t("specialPage.investor.body2", {}, locale)),
      ).toBeVisible();
      await main.locator('a[href="#achievements"]').click();
      const gallery = main.locator("#achievements");
      await expect(gallery.getByRole("listitem")).toHaveCount(3);
      await expect(gallery.getByRole("link")).toHaveAttribute(
        "href",
        "/achivements/ibcol-certificate.pdf",
      );
      const images = gallery.getByRole("button");
      await expect(images).toHaveCount(6);
      for (const image of await images.all()) {
        await image.click();
        const dialog = page.getByRole("dialog");
        await expect(dialog).toBeVisible();
        await expect
          .poll(() =>
            dialog
              .getByRole("img")
              .evaluate((img) => (img as HTMLImageElement).naturalWidth),
          )
          .toBeGreaterThan(0);
        await page.keyboard.press("Escape");
        await expect(image).toBeFocused();
      }
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBe(width);
    },
  );
}
