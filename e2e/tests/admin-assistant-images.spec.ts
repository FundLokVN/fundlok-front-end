import { expect, test } from "@playwright/test";
import { signInAs } from "../support/auth";
import { t } from "../support/i18n";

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
const model = {
  id: "claude-opus-5-5",
  label: "Opus 5.5",
  default: true,
  input_usd_per_mtok: 4,
  output_usd_per_mtok: 20,
};
const answer = {
  answer_markdown: "The screenshot shows the admin overview.",
  highlights: [],
  chart: null,
  proposals: [],
  links: [],
  sources: [],
  unverified_numbers: [],
  masked_in_images: 2,
  partial: false,
  model: model.id,
  cost_usd: 0.02,
  budget,
};

test("an admin attaches an image to Ask FundLok", async ({ context, page }) => {
  await signInAs(context, "admin");
  await page.route("**/api/admin/assistant?*", (route) =>
    route.fulfill({
      json: { enabled: true, suggestions: [], models: [model], budget },
    }),
  );
  const sent: { message: string; images?: string[] }[] = [];
  await page.route("**/api/admin/assistant/messages", (route) => {
    sent.push(route.request().postDataJSON());
    if (sent.length === 1)
      return route.fulfill({
        status: 422,
        headers: { "x-error-code": "ADMIN_ASSIST_IMAGE_UNCHECKED" },
        json: { detail: "unchecked" },
      });
    return route.fulfill({
      contentType: "text/event-stream",
      body: `event: final\ndata: ${JSON.stringify(answer)}\n\n`,
    });
  });
  await page.goto("/admin");
  const png = await page.screenshot();
  await page
    .getByRole("button", { name: t("admin.assistant.open"), exact: true })
    .click();
  const panel = page.getByRole("dialog", { name: t("admin.assistant.title") });
  const picker = panel.locator('input[type="file"]');
  const preview = (number: number) =>
    panel.getByRole("img", {
      name: t("admin.assistant.image.alt", { number }),
    });

  // Something that is not an image is refused in the panel.
  await picker.setInputFiles({
    name: "notes.png",
    mimeType: "image/png",
    buffer: Buffer.from("not an image"),
  });
  await expect(panel.getByRole("alert")).toHaveText(
    t("admin.assistant.errors.IMAGE_UNREADABLE"),
  );

  // Picked, and pasted from the clipboard.
  await picker.setInputFiles({
    name: "screen.png",
    mimeType: "image/png",
    buffer: png,
  });
  await expect(preview(1)).toBeVisible();
  const box = panel.getByRole("textbox");
  /** Whether the browser's own paste goes ahead. */
  const paste = (text: string) =>
    box.evaluate(
      (el, [data, plain]) => {
        const bytes = Uint8Array.from(atob(data), (c) => c.charCodeAt(0));
        const clipboardData = new DataTransfer();
        clipboardData.items.add(
          new File([bytes], "image.png", { type: "image/png" }),
        );
        if (plain) clipboardData.setData("text/plain", plain);
        return el.dispatchEvent(
          new ClipboardEvent("paste", {
            clipboardData,
            bubbles: true,
            cancelable: true,
          }),
        );
      },
      [png.toString("base64"), text],
    );
  // Cells copied from Excel come with a picture of themselves: the text wins.
  expect(await paste("100\t200")).toBe(true);
  expect(await paste("")).toBe(false);
  await expect(preview(2)).toBeVisible();
  await test.info().attach("composer", { body: await page.screenshot() });
  await panel
    .getByRole("button", {
      name: t("admin.assistant.image.remove", { number: 2 }),
    })
    .click();
  await expect(preview(2)).toBeHidden();

  await box.fill("What is this screen?");
  await box.press("Enter");
  // A failed question comes back with its image, ready to send again.
  await expect(
    panel.getByText(t("admin.assistant.errors.IMAGE_UNCHECKED")),
  ).toBeVisible();
  await expect(box).toHaveValue("What is this screen?");
  await box.press("Enter");
  await expect(panel.getByText(answer.answer_markdown)).toBeVisible();
  await expect(
    panel.getByText(t("admin.assistant.answer.masked", { count: 2 })),
  ).toBeVisible();
  await expect(preview(1)).toHaveCount(2); // both in the conversation
  await test.info().attach("answer", { body: await page.screenshot() });

  expect(sent).toHaveLength(2);
  for (const { images } of sent) {
    expect(images).toHaveLength(1);
    // A JPEG, without the data URL prefix.
    expect(images?.[0].startsWith("/9j/")).toBe(true);
  }
});
