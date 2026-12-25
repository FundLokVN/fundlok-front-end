import { expect, test, type Page, type Route } from "@playwright/test";
import { accountReference } from "../../lib/admin-assistant";
import { STUB_USERS } from "../stub-api/fixtures";
import { signInAs } from "../support/auth";
import { t } from "../support/i18n";
import { settle } from "../support/ui";

// Ask FundLok's action cards, end to end in the browser: what the card shows,
// the request Confirm sends, and how a refusal reads. The backend's own checks
// are in its tests/admin/test_assistant_cards.py.
const investor = STUB_USERS.investor;
const reference = accountReference(investor.id);
const POST_ID = "0b0f6f3e-6c1c-4c55-8d3f-6c0f1a2b3c4d";
const CARD_ID = "0c5e0b52-8b0e-4e55-9c3e-0d9a2f1c7b11";
const card = (key: string, values?: Record<string, string | number>) =>
  t(`admin.assistant.proposal.${key}`, values);

const budget = {
  month: "2026-12",
  budget_usd: 100,
  spent_usd: 1,
  remaining_usd: 99,
  percent_used: 1,
  state: "ok",
  resets_at: "2027-01-01T00:00:00Z",
  as_of: "2026-12-25T00:00:00Z",
};

const callCard = {
  kind: "call_log",
  target: { type: "USER", id: investor.id, ref: reference },
  preview: {
    last_call: { outcome: "NO_ANSWER", called_at: "2026-12-20T03:00:00Z" },
    calls: 2,
    outcome: "CALL_BACK",
    reversible: false,
  },
  confirm: {
    method: "POST",
    path: `/admin/users/${investor.id}/calls`,
    body: { outcome: "CALL_BACK" },
  },
};
const postPreview = {
  title: "Vốn lưu động cho doanh nghiệp nhỏ: năm điều cần biết trước khi vay",
  slug: "von-luu-dong-cho-doanh-nghiep-nho",
  locale: "vi",
  url: "https://www.example.com/blog/von-luu-dong-cho-doanh-nghiep-nho",
  reversible: true,
};
const publishCard = {
  kind: "blog_publish",
  target: { type: "BLOG_POST", id: POST_ID, ref: null },
  preview: { ...postPreview, published_before: false },
  confirm: { method: "POST", path: "", body: { version: 4 } },
};
const unpublishCard = {
  kind: "blog_unpublish",
  target: { type: "BLOG_POST", id: POST_ID, ref: null },
  preview: {
    ...postPreview,
    views: 1234,
    clicks: 56,
    impressions: 7890,
    window_days: 28,
    search_data_through: "2026-12-22",
  },
  confirm: { method: "POST", path: "", body: { version: 4 } },
};
const savedPost = {
  id: POST_ID,
  slug: postPreview.slug,
  title: postPreview.title,
  excerpt: "Vốn lưu động là gì và khi nào nên dùng.",
  status: "draft",
  cover_image_url: null,
  cover_alt: null,
  published_at: null,
  updated_at: budget.as_of,
  created_at: budget.as_of,
  reading_minutes: 1,
  view_count: 0,
  locale: "vi",
  seo_title: null,
  content: {
    type: "doc",
    content: [
      { type: "paragraph", content: [{ type: "text", text: "Mở đầu." }] },
    ],
  },
  version: 4,
  author_id: null,
  updated_by: null,
  focus_keyword: "vốn lưu động",
  secondary_keywords: [],
};

/** Every answer carries `proposal`; returns the questions as they were sent. */
async function assistantAnswers(page: Page, proposal: object) {
  const asked: string[] = [];
  await page.route("**/api/admin/assistant?*", (route) =>
    route.fulfill({
      json: {
        enabled: true,
        suggestions: [],
        models: [],
        budget,
        account_questions: true,
        action_cards: ["call_log", "blog_publish", "blog_unpublish"],
      },
    }),
  );
  await page.route("**/api/admin/assistant/messages", (route) => {
    asked.push(route.request().postData() ?? "");
    const answer = {
      answer_markdown: "Thẻ đã sẵn sàng.",
      highlights: [],
      chart: null,
      proposals: [
        {
          id: CARD_ID,
          title: "",
          summary: "",
          expires_at: new Date(Date.now() + 30 * 60_000).toISOString(),
          ...proposal,
        },
      ],
      links: [],
      sources: [],
      unverified_numbers: [],
      partial: false,
      model: "claude-opus-5-5",
      cost_usd: 0.02,
      budget,
    };
    return route.fulfill({
      contentType: "text/event-stream",
      body: `event: final\ndata: ${JSON.stringify(answer)}\n\n`,
    });
  });
  return asked;
}

const panelOf = (page: Page) =>
  page.getByRole("dialog", { name: t("admin.assistant.title") });

async function shot(page: Page, name: string) {
  await settle(page);
  await test.info().attach(name, { body: await page.screenshot() });
}

