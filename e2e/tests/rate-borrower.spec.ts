import { test, expect, type Page } from "@playwright/test";

import { t } from "../support/i18n";

/**
 * The business (borrower) tab of /rate: a two-step quiz that shows an
 * ILLUSTRATIVE rate, computed in the browser by lib/rate-quiz.ts, with name
 * and phone on the same screen as the result. The lead is stored only when
 * the visitor sends it, with consent (Decree 13/2023).
 *
 * Spec: backend repo docs/specs/rates/sme-rate-quiz.md.
 */

const panel = (page: Page) => page.locator("#rate-panel-sme");
const choose = (page: Page, name: string) =>
  panel(page).getByRole("button", { name, exact: true }).click();
const heading = (page: Page, key: string) =>
  panel(page).getByRole("heading", { name: t(key) });

/** Both steps require an explicit action before moving on. */
async function answer(
  page: Page,
  {
    amount = "50 tr",
    term = "6 tháng",
    band = t("ratePage.quiz.bandY1_3"),
    industry = t("projectApplication.industries.retailTrade"),
    revenue = "100 tr",
  } = {},
) {
  await expect(heading(page, "ratePage.quiz.q1")).toBeVisible();
  await choose(page, amount);
  await expect(heading(page, "ratePage.quiz.q2")).toBeVisible();
  await choose(page, term);
  await choose(page, t("ratePage.quiz.continue"));
  await panel(page)
    .getByLabel(t("ratePage.quiz.q4"))
    .selectOption({ label: industry });
  await choose(page, band);
  await choose(page, revenue);
  await choose(page, t("ratePage.quiz.seeRate"));
}

const send = (page: Page) =>
  panel(page).getByRole("button", { name: t("ratePage.quiz.send") });

test("keeps the menu and calculator within a narrow mobile viewport", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await page.goto("/rate");
  await expect(heading(page, "ratePage.quiz.q1")).toBeVisible();
  await expect(
    page.getByRole("button", { name: t("common.toggleMenu") }),
  ).toBeInViewport({ ratio: 1 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320,
  );
});

test("opens on the first of two steps, with no contact fields", async ({
  page,
}) => {
  await page.goto("/rate?for=sme");
  await expect(heading(page, "ratePage.quiz.q1")).toBeVisible();
  await expect(
    panel(page).getByText(t("ratePage.quiz.progress", { n: 1, total: 2 })),
  ).toBeVisible();
  await expect(panel(page).getByLabel(t("ratePage.phone"))).toHaveCount(0);
});

test("shows the illustrative rate with name and phone on the same screen", async ({
  page,
}) => {
  await page.goto("/rate?for=sme");
  await answer(page);

  // 14.5% + retail 0.5% − 0.5% (burden 8.3%) = 14.50%/năm = 1,21%/tháng.
  await expect(panel(page).getByText("1,21%")).toBeVisible();
  await expect(panel(page).getByText(/14,50%/)).toBeVisible();
  await expect(
    panel(page).getByText(t("ratePage.quiz.disclaimer")),
  ).toBeVisible();
  await expect(panel(page).getByLabel(t("ratePage.fullName"))).toBeVisible();
  await expect(panel(page).getByLabel(t("ratePage.phone"))).toBeVisible();
  await expect(send(page)).toBeVisible();
});

