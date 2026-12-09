import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";

import type { LokBotModelSetting } from "@/services/admin-assistant.service";
import { LokBotModelCard } from "./LokBotModelCard";

const mockSetting = vi.fn();
const mockSave = vi.fn();
const mockToast = vi.fn();

vi.mock("@/lib/i18n", async () => {
  const { testTranslator } = await import("@/lib/i18n/test-translator");
  return {
    useTranslations: () => ({ t: testTranslator("en"), locale: "en" }),
  };
});

vi.mock("@/hooks/use-toast", () => ({
  useToast: () => ({ toast: mockToast }),
}));

vi.mock("@/hooks/use-admin-assistant", () => ({
  useLokBotModel: () => mockSetting(),
  useSetLokBotModel: () => ({ mutateAsync: mockSave, isPending: false }),
}));

const setting: LokBotModelSetting = {
  model: "claude-haiku-5-5",
  options: [
    {
      id: "claude-haiku-5-5",
      label: "Haiku 5.5",
      default: true,
      input_usd_per_mtok: 0.1,
      output_usd_per_mtok: 0.5,
    },
    {
      id: "claude-sonnet-5-5",
      label: "Sonnet 5.5",
      default: false,
      input_usd_per_mtok: 2,
      output_usd_per_mtok: 10,
    },
    {
      id: "claude-opus-5-5",
      label: "Opus 5.5",
      default: false,
      input_usd_per_mtok: 4,
      output_usd_per_mtok: 20,
    },
  ],
  updated_at: null,
  updated_by: null,
};

describe("LokBotModelCard", () => {
  beforeEach(() => {
    mockSetting.mockReset();
    mockSave.mockReset();
    mockToast.mockReset();
    mockSetting.mockReturnValue({
      isLoading: false,
      isError: false,
      data: setting,
    });
  });

  it("shows each model with its price and marks the one in use", () => {
    render(<LokBotModelCard />);

    const radios = screen.getAllByRole("radio");
    expect(radios).toHaveLength(3);
    expect(screen.getByRole("radio", { name: /Haiku 5.5/ })).toHaveAttribute(
      "aria-checked",
      "true",
    );
    expect(screen.getByRole("radio", { name: /Opus 5.5/ })).toHaveAttribute(
      "aria-checked",
      "false",
    );
    expect(
      screen.getByText("US$4 in · US$20 out per million tokens"),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Never changed: Haiku 5.5 is the default."),
    ).toBeInTheDocument();
  });

  it("saves another model and confirms it", async () => {
    mockSave.mockResolvedValue({ ...setting, model: "claude-sonnet-5-5" });
    render(<LokBotModelCard />);

    fireEvent.click(screen.getByRole("radio", { name: /Sonnet 5.5/ }));

    expect(mockSave).toHaveBeenCalledWith("claude-sonnet-5-5");
    await waitFor(() =>
      expect(mockToast).toHaveBeenCalledWith({
        title: "Lok Bot now answers with Sonnet 5.5",
      }),
    );
  });

  it("does nothing when the model in use is clicked", () => {
    render(<LokBotModelCard />);
    fireEvent.click(screen.getByRole("radio", { name: /Haiku 5.5/ }));
    expect(mockSave).not.toHaveBeenCalled();
  });

  it("says so when the setting cannot load", () => {
    mockSetting.mockReturnValue({
      isLoading: false,
      isError: true,
      data: undefined,
    });
    render(<LokBotModelCard />);
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Couldn't load Lok Bot's model. Please try again.",
    );
  });
});
