import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";

import type { LokBotModelSetting } from "@/services/admin-assistant.service";
import { LokBotModelCard } from "./LokBotModelCard";

const mocks = vi.hoisted(() => ({
  setting: vi.fn(),
  save: vi.fn(),
  toast: vi.fn(),
  refetch: vi.fn(),
  isPending: false,
}));

vi.mock("@/lib/i18n", async () => {
  const { testTranslator } = await import("@/lib/i18n/test-translator");
  return {
    useTranslations: () => ({ t: testTranslator("en"), locale: "en" }),
  };
});

vi.mock("@/hooks/use-toast", () => ({
  useToast: () => ({ toast: mocks.toast }),
}));

vi.mock("@/hooks/use-admin-assistant", () => ({
  useLokBotModel: () => ({ refetch: mocks.refetch, ...mocks.setting() }),
  useSetLokBotModel: () => ({
    mutateAsync: mocks.save,
    isPending: mocks.isPending,
  }),
}));

const haiku = {
  id: "claude-haiku-5-5",
  label: "Haiku 5.5",
  default: true,
  input_usd_per_mtok: 0.1,
  output_usd_per_mtok: 0.5,
};
const sonnet = {
  id: "claude-sonnet-5-5",
  label: "Sonnet 5.5",
  default: false,
  input_usd_per_mtok: 2,
  output_usd_per_mtok: 10,
};
const opus = {
  id: "claude-opus-5-5",
  label: "Opus 5.5",
  default: false,
  input_usd_per_mtok: 4,
  output_usd_per_mtok: 20,
};

const setting: LokBotModelSetting = {
  model: "claude-haiku-5-5",
  options: [haiku, sonnet, opus],
  updated_at: null,
  updated_by: null,
};

function loaded(data: LokBotModelSetting = setting) {
  mocks.setting.mockReturnValue({ isLoading: false, isError: false, data });
}

describe("LokBotModelCard", () => {
  beforeEach(() => {
    mocks.setting.mockReset();
    mocks.save.mockReset();
    mocks.toast.mockReset();
    mocks.refetch.mockReset();
    mocks.isPending = false;
    loaded();
  });

  it("shows each model with its price and marks the one in use", () => {
    render(<LokBotModelCard />);

    const group = screen.getByRole("group", { name: "Lok Bot model" });
    expect(group).toBeInTheDocument();
    const haikuButton = screen.getByRole("button", {
      name: "Haiku 5.5 Default",
    });
    expect(haikuButton).toHaveAttribute("aria-pressed", "true");
    expect(haikuButton).toHaveAccessibleDescription(
      "US$0.1 in · US$0.5 out per million tokens",
    );
    expect(screen.getByRole("button", { name: "Opus 5.5" })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
    expect(
      screen.getByText("Never changed: Haiku 5.5 is the default."),
    ).toBeInTheDocument();
  });

  it("says when the model was last changed", () => {
    loaded({
      ...setting,
      model: "claude-sonnet-5-5",
      updated_at: "2026-12-09T08:30:00Z",
    });
    render(<LokBotModelCard />);
    expect(screen.getByText(/^Last changed /)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Sonnet 5.5" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });

  it("asks before moving to a dearer model, then saves it", async () => {
    mocks.save.mockResolvedValue({ ...setting, model: "claude-opus-5-5" });
    render(<LokBotModelCard />);

    fireEvent.click(screen.getByRole("button", { name: "Opus 5.5" }));
    expect(mocks.save).not.toHaveBeenCalled();
    expect(
      await screen.findByRole("alertdialog", {
        name: "Switch Lok Bot to Opus 5.5?",
      }),
    ).toHaveTextContent("about 40 times as much as on Haiku 5.5");

    fireEvent.click(screen.getByRole("button", { name: "Switch to Opus 5.5" }));
    expect(mocks.save).toHaveBeenCalledWith("claude-opus-5-5");
    await waitFor(() =>
      expect(mocks.toast).toHaveBeenCalledWith({
        title: "Lok Bot now answers with Opus 5.5",
      }),
    );
  });

  it("saves nothing when the switch is cancelled", async () => {
    render(<LokBotModelCard />);
    fireEvent.click(screen.getByRole("button", { name: "Sonnet 5.5" }));
    fireEvent.click(await screen.findByRole("button", { name: "Cancel" }));
    await waitFor(() =>
      expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument(),
    );
    expect(mocks.save).not.toHaveBeenCalled();
  });

  it("moves to a cheaper model without asking", async () => {
    loaded({ ...setting, model: "claude-opus-5-5" });
    mocks.save.mockResolvedValue(setting);
    render(<LokBotModelCard />);

    fireEvent.click(screen.getByRole("button", { name: "Haiku 5.5 Default" }));

    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(mocks.save).toHaveBeenCalledWith("claude-haiku-5-5");
  });

  it("does nothing when the model in use is clicked", () => {
    render(<LokBotModelCard />);
    fireEvent.click(screen.getByRole("button", { name: "Haiku 5.5 Default" }));
    expect(mocks.save).not.toHaveBeenCalled();
  });

  it("keeps the buttons focusable but inert while a change saves", () => {
    mocks.isPending = true;
    loaded({ ...setting, model: "claude-opus-5-5" });
    render(<LokBotModelCard />);

    const haikuButton = screen.getByRole("button", {
      name: "Haiku 5.5 Default",
    });
    expect(haikuButton).toHaveAttribute("aria-disabled", "true");
    expect(haikuButton).not.toBeDisabled();
    fireEvent.click(haikuButton);
    expect(mocks.save).not.toHaveBeenCalled();
  });

  it("reports a failed save", async () => {
    loaded({ ...setting, model: "claude-opus-5-5" });
    mocks.save.mockRejectedValue(new Error("boom"));
    render(<LokBotModelCard />);

    fireEvent.click(screen.getByRole("button", { name: "Haiku 5.5 Default" }));

    await waitFor(() =>
      expect(mocks.toast).toHaveBeenCalledWith(
        expect.objectContaining({
          variant: "destructive",
          title: "Couldn't change Lok Bot's model",
        }),
      ),
    );
  });

  it("shows a loading state", () => {
    mocks.setting.mockReturnValue({
      isLoading: true,
      isError: false,
      data: undefined,
    });
    render(<LokBotModelCard />);
    expect(screen.getByRole("status")).toHaveTextContent("Loading…");
  });

  it("offers a retry when the setting cannot load", () => {
    mocks.setting.mockReturnValue({
      isLoading: false,
      isError: true,
      data: undefined,
    });
    render(<LokBotModelCard />);

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Couldn't load Lok Bot's model.",
    );
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(mocks.refetch).toHaveBeenCalled();
  });
});
