import { test, expect } from "@playwright/test";

import { signInAs } from "../support/auth";
import { t } from "../support/i18n";

test.describe("investor ledger", () => {
  test.beforeEach(async ({ context, page }) => {
    await signInAs(context, "investor");
    await page.goto("/dashboard/transactions");
  });

  test("shows the investor title and the empty state, not sample data", async ({
    page,
  }) => {
    // exact: the title ("Giao dịch") is also a substring of the empty-state
    // heading ("Chưa có giao dịch nào").
    await expect(
      page.getByRole("heading", {
        name: t("dashboard.transactions.title"),
        exact: true,
      }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", {
        name: t("dashboard.transactions.emptyTitle"),
      }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: t("dashboard.transactions.emptyAction") }),
    ).toHaveAttribute("href", "/dashboard/projects");

    // Nothing invented is on screen: no sample notice, no ledger rows.
    await expect(
      page.getByText(t("dashboard.transactions.mockNotice")),
    ).toHaveCount(0);
    await expect(page.getByRole("row")).toHaveCount(0);
  });
});

test.describe("SME ledger", () => {
  test.beforeEach(async ({ context, page }) => {
    await signInAs(context, "sme");
    await page.goto("/dashboard/transactions");
  });

  test("shows the SME title, not the investor one", async ({ page }) => {
    // The two roles must not share a screen: a borrower has no "money in from
    // returns", they have a disbursement and repayments.
    await expect(
      page.getByRole("heading", { name: t("dashboard.transactions.smeTitle") }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", {
        name: t("dashboard.transactions.title"),
        exact: true,
      }),
    ).toHaveCount(0);
  });
});
