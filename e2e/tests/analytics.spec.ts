import { test, expect } from "@playwright/test";

import { signInAs } from "../support/auth";
import { t } from "../support/i18n";

// /dashboard/analytics is two different screens. FE-013 made the SME view
// deliberately unlike the investor one — a borrower cares about their own
// repayment progress and grade, not about portfolio allocation — so the most
// valuable assertions here are the ones that would fail if the two ever
// collapsed back into one shared screen.

test.describe("investor analytics", () => {
  test.beforeEach(async ({ context, page }) => {
    await signInAs(context, "investor");
    await page.goto("/dashboard/analytics");
  });

  test("shows the analytics screen with empty state, not sample data", async ({
    page,
  }) => {
    await expect(
      page.getByRole("heading", {
        name: t("dashboard.analytics.title"),
        exact: true,
      }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: t("dashboard.analytics.emptyTitle") }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: t("dashboard.analytics.emptyAction") }),
    ).toHaveAttribute("href", "/dashboard/projects");

    // Nothing invented is on screen: no sample notice, no charts.
    await expect(
      page.getByText(t("dashboard.analytics.mockNotice")),
    ).toHaveCount(0);
    await expect(page.locator("svg.recharts-surface")).toHaveCount(0);
  });

  test("does not show the SME loan view", async ({ page }) => {
    await expect(
      page.getByRole("heading", {
        name: t("dashboard.smeAnalytics.title"),
        exact: true,
      }),
    ).toHaveCount(0);
  });
});

test.describe("SME analytics", () => {
  test.beforeEach(async ({ context, page }) => {
    await signInAs(context, "sme");
    await page.goto("/dashboard/analytics");
  });

  test("shows the loan analytics screen with empty state", async ({ page }) => {
    await expect(
      page.getByRole("heading", {
        name: t("dashboard.smeAnalytics.title"),
        exact: true,
      }),
    ).toBeVisible();
    await expect(
      page.getByText(t("dashboard.analytics.smeEmptyTitle")),
    ).toBeVisible();
  });

  test("does not show the investor portfolio view", async ({ page }) => {
    // The whole point of FE-013: an SME must not be shown capital allocation
    // across other people's projects.
    await expect(
      page.getByText(t("dashboard.analytics.charts.allocationTitle"), {
        exact: true,
      }),
    ).toHaveCount(0);
  });
});
