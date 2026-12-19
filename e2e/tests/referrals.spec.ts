import { test, expect, type BrowserContext, type Page } from "@playwright/test";

import { STUB_REFERRED_CUSTOMER } from "../stub-api/referrals";
import { signInAs, useLocale } from "../support/auth";
import { t as translate } from "../support/i18n";

// The referral programme (docs/specs/referrals/ in the backend repo): the
// customer's /dashboard/referrals page, the /r/{code} invitation link, the
// sign-up code, and /admin/referrals. The referral state a customer sees is
// picked with the stub's `stub_referral` cookie (e2e/stub-api/referrals.ts).
// Run in English so the recorded walkthrough reads for everyone.

const t = (key: string, values?: Record<string, string | number>) =>
  translate(key, values, "en");

async function referralState(
  context: BrowserContext,
  state: "agreement" | "code" | "staff" | "paused",
) {
  await context.addCookies([
    { name: "stub_referral", value: state, domain: "127.0.0.1", path: "/" },
  ]);
}

async function openReferrals(page: Page) {
  await page.goto("/dashboard/referrals");
  await expect(
    page.getByRole("heading", { name: t("referrals.title"), level: 1 }),
  ).toBeVisible();
}

test.beforeEach(async ({ context }) => {
  await useLocale(context, "en");
});

test.describe("customer", () => {
  test("the Referrals button opens the page, and codes are not open while the agreement is a draft", async ({
    context,
    page,
  }) => {
    await signInAs(context, "investor");
    await page.goto("/dashboard");
    await page
      .getByRole("link", { name: t("dashboard.sidebar.referrals") })
      .first()
      .click();
    await expect(page).toHaveURL(/\/dashboard\/referrals$/);
    await expect(page.getByText(t("referrals.notOpen.title"))).toBeVisible();
    // The draft agreement is never offered for acceptance.
    await expect(
      page.getByRole("button", { name: t("referrals.agreement.accept") }),
    ).toHaveCount(0);
  });

  test("accepting the agreement shows the code, link and QR", async ({
    context,
    page,
  }) => {
    await signInAs(context, "investor");
    await referralState(context, "agreement");
    await openReferrals(page);

    const accept = page.getByRole("button", {
      name: t("referrals.agreement.accept"),
    });
    await expect(page.getByText("FundLok Referral Agreement")).toBeVisible();
    await expect(accept).toBeDisabled();
    await page.getByLabel(t("referrals.agreement.checkbox")).check();
    await accept.click();

    await expect(page.getByText("7K3M9Q2P", { exact: true })).toBeVisible();
    await expect(page.getByText(/\/r\/7K3M9Q2P$/)).toBeVisible();
    await expect(page.getByText(t("referrals.code.qrHint"))).toBeVisible();
  });

  test("a paid statement shows the tax withheld and what was received", async ({
    context,
    page,
  }) => {
    await signInAs(context, "investor");
    await referralState(context, "code");
    await openReferrals(page);

    await expect(
      page.getByText(t("referrals.payout.channelBank")),
    ).toBeVisible();
    const paid = page.getByRole("row").filter({ hasText: "11/2026" });
    await paid.scrollIntoViewIfNeeded();
    await expect(paid).toContainText(t("referrals.statements.status.PAID"));
    await expect(paid).toContainText(/200[.,]000/);
    await expect(paid).toContainText(/1[.,]800[.,]000/);
    const draft = page.getByRole("row").filter({ hasText: "12/2026" });
    await expect(draft).toContainText(t("referrals.statements.status.DRAFT"));
  });

  test("past statements and balance remain visible when codes are off", async ({
    context,
    page,
  }) => {
    await signInAs(context, "investor");
    await referralState(context, "code");
    await page.route("**/api/referrals/me", async (route) => {
      const response = await route.fetch();
      await route.fulfill({
        response,
        json: {
          ...(await response.json()),
          eligible: false,
          code: null,
          link_path: null,
        },
      });
    });
    await openReferrals(page);
    await expect(page.getByText(t("referrals.notOpen.title"))).toBeVisible();
    await expect(
      page.getByText(t("referrals.payout.channelBank")),
    ).toBeVisible();
    await expect(
      page.getByRole("row").filter({ hasText: "11/2026" }),
    ).toContainText(/1[.,]800[.,]000/);
  });

  test("a customer adds who referred them, and confirms before switching", async ({
    context,
    page,
  }) => {
    await signInAs(context, "sme");
    await openReferrals(page);
    const input = page.getByLabel(t("referrals.referrer.codeLabel"));

    await input.fill("BADCODE1");
    await page
      .getByRole("button", { name: t("referrals.referrer.add") })
      .click();
    await expect(
      page.getByText(t("referrals.errors.CODE_INVALID")).first(),
    ).toBeVisible();

    await input.fill("NA7Q2K9P");
    await page
      .getByRole("button", { name: t("referrals.referrer.add") })
      .click();
    await expect(
      page.getByText(
        t("referrals.referrer.referredBy", { name: "Nguyễn *** A" }),
      ),
    ).toBeVisible();

    await page
      .getByRole("button", { name: t("referrals.referrer.changeCode") })
      .click();
    await input.fill("PD4M8X2Q");
    await page
      .getByRole("button", { name: t("referrals.referrer.change") })
      .click();
    const dialog = page.getByRole("alertdialog", {
      name: t("referrals.capture.switchTitle"),
    });
    await expect(dialog).toContainText("Nguyễn *** A");
    await dialog
      .getByRole("button", { name: t("referrals.capture.switchConfirm") })
      .click();
    await expect(
      page.getByText(
        t("referrals.referrer.referredBy", { name: "Phạm *** D" }),
        {
          exact: true,
        },
      ),
    ).toBeVisible();
    await expect(dialog).toBeHidden();
  });

  test("once locked by a first disbursement, the referrer cannot change", async ({
    context,
    page,
  }) => {
    await signInAs(context, "sme");
    await context.addCookies([
      {
        name: "stub_referrer",
        value: "locked",
        domain: "127.0.0.1",
        path: "/",
      },
    ]);
    await openReferrals(page);
    await expect(page.getByText(/Lê \*\*\* C/)).toBeVisible();
    await expect(
      page.getByLabel(t("referrals.referrer.codeLabel")),
    ).toHaveCount(0);
  });
});

