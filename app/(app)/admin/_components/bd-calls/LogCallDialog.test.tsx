import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import enDictionary from "@/lib/i18n/en.json";
import { LogCallDialog } from "./LogCallDialog";
import type { BdCallTarget } from "./bd-call-config";

const logCall = vi.fn();
const toast = vi.fn();
const mutation = vi.hoisted(() => ({ isPending: false }));

vi.mock("@/hooks/use-admin", () => ({
  useLogUserCall: () => ({
    mutateAsync: logCall,
    isPending: mutation.isPending,
  }),
}));
vi.mock("@/hooks/use-toast", () => ({ useToast: () => ({ toast }) }));

const t = (key: string) => {
  const value = key
    .split(".")
    .reduce<unknown>(
      (acc, part) =>
        acc && typeof acc === "object"
          ? (acc as Record<string, unknown>)[part]
          : undefined,
      enDictionary,
    );
  return typeof value === "string" ? value : key;
};
vi.mock("@/lib/i18n", () => ({
  useTranslations: () => ({ locale: "en", setLocale: vi.fn(), t }),
}));

beforeAll(() => {
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
});

const TARGET: BdCallTarget = {
  id: "user-1",
  name: "Nguyen Thuy Linh",
  phone: "+84912345678",
  lastOutcome: null,
};

function renderDialog(target: Partial<BdCallTarget> = {}) {
  const onOpenChange = vi.fn();
  render(
    <LogCallDialog
      target={{ ...TARGET, ...target }}
      onOpenChange={onOpenChange}
    />,
  );
  return { onOpenChange };
}

const saveButton = () => screen.getByRole("button", { name: "Save call" });

describe("LogCallDialog", () => {
  beforeEach(() => {
    logCall.mockReset();
    toast.mockReset();
    mutation.isPending = false;
  });

  it("offers every outcome and saves the chosen one with the trimmed note", async () => {
    const user = userEvent.setup();
    logCall.mockResolvedValue({});
    const { onOpenChange } = renderDialog();

    expect(screen.getAllByRole("radio")).toHaveLength(7);
    expect(saveButton()).toBeDisabled();

    await user.click(screen.getByRole("radio", { name: "Call back later" }));
    await user.type(
      screen.getByLabelText("Note (optional)"),
      "  in a meeting, call Monday  ",
    );
    await user.click(saveButton());

    await waitFor(() => expect(logCall).toHaveBeenCalledTimes(1));
    expect(logCall).toHaveBeenCalledWith({
      userId: "user-1",
      body: { outcome: "CALL_BACK", note: "in a meeting, call Monday" },
    });
    expect(toast).toHaveBeenCalledWith({ title: "Call logged" });
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("sends no note when the note is blank", async () => {
    const user = userEvent.setup();
    logCall.mockResolvedValue({});
    renderDialog();

    await user.click(screen.getByRole("radio", { name: "No answer" }));
    await user.type(screen.getByLabelText("Note (optional)"), "   ");
    await user.click(saveButton());

    await waitFor(() =>
      expect(logCall).toHaveBeenCalledWith({
        userId: "user-1",
        body: { outcome: "NO_ANSWER", note: null },
      }),
    );
  });

  it("refuses a note over 500 characters", async () => {
    const user = userEvent.setup();
    renderDialog();

    await user.click(
      screen.getByRole("radio", { name: "Interested / will join" }),
    );
    fireEvent.change(screen.getByLabelText("Note (optional)"), {
      target: { value: "x".repeat(501) },
    });

    expect(screen.getByText("501/500")).toBeInTheDocument();
    expect(saveButton()).toBeDisabled();
  });

  it("links the member's number for dialling", () => {
    renderDialog();
    expect(
      screen.getByRole("link", { name: "Call +84 912 345 678" }),
    ).toHaveAttribute("href", "tel:+84912345678");
  });

  it("says so when the member has no number, and still lets a call be logged", async () => {
    const user = userEvent.setup();
    renderDialog({ phone: null });

    expect(screen.queryByRole("link")).toBeNull();
    expect(screen.getByText(/has no phone number/)).toBeInTheDocument();
    await user.click(screen.getByRole("radio", { name: "Wrong number" }));
    expect(saveButton()).toBeEnabled();
  });

  it("warns before logging a call with someone who asked not to be called", () => {
    renderDialog({ lastOutcome: "DO_NOT_CALL" });
    expect(screen.getByRole("alert")).toHaveTextContent(
      "This user asked not to be called.",
    );
  });

  it("cannot be closed while a save is in flight", async () => {
    const user = userEvent.setup();
    mutation.isPending = true;
    const { onOpenChange } = renderDialog();

    // Closing early let the same call be saved twice.
    await user.keyboard("{Escape}");
    expect(onOpenChange).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Cancel" })).toBeDisabled();
  });

  it("says the account is now staff when the server refuses it as one", async () => {
    const user = userEvent.setup();
    logCall.mockRejectedValue({
      message: "Calls are logged for members, not staff accounts",
      code: "BD_CALL_STAFF_ACCOUNT",
      status: 409,
    });
    renderDialog();

    await user.click(screen.getByRole("radio", { name: "Not interested" }));
    await user.click(saveButton());

    await waitFor(() =>
      expect(toast).toHaveBeenCalledWith(
        expect.objectContaining({
          description: enDictionary.admin.bdCall.staffAccount,
        }),
      ),
    );
  });

  it("stays open and says why when saving fails", async () => {
    const user = userEvent.setup();
    logCall.mockRejectedValue({
      message: "Something went wrong on the server",
    });
    const { onOpenChange } = renderDialog();

    await user.click(screen.getByRole("radio", { name: "Not interested" }));
    await user.click(saveButton());

    await waitFor(() =>
      expect(toast).toHaveBeenCalledWith({
        variant: "destructive",
        title: "Couldn't log the call",
        description: "Something went wrong on the server",
      }),
    );
    expect(onOpenChange).not.toHaveBeenCalled();
  });
});
