import { test, expect } from "@playwright/test";
import { t } from "../support/i18n";

for (const locale of ["vi", "en"] as const) {
  for (const mobile of [true, false]) {
    test(
      "hero rate links on " + (mobile ? "phone" : "laptop") + " in " + locale,
      async ({ page }) => {
        await page.setViewportSize(
          mobile ? { width: 375, height: 812 } : { width: 1366, height: 768 },
        );
        const prefix = locale === "en" ? "/en" : "";
        const label = (key: string) => t("mockup." + key, {}, locale);
        const hero = page.locator("#hero");
        const button = (key: string) =>
          hero.getByRole("button", { name: label(key), exact: true });
        const link = (key: string) =>
          hero.getByRole("link", { name: label(key), exact: true });
        for (const investor of [false, true]) {
          await page.goto(prefix + "/");
          const action = investor ? "estimateYield" : "estimateRate";
          const calculate = investor ? "calculateInvNew" : "calculateSmeNew";
          const audience = investor ? "investor" : "sme";
          if (investor)
            await button(mobile ? "invShort" : "investorPortal").click();
          await expect(link(action)).toHaveCount(0);
          await hero.getByRole("slider").first().press("ArrowRight");
          await hero
            .getByRole("slider")
            .nth(1)
            .press(investor ? "End" : "ArrowRight");
          if (!investor)
            await hero.getByRole("slider").nth(2).press("ArrowLeft");
          await button(calculate).click();
          await expect(hero.getByRole("status")).toHaveText(
            label(investor ? "investorCallback" : "smeCallback"),
          );
          await expect(link(action)).toHaveAttribute(
            "href",
            prefix + "/rate?for=" + audience + "&from=hero",
          );
          await button("adjustShort").click();
          await expect(link(action)).toHaveCount(0);
          await button(calculate).click();
          await link(action).click();
          await expect(page.locator("#rate-tab-" + audience)).toHaveAttribute(
            "aria-selected",
            "true",
          );
          const panel = page.locator("#rate-panel-" + audience);
          const amount = panel.locator('input[inputmode="numeric"]');
          if (investor) {
            await panel.getByRole("checkbox").first().click();
            await panel
              .getByRole("button", {
                name: t("ratePage.investor.gateContinue", {}, locale),
              })
              .click();
            await expect(amount).toHaveValue(/80[.,]000[.,]000/);
            for (const name of [
              t("ratePage.investor.monthsShort", { count: 6 }, locale),
              t("ratePage.investor.tier.growth", {}, locale),
            ]) {
              await expect(
                panel.getByRole("radio", { name, exact: true }),
              ).toBeChecked();
            }
            await expect(panel.getByRole("checkbox")).not.toBeChecked();
          } else {
            await expect(panel).toContainText(
              /80[.,]000[.,]000 ₫.*5 (tháng|months)/,
            );
            await expect(amount).toHaveValue(/550[.,]000[.,]000/);
          }
        }
      },
    );
  }
}
