import { expect, test } from "@playwright/test";
import { signInAs } from "../support/auth";
import { t } from "../support/i18n";

test("Ask FundLok stays above its launcher and leaves the dashboard usable", async ({
  context,
  page,
}) => {
  await signInAs(context, "investor");
  await page.route("**/api/client/assistant", (route) =>
    route.fulfill({
      json: {
        enabled: true,
        remaining_messages: 100,
        resets_at: "2026-12-09T00:00:00+07:00",
      },
    }),
  );
  await page.goto("/dashboard");

  const title = t("clientAssistant.title");
  const launcher = page.getByRole("button", { name: title, exact: true });
  const panel = page.getByRole("dialog", { name: title });
  const composer = panel.getByRole("textbox", {
    name: t("clientAssistant.question"),
  });

  for (const viewport of [
    { width: 1280, height: 800 },
    { width: 320, height: 568 },
  ]) {
    await page.setViewportSize(viewport);
    await launcher.click();
    await expect(panel).toBeInViewport({ ratio: 0.99 });
    await expect(composer).toBeInViewport({ ratio: 0.99 });
    await expect
      .poll(async () => {
        const chat = await panel.boundingBox();
        const button = await launcher.boundingBox();
        if (!chat || !button) return null;
        return {
          gap: Math.round(button.y - chat.y - chat.height),
          rightOffset: Math.round(
            button.x + button.width - chat.x - chat.width,
          ),
        };
      })
      .toEqual({ gap: 8, rightOffset: 0 });

    if (viewport.width >= 1024) {
      await page.getByRole("button", { name: t("common.toggleTheme") }).click();
    } else {
      await page.mouse.click(viewport.width / 2, 10);
    }
    await expect(panel).toBeVisible();
    await expect(launcher).toHaveAttribute("aria-expanded", "true");
    await composer.press("Escape");
    await expect(panel).toBeHidden();
    await expect(launcher).toBeFocused();

    await launcher.click();
    await expect(panel).toBeVisible();
    await launcher.click();
    await expect(panel).toBeHidden();
  }
});