/** Opens the panel about the investor and asks to log a call back. */
async function askForACallBack(page: Page) {
  await page.goto("/admin/users");
  await page
    .getByRole("button", {
      name: t("admin.userPreview.openRow", { name: investor.full_name }),
    })
    .click();
  await page
    .getByRole("button", { name: t("admin.assistant.account.ask") })
    .click();
  await panelOf(page)
    .getByRole("button", {
      name: t("admin.assistant.account.questions.callBack"),
    })
    .click();
}

const refuse = (code: string) => (route: Route) =>
  route.fulfill({
    status: 409,
    headers: { "x-error-code": code },
    json: { detail: "Refused." },
  });

for (const { name, viewport } of [
  { name: "desktop", viewport: { width: 1280, height: 900 } },
  { name: "phone", viewport: { width: 375, height: 812 } },
]) {
  test.describe(`Ask FundLok's cards (${name})`, () => {
    test.beforeEach(async ({ context, page }) => {
      await page.setViewportSize(viewport);
      await signInAs(context, "admin");
    });

    test("logs a call with the note typed on the card", async ({ page }) => {
      const asked = await assistantAnswers(page, callCard);
      const logged: { body: unknown; card: string | undefined }[] = [];
      await page.route(`**/api/admin/users/${investor.id}/calls`, (route) => {
        if (route.request().method() !== "POST") return route.fallback();
        logged.push({
          body: route.request().postDataJSON(),
          card: route.request().headers()["x-assistant-proposal"],
        });
        return route.fulfill({ status: 201, json: { id: "call-1" } });
      });

      await askForACallBack(page);
      const panel = panelOf(page);
      await expect(panel.getByText(investor.email)).toBeVisible();
      await panel
        .getByLabel(t("admin.bdCall.noteLabel"))
        .fill("Gọi lại sáng thứ Hai");
      const confirm = panel.getByRole("button", {
        name: card("call.confirm"),
      });
      await confirm.scrollIntoViewIfNeeded();
      await expect(confirm).toBeInViewport({ ratio: 1 });
      await shot(page, "call card");
      await confirm.click();
      await expect(panel.getByText(card("call.done"))).toBeVisible();
      await shot(page, "call logged");

      expect(logged).toEqual([
        {
          body: { outcome: "CALL_BACK", note: "Gọi lại sáng thứ Hai" },
          card: CARD_ID,
        },
      ]);
      // Neither the person nor the note reached the assistant.
      expect(JSON.parse(asked[0])).toMatchObject({
        account_id: investor.id,
        cards: ["call_log", "blog_publish", "blog_unpublish"],
      });
      for (const secret of [investor.full_name, investor.email, "thứ Hai"])
        expect(asked.join()).not.toContain(secret);
    });

    test("says when the record changed since the card", async ({ page }) => {
      await assistantAnswers(page, callCard);
      await page.route(
        `**/api/admin/users/${investor.id}/calls`,
        refuse("ADMIN_ASSIST_CARD_CHANGED"),
      );
      await askForACallBack(page);
      const panel = panelOf(page);
      await panel.getByRole("button", { name: card("call.confirm") }).click();
      await expect(panel.getByText(card("changed"))).toBeVisible();
      await expect(
        panel.getByRole("button", { name: card("call.confirm") }),
      ).toBeHidden();
      await shot(page, "call refused");
    });

    test("publishes and unpublishes the version on the card", async ({
      page,
    }) => {
      const sent: string[] = [];
      await page.route(`**/api/admin/blog/posts/${POST_ID}`, (route) =>
        route.fulfill({ json: savedPost }),
      );
      await page.route(`**/api/admin/blog/posts/${POST_ID}/*`, (route) => {
        const request = route.request();
        sent.push(
          `${request.url().split("/").at(-1)} ${request.postData()} ${request.headers()["x-assistant-proposal"]}`,
        );
        return route.fulfill({ json: { ...savedPost, version: 5 } });
      });

      for (const [proposal, label, done] of [
        [
          publishCard,
          card("publish.confirm"),
          t("admin.blog.toast.published", { slug: postPreview.slug }),
        ],
        [
          unpublishCard,
          card("unpublish.confirm"),
          t("admin.blog.toast.unpublished"),
        ],
      ] as const) {
        await assistantAnswers(page, proposal);
        await page.goto("/admin/blog");
        await page
          .getByRole("button", { name: t("admin.assistant.open") })
          .click();
        const panel = panelOf(page);
        await panel.getByRole("textbox").fill("Bài này nhé");
        await panel.getByRole("textbox").press("Enter");
        const confirm = panel.getByRole("button", { name: label, exact: true });
        await confirm.scrollIntoViewIfNeeded();
        await expect(confirm).toBeInViewport({ ratio: 1 });
        if (proposal === publishCard)
          await expect(
            panel.getByText(t("admin.blog.checklist.intro.fail")),
          ).toBeVisible();
        await shot(page, `${proposal.kind} card`);
        await confirm.click();
        await expect(panel.getByText(done)).toBeVisible();
        await shot(page, `${proposal.kind} done`);
      }
      expect(sent).toEqual([
        `publish {"version":4} ${CARD_ID}`,
        `unpublish {"version":4} ${CARD_ID}`,
      ]);
    });
  });
}