test.describe("invitation link", () => {
  test("a visitor who opens a link lands on sign-up with the code filled in", async ({
    page,
  }) => {
    await page.goto("/r/NA7Q2K9P");
    await expect(page).toHaveURL(/\/login\?mode=register/);
    await expect(
      page.getByText(
        t("auth.register.referralCodeFromLink", { code: "NA7Q2K9P" }),
      ),
    ).toBeVisible();
  });

  test("a signed-out invitation needs confirmation before attribution", async ({
    context,
    page,
  }) => {
    await page.goto("/r/NA7Q2K9P");
    await expect(page).toHaveURL(/login[?]mode=register/);
    await signInAs(context, "investor");
    await page.goto("/dashboard/referrals");
    const dialog = page.getByRole("alertdialog");
    await expect(dialog).toContainText("investor@e2e.test");
    await dialog
      .getByRole("button", { name: t("referrals.capture.applyConfirm") })
      .click();
    await expect(
      page.getByText(t("referrals.capture.addedTitle")).first(),
    ).toBeVisible();
  });

  test("a sign-up code waits for its owner on a shared browser", async ({
    context,
    page,
  }) => {
    await page.route("**/api/auth/register", (route) =>
      route.fulfill({ status: 201, json: { message: "OK" } }),
    );
    await page.goto("/login?mode=register");
    await page.locator("#fullName").fill("Investor Test");
    await page.locator("#email").fill("Investor@e2e.test");
    await page.locator("#phone").fill("0912345678");
    await page.locator("#password").fill("Test-Registration-87!");
    await page.locator("#confirmPassword").fill("Test-Registration-87!");
    await page.locator("#referralCode").fill("NA7Q2K9P");
    await page
      .getByRole("button", { name: t("auth.register.submit"), exact: true })
      .click();
    await page.waitForFunction(() =>
      localStorage.getItem("fundlok_referral_code")?.includes("owner"),
    );
    const writes: string[] = [];
    page.on("request", (req) => {
      if (
        req.method() === "PUT" &&
        req.url().endsWith("/referrals/me/referrer")
      )
        writes.push(req.postDataJSON().code);
    });
    await signInAs(context, "sme");
    await openReferrals(page);
    await expect(
      page.getByLabel(t("referrals.referrer.codeLabel")),
    ).toBeVisible();
    expect(writes).toEqual([]);
    await signInAs(context, "investor");
    await openReferrals(page);
    await expect(
      page.getByText(t("referrals.capture.addedTitle")).first(),
    ).toBeVisible();
    expect(writes).toEqual(["NA7Q2K9P"]);
  });

  test("a signed-in customer who opens a link gets the code on their account", async ({
    context,
    page,
  }) => {
    await signInAs(context, "sme");
    await page.goto("/r/NA7Q2K9P");
    await expect(page).toHaveURL(/\/dashboard\/referrals$/);
    await expect(
      page.getByText(t("referrals.capture.addedTitle")).first(),
    ).toBeVisible();
    await expect(
      page.getByText(
        t("referrals.referrer.referredBy", { name: "Nguyễn *** A" }),
      ),
    ).toBeVisible();
  });
});