test("back returns to the previous step", async ({ page }) => {
  await page.goto("/rate?for=sme");
  await choose(page, "80 tr");
  await choose(page, t("ratePage.quiz.continue"));
  await panel(page)
    .getByRole("button", { name: t("ratePage.quiz.back") })
    .click();
  await expect(heading(page, "ratePage.quiz.q1")).toBeVisible();
  await expect(
    panel(page).getByRole("button", { name: "80 tr", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
});

test("a reload resumes on the result", async ({ page }) => {
  await page.goto("/rate?for=sme");
  await answer(page);
  await expect(panel(page).getByText("1,21%")).toBeVisible();
  await page.reload();
  await expect(panel(page).getByText("1,21%")).toBeVisible();
});

test("will not send without a name, a valid phone and consent", async ({
  page,
}) => {
  await page.goto("/rate?for=sme");
  await answer(page);

  let sent = false;
  page.on("request", (r) => {
    if (r.url().includes("/rates/sme/quiz-leads")) sent = true;
  });

  await send(page).click();
  await expect(
    panel(page).getByText(t("ratePage.error.fullName")),
  ).toBeVisible();
  await expect(panel(page).getByText(t("ratePage.error.phone"))).toBeVisible();
  await expect(
    panel(page).getByText(t("ratePage.error.consent")),
  ).toBeVisible();

  await panel(page).getByLabel(t("ratePage.fullName")).fill("Nguyễn Văn Chủ");
  await panel(page).getByLabel(t("ratePage.phone")).fill("1234");
  await panel(page).getByText(t("ratePage.consent")).click();
  await send(page).click();
  await expect(panel(page).getByText(t("ratePage.error.phone"))).toBeVisible();
  expect(sent).toBe(false);
});

test("sends the answers, the rate shown and the ad tracking", async ({
  page,
}) => {
  await page.goto(
    "/rate?for=sme&utm_source=facebook&utm_medium=paid&utm_campaign=sme-test&fbclid=IwE2E",
  );
  await answer(page);
  await panel(page).getByLabel(t("ratePage.fullName")).fill("Nguyễn Văn Chủ");
  await panel(page).getByLabel(t("ratePage.phone")).fill("0901 234 567");
  await panel(page).getByText(t("ratePage.consent")).click();

  const request = page.waitForRequest(
    (r) => r.url().includes("/rates/sme/quiz-leads") && r.method() === "POST",
  );
  await send(page).click();
  const body = (await request).postDataJSON();
  expect(body).toMatchObject({
    requested_amount: 50_000_000,
    tenor_months: 6,
    operating_band: "Y1_3",
    industry: "Retail Trade",
    monthly_revenue: 100_000_000,
    quiz_params_version: "sme-quiz-v1",
    outcome: "QUOTED",
    monthly_rate_pct: 1.21,
    full_name: "Nguyễn Văn Chủ",
    phone: "0901 234 567",
    consent_contact: true,
    tracking: {
      utm_source: "facebook",
      utm_medium: "paid",
      utm_campaign: "sme-test",
      fbclid: "IwE2E",
    },
  });

  await expect(
    panel(page).getByText(t("ratePage.quiz.sentTitle")),
  ).toBeVisible();
  await expect(panel(page).getByLabel(t("ratePage.phone"))).toHaveCount(0);
});

test("a declined result suggests a smaller amount or a longer term", async ({
  page,
}) => {
  await page.goto("/rate?for=sme");
  // 100 tr over 2 months on 100 tr a month: burden 50%, over 30%.
  await answer(page, { amount: "100 tr", term: "2 tháng" });
  await expect(
    panel(page).getByText(t("ratePage.quiz.declinedTitle")),
  ).toBeVisible();
  // Still asks for a phone number.
  await expect(panel(page).getByLabel(t("ratePage.phone"))).toBeVisible();

  // The shortest term that passes is 4 months (burden 25%):
  // 14.5 + retail 0.5 + 0.5 = 15.50%/năm = 1,29%/tháng.
  await panel(page)
    .getByRole("button", {
      name: t("ratePage.quiz.tryTerm", {
        term: t("ratePage.quiz.monthsMany", { n: 4 }),
      }),
    })
    .click();
  await expect(panel(page).getByText("1,29%")).toBeVisible();
});

test("mobile English flow edits funding without losing details or sending a lead", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const en = (key: string) => t("ratePage.quiz." + key, undefined, "en");
  const leads: string[] = [];
  page.on("request", (r) => {
    if (r.url().includes("/rates/sme/quiz-leads")) leads.push(r.url());
  });
  await page.goto("/en/rate");
  await expect(
    panel(page).getByRole("button", { name: en("continue") }),
  ).toBeInViewport({ ratio: 1 });
  await expect(
    panel(page).getByText("50,000,000", { exact: false }),
  ).toBeVisible();
  await choose(page, en("continue"));
  await panel(page).getByLabel(en("q4")).selectOption("Retail Trade");
  await choose(page, en("seeRate"));
  await expect(panel(page).getByText(en("bandRequired"))).toBeVisible();
  await choose(page, en("bandGT_3Y"));
  await panel(page).getByLabel(en("q5")).fill("100000000");
  await choose(page, en("seeRate"));
  await expect(panel(page).getByText("1.25%")).toBeVisible();
  await choose(page, en("edit"));
  await choose(page, "6 months");
  await choose(page, en("continue"));
  await expect(panel(page).getByLabel(en("q5"))).toHaveValue("100,000,000");
  await expect(panel(page).getByLabel(en("q4"))).toHaveValue("Retail Trade");
  await choose(page, en("seeRate"));
  await expect(panel(page).getByText("1.21%")).toBeVisible();
  expect(leads).toHaveLength(0);
});

test("resumes the legacy fifth question on business details in either language", async ({
  page,
}) => {
  await page.addInitScript(() => {
    if (!sessionStorage.getItem("fundlok_rate_quiz_v1"))
      sessionStorage.setItem(
        "fundlok_rate_quiz_v1",
        JSON.stringify({
          step: 4,
          amountVnd: 80000000,
          tenorMonths: 5,
          operatingBand: "Y1_3",
          industry: "Retail Trade",
          revenueDigits: "120000000",
        }),
      );
  });
  await page.goto("/rate");
  await expect(panel(page).getByLabel(t("ratePage.quiz.q5"))).toHaveValue(
    "120.000.000",
  );
  await page.goto("/en/rate");
  await expect(
    panel(page).getByLabel(t("ratePage.quiz.q5", undefined, "en")),
  ).toHaveValue("120,000,000");
  await expect(
    panel(page).getByText(/80,000,000 ₫ over 5 months/),
  ).toBeVisible();
});

test("editing preserves the unsent contact draft only in memory and resets consent", async ({
  page,
}) => {
  await page.goto("/rate");
  await answer(page);
  await expect(panel(page).getByText("100.000.000 ₫")).toBeVisible();
  await expect(
    panel(page).getByText(t("projectApplication.industries.retailTrade")),
  ).toBeVisible();
  const name = panel(page).getByLabel(t("ratePage.fullName"));
  const phone = panel(page).getByLabel(t("ratePage.phone"));
  await name.fill("Nguyễn Văn Chủ");
  await phone.fill("0901234567");
  await panel(page).getByText(t("ratePage.consent")).click();
  await choose(page, t("ratePage.quiz.editDetails"));
  await choose(page, t("ratePage.quiz.seeRate"));
  await expect(name).toHaveValue("Nguyễn Văn Chủ");
  await expect(phone).toHaveValue("0901234567");
  await expect(panel(page).getByRole("checkbox")).not.toBeChecked();
  const stored = await page.evaluate(() =>
    sessionStorage.getItem("fundlok_rate_quiz_v1"),
  );
  expect(stored).not.toContain("0901234567");
  expect(stored).not.toContain("Nguyễn Văn Chủ");
  await choose(page, t("ratePage.quiz.restart"));
  await answer(page);
  await expect(name).toHaveValue("");
  await expect(phone).toHaveValue("");
});
