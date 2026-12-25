import { expect, test } from "@playwright/test";
import { accountReference } from "../../lib/admin-assistant";
import { STUB_USERS } from "../stub-api/fixtures";
import { signInAs } from "../support/auth";
import { t } from "../support/i18n";
import { settle } from "../support/ui";

const budget = {
  month: "2026-12",
  budget_usd: 100,
  spent_usd: 1,
  remaining_usd: 99,
  percent_used: 1,
  state: "ok",
  resets_at: "2027-01-01T00:00:00Z",
  as_of: "2026-12-24T00:00:00Z",
};
const investor = STUB_USERS.investor;
const reference = accountReference(investor.id);
const answer = {
  answer_markdown: `Tài khoản ${reference} chưa đầu tư được: CCCD đang chờ duyệt.`,
  highlights: [],
  chart: null,
  proposals: [],
  links: [{ label: "Duyệt KYC", href: "/admin/kyc-reviews" }],
  sources: [{ tool: "get_attached_account", as_of: budget.as_of }],
  unverified_numbers: [],
  partial: false,
  model: "claude-opus-5-5",
  cost_usd: 0.02,
  budget,
};

for (const { name, viewport } of [
  { name: "desktop", viewport: { width: 1280, height: 800 } },
  { name: "phone", viewport: { width: 375, height: 812 } },
]) {
  test(`an admin asks Ask FundLok about one account (${name})`, async ({
    context,
    page,
  }) => {
    await page.setViewportSize(viewport);
    await signInAs(context, "admin");
    await page.route("**/api/admin/assistant?*", (route) =>
      route.fulfill({
        json: {
          enabled: true,
          suggestions: [],
          models: [],
          budget,
          account_questions: true,
        },
      }),
    );
    const sent: string[] = [];
    await page.route("**/api/admin/assistant/messages", (route) => {
      sent.push(route.request().postData() ?? "");
      return route.fulfill({
        contentType: "text/event-stream",
        body: `event: final\ndata: ${JSON.stringify(answer)}\n\n`,
      });
    });

    await page.goto("/admin/users");
    await page
      .getByRole("button", {
        name: t("admin.userPreview.openRow").replace(
          "{name}",
          investor.full_name,
        ),
      })
      .click();
    const ask = page.getByRole("button", {
      name: t("admin.assistant.account.ask"),
    });
    await ask.scrollIntoViewIfNeeded();
    await settle(page);
    await test.info().attach("entry", { body: await page.screenshot() });
    await ask.click();

    const panel = page.getByRole("dialog", {
      name: t("admin.assistant.title"),
    });
    const remove = panel.getByRole("button", {
      name: t("admin.assistant.account.remove", { name: investor.full_name }),
    });
    await expect(remove).toBeVisible();
    await expect(remove).toBeInViewport({ ratio: 1 });
    await expect(panel.getByText(reference, { exact: true })).toBeVisible();
    await test.info().attach("chip", { body: await page.screenshot() });

    await panel
      .getByRole("button", {
        name: t("admin.assistant.account.questions.invest"),
      })
      .click();
    await expect(panel.getByText(answer.answer_markdown)).toBeVisible();
    await test.info().attach("answer", { body: await page.screenshot() });

    await remove.click();
    await expect(remove).toBeHidden();
    await panel.getByRole("textbox").fill("Có bao nhiêu nhà đầu tư?");
    await panel.getByRole("textbox").press("Enter");
    await expect.poll(() => sent.length).toBe(2);

    // The id goes with the first question only; the name never does.
    expect(JSON.parse(sent[0])).toMatchObject({ account_id: investor.id });
    expect(JSON.parse(sent[1])).not.toHaveProperty("account_id");
    expect(sent.join()).not.toContain(investor.full_name);

    // Closing goes back to the user panel, still open underneath.
    await page.keyboard.press("Escape");
    await expect(panel).toBeHidden();
    await expect(ask).toBeFocused();
  });
}
