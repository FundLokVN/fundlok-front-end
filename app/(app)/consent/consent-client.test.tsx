import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";

import { termsSectionsFor } from "@/app/[lang]/terms/terms-content";
import { TERMS_VERSION } from "@/lib/legal/terms";
import { ConsentClient } from "./consent-client";

const mockAccept = vi.fn();
const mockReplace = vi.fn();
let mockNext: string | null = "/dashboard";

globalThis.ResizeObserver = class ResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
};

vi.mock("next/navigation", () => ({
  useSearchParams: () =>
    new URLSearchParams(mockNext ? { next: mockNext } : {}),
}));

vi.mock("@/components/locale-switcher", () => ({
  LocaleSwitcher: () => null,
}));

vi.mock("@/lib/i18n", () => ({
  useTranslations: () => ({
    locale: "en",
    setLocale: vi.fn(),
    t: (key: string) => key,
  }),
}));

vi.mock("@/hooks/use-toast", () => ({
  useToast: () => ({ toast: vi.fn() }),
}));

vi.mock("@/hooks/use-authentication", () => ({
  useLogout: () => ({ mutate: vi.fn(), isPending: false }),
}));

vi.mock("@/hooks/use-consent", () => ({
  useAcceptConsent: () => ({ mutateAsync: mockAccept, isPending: false }),
}));

const originalLocation = window.location;

async function acceptTerms() {
  for (const box of screen.getAllByRole("checkbox")) fireEvent.click(box);
  await act(async () => {
    fireEvent.click(
      screen.getByRole("button", { name: "auth.consent.accept" }),
    );
  });
}

describe("ConsentClient", () => {
  beforeEach(() => {
    mockAccept.mockReset().mockResolvedValue({
      version: TERMS_VERSION,
      required: false,
      accepted_at: "2026-11-12T08:00:00Z",
    });
    mockReplace.mockReset();
    mockNext = "/dashboard";
    // jsdom's location cannot be spied on directly.
    Object.defineProperty(window, "location", {
      configurable: true,
      value: { ...originalLocation, replace: mockReplace },
    });
  });

  afterEach(() => {
    Object.defineProperty(window, "location", {
      configurable: true,
      value: originalLocation,
    });
  });

  // Regression: router.replace replayed the client router's remembered
  // "/dashboard → /consent" redirect, so the page stayed put until a reload.
  it("leaves with a full page load once accepted", async () => {
    render(<ConsentClient />);
    await acceptTerms();

    expect(mockAccept).toHaveBeenCalledWith({
      version: TERMS_VERSION,
      terms: true,
      data_processing: true,
      data_sharing_tpv: true,
    });
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith("/dashboard"));
    // Busy until the page goes, so a second click cannot resubmit.
    const accept = screen.getByRole("button", {
      name: "auth.consent.accepting",
    }) as HTMLButtonElement;
    expect(accept.disabled).toBe(true);
  });

  it("goes back to where the user was headed, never off-site", async () => {
    mockNext = "/dashboard/loans?tab=active";
    const { unmount } = render(<ConsentClient />);
    await acceptTerms();
    await waitFor(() =>
      expect(mockReplace).toHaveBeenCalledWith("/dashboard/loans?tab=active"),
    );
    unmount();

    mockReplace.mockReset();
    mockNext = "//evil.example";
    render(<ConsentClient />);
    await acceptTerms();
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith("/dashboard"));
  });

  // What a user accepts must be what the public /terms page shows.
  it("shows every clause and tick box of the /terms page", async () => {
    const { container } = render(<ConsentClient />);
    const text = container.textContent ?? "";
    for (const locale of ["vi", "en"] as const) {
      for (const section of termsSectionsFor(locale)) {
        for (const item of section.items) {
          if (item.heading) expect(text).toContain(item.heading);
          // The sign-up section's intro line is /terms' own wording.
          for (const line of item.content.slice(
            section.id === "at-sign-up" ? 1 : 0,
          )) {
            expect(text).toContain(line);
          }
        }
      }
    }

    await acceptTerms();
    expect(mockAccept).toHaveBeenCalledWith(
      expect.objectContaining({ version: TERMS_VERSION }),
    );
  });

  it("requires all three checkboxes before accepting", async () => {
    render(<ConsentClient />);
    const accept = screen.getByRole("button", { name: "auth.consent.accept" });
    const [terms, processing, sharing] = screen.getAllByRole("checkbox");

    expect(accept).toBeDisabled();
    fireEvent.click(terms);
    fireEvent.click(processing);
    expect(accept).toBeDisabled();
    fireEvent.click(accept);
    expect(mockAccept).not.toHaveBeenCalled();
    fireEvent.click(sharing);
    expect(accept).toBeEnabled();
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
  });

  it("stays on the page and allows a retry if acceptance fails", async () => {
    mockAccept.mockRejectedValue({ status: 500 });
    render(<ConsentClient />);
    await acceptTerms();

    expect(mockReplace).not.toHaveBeenCalled();
    expect(
      screen.getByRole("button", { name: "auth.consent.accept" }),
    ).toBeEnabled();
  });
});
