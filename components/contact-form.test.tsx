import { render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { ContactForm } from "./contact-form";

vi.mock("@/hooks/use-contact", () => ({
  useSubmitContact: () => ({ isPending: false }),
}));
vi.mock("@/lib/i18n", () => ({
  useTranslations: () => ({ locale: "vi", t: (key: string) => key }),
}));

afterEach(() => {
  delete window.turnstile;
  document.getElementById("cloudflare-turnstile-script")?.remove();
});

it("shows Turnstile on initial render and waits for verification", () => {
  const renderWidget = vi.fn(() => "contact");
  window.turnstile = { render: renderWidget, reset: vi.fn(), remove: vi.fn() };

  render(<ContactForm />);

  expect(renderWidget).toHaveBeenCalledWith(
    expect.any(HTMLElement),
    expect.objectContaining({ appearance: "always", size: "flexible" }),
  );
  expect(screen.getByText("contactPage.form.sendMessage")).toBeDisabled();
});