test.describe("admin", () => {
  const S = "admin.referrals.statements";

  test("a changed account allows carry but hides payment instructions", async ({
    context,
    page,
  }) => {
    await signInAs(context, "systemAdmin");
    await page.route("**/api/admin/referrals/statements?*", async (route) => {
      const response = await route.fetch();
      const [row] = await response.json();
      await route.fulfill({
        response,
        json: [
          {
            ...row,
            status: "APPROVED",
            payable: false,
            blocker: "ACCOUNT_CHANGED",
          },
        ],
      });
    });
    await page.goto("/admin/referrals");
    await page
      .getByRole("button", {
        name: t(`${S}.openRow`, { name: "Nguyễn Văn An" }),
      })
      .click();
    const sheet = page.getByRole("dialog");
    await expect(sheet).toContainText(t(`${S}.blocker.ACCOUNT_CHANGED`));
    await expect(
      sheet.getByRole("button", { name: t(`${S}.actions.carry`) }),
    ).toBeEnabled();
    await expect(sheet.getByLabel(t(`${S}.payout.evidence`))).toHaveCount(0);
    await expect(sheet.getByText(t(`${S}.payout.hintBank`))).toHaveCount(0);
  });

  test("a system admin approves a statement and records the payment", async ({
    context,
    page,
  }) => {
    await signInAs(context, "systemAdmin");
    await page.goto("/admin/referrals");
    await expect(
      page.getByRole("heading", { name: t("admin.referrals.title") }),
    ).toBeVisible();

    await page
      .getByRole("button", {
        name: t(`${S}.openRow`, { name: "Nguyễn Văn An" }),
      })
      .click();
    const sheet = page.getByRole("dialog");
    await expect(sheet).toContainText(t(`${S}.lines.title`));
    await sheet
      .getByRole("button", { name: t(`${S}.actions.approve`) })
      .click();
    await page
      .getByRole("alertdialog")
      .getByRole("button", { name: t(`${S}.actions.approve`) })
      .click();
    await expect(sheet).toContainText(t(`${S}.status.APPROVED`));

    await sheet.getByLabel(t(`${S}.payout.evidence`)).setInputFiles({
      name: "transfer.png",
      mimeType: "image/png",
      buffer: Buffer.from("stub"),
    });
    await expect(
      sheet.getByText(t(`${S}.payout.uploaded`, { name: "transfer.png" })),
    ).toBeVisible();
    const submit = sheet.getByRole("button", { name: t(`${S}.payout.submit`) });
    await page.route(
      "**/api/admin/referrals/evidence",
      async (route) => {
        await expect(submit).toBeDisabled();
        await route.fulfill({ status: 422, json: { detail: "Invalid proof" } });
      },
      { times: 1 },
    );
    const input = sheet.getByLabel(t(`${S}.payout.evidence`));
    const proof = {
      name: "replacement.png",
      mimeType: "image/png",
      buffer: Buffer.from("stub"),
    };
    await input.setInputFiles(proof);
    await expect(
      page.getByText(t(`${S}.payout.uploadFailed`)).first(),
    ).toBeVisible();
    await expect(submit).toBeDisabled();
    await input.setInputFiles(proof);
    await expect(
      sheet.getByText(t(`${S}.payout.uploaded`, { name: proof.name })),
    ).toBeVisible();
    await sheet.getByRole("button", { name: t(`${S}.payout.submit`) }).click();
    await page
      .getByRole("alertdialog")
      .getByRole("button", { name: t(`${S}.payout.submit`) })
      .click();
    await expect(sheet).toContainText(t(`${S}.status.PAID`));
    await expect(page.getByText(/1[.,]125[.,]000/).first()).toBeVisible();
  });

  test("a regular admin can look a customer up but change nothing", async ({
    context,
    page,
  }) => {
    await signInAs(context, "admin");
    await page.goto("/admin/referrals");
    await expect(
      page.getByRole("tab", { name: t("admin.referrals.tabs.staff") }),
    ).toHaveCount(0);

    await page
      .getByRole("button", {
        name: t(`${S}.openRow`, { name: "Nguyễn Văn An" }),
      })
      .click();
    await expect(
      page.getByRole("dialog").getByRole("button", {
        name: t(`${S}.actions.approve`),
      }),
    ).toHaveCount(0);
    await page.keyboard.press("Escape");

    await page
      .getByRole("tab", { name: t("admin.referrals.tabs.attribution") })
      .click();
    await page
      .getByLabel(t("admin.referrals.attribution.userId"))
      .fill(STUB_REFERRED_CUSTOMER);
    await page
      .getByRole("button", { name: t("admin.referrals.attribution.lookUp") })
      .click();
    await expect(
      page.getByRole("heading", {
        name: t("admin.referrals.attribution.changesTitle"),
      }),
    ).toBeVisible();
    await expect(
      page.getByText(t("admin.referrals.attribution.correctionsOff")),
    ).toBeVisible();
  });

  test("customer codes cannot be switched on while the agreement is a draft", async ({
    context,
    page,
  }) => {
    await signInAs(context, "systemAdmin");
    await page.goto("/admin/referrals?tab=settings");
    await page.getByLabel(t("admin.referrals.settings.codesEnabled")).click();
    await page
      .getByRole("button", { name: t("admin.referrals.settings.save") })
      .click();
    await page
      .getByRole("alertdialog")
      .getByRole("button", { name: t("admin.referrals.settings.save") })
      .click();
    await expect(
      page.getByText(t("admin.referrals.errors.AGREEMENT_NOT_FINAL")).first(),
    ).toBeVisible();
  });

  test("failed payroll revalidation prevents downloading the old preview", async ({
    context,
    page,
  }) => {
    await signInAs(context, "systemAdmin");
    await page.goto("/admin/referrals?tab=reports");
    await page
      .getByRole("button", { name: t("admin.referrals.reports.loadPayroll") })
      .click();
    await expect(page.getByText("079200001234")).toBeVisible();
    const download = page.getByRole("button", {
      name: t("admin.referrals.reports.downloadCsv"),
    });
    await page.route(
      "**/api/admin/referrals/payroll-export?*",
      async (route) => {
        await expect(download).toBeDisabled();
        await route.fulfill({ status: 503, json: { detail: "Unavailable" } });
      },
    );
    const files: string[] = [];
    page.on("download", (file) => files.push(file.suggestedFilename()));
    await download.click();
    await expect(download).toHaveCount(0);
    await expect(page.getByText("079200001234")).toHaveCount(0);
    expect(files).toEqual([]);
  });

  test("the guardrail report warns, and the payroll export downloads", async ({
    context,
    page,
  }) => {
    await signInAs(context, "systemAdmin");
    await page.goto("/admin/referrals?tab=reports");
    await expect(
      page.getByText(t("admin.referrals.reports.aboveGuardrail")),
    ).toBeVisible();
    await page
      .getByRole("button", { name: t("admin.referrals.reports.loadPayroll") })
      .click();
    await expect(page.getByText("079200001234")).toBeVisible();
    const download = page.waitForEvent("download");
    await page
      .getByRole("button", { name: t("admin.referrals.reports.downloadCsv") })
      .click();
    expect((await download).suggestedFilename()).toMatch(
      /^referral-payroll-\d{4}-\d{2}\.csv$/,
    );
  });
});
