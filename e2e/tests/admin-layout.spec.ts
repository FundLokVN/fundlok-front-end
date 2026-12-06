import { expect, test } from "@playwright/test";
import { signInAs } from "../support/auth";
import { t } from "../support/i18n";

test("the overview, transactions, and rates fit a narrow admin viewport", async ({
  context,
  page,
}) => {
  test.setTimeout(60_000);
  await signInAs(context, "systemAdmin");
  await page.setViewportSize({ width: 320, height: 760 });

  for (const [path, title] of [
    ["/admin", "admin.title"],
    ["/admin/transactions", "admin.transactions.title"],
    ["/admin/rates", "admin.ratesPage.title"],
  ]) {
    await page.goto(path, { waitUntil: "domcontentloaded" });
    const heading = page.getByRole("heading", { name: t(title), level: 1 });
    await expect(heading).toBeVisible();
    const tabs = page.getByRole("tab");
    for (const tab of await tabs.all()) {
      await expect(tab).toBeInViewport({ ratio: 1 });
    }
    await expect
      .poll(() =>
        heading.evaluate((element) => {
          const scroller = element.closest(".overflow-y-auto");
          if (!scroller) throw new Error("Admin scroll container missing");
          return scroller.scrollWidth - scroller.clientWidth;
        }),
      )
      .toBeLessThanOrEqual(1);
  }
});

test("the admin menu is consistent on tablet and desktop", async ({
  context,
  page,
}) => {
  await signInAs(context, "admin");
  await page.setViewportSize({ width: 800, height: 760 });
  await page.goto("/admin/projects");
  await expect(
    page.getByRole("heading", {
      name: t("admin.projectsPage.title"),
      level: 1,
    }),
  ).toBeVisible();

  const menu = page.getByRole("button", { name: t("common.toggleMenu") });
  const navigation = page.getByRole("navigation", {
    name: t("header.navigationMenu"),
  });
  await menu.click();
  await expect(page.getByRole("dialog")).toBeVisible();
  const projects = navigation.getByRole("link", {
    name: t("admin.sidebar.projects"),
    exact: true,
  });
  await expect(projects).toHaveAttribute("aria-current", "page");
  await expect(
    navigation.getByRole("link", { name: t("admin.sidebar.systemSettings") }),
  ).toHaveCount(0);
  await navigation
    .getByRole("link", { name: t("admin.sidebar.email") })
    .click();
  await expect(page).toHaveURL(/\/admin\/email$/);
  await expect(navigation).toBeHidden();

  await page.setViewportSize({ width: 1280, height: 800 });
  await expect(menu).toBeHidden();
  await expect(
    navigation.getByRole("link", { name: t("admin.sidebar.email") }),
  ).toHaveAttribute("aria-current", "page");
  const skip = page.getByRole("link", {
    name: t("admin.sidebar.skipToContent"),
  });
  await skip.focus();
  await skip.press("Enter");
  await expect(page.locator("#admin-content")).toBeFocused();
});
