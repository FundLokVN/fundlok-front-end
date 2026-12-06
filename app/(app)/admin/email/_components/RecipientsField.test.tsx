import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { useState } from "react";

import { MAX_RECIPIENTS } from "@/services/admin-email.service";
import { RecipientsField, merge } from "./RecipientsField";
import { presetDays, signupRange } from "./signup-range";

const signupRecipients = vi.hoisted(() => vi.fn());

vi.mock("@/lib/i18n", () => ({
  useTranslations: () => ({
    locale: "en",
    setLocale: vi.fn(),
    t: (key: string) => key,
  }),
}));
vi.mock("@/hooks/use-toast", () => ({ useToast: () => ({ toast: vi.fn() }) }));
vi.mock("@/hooks/use-admin-email", () => ({
  useLoadFundlokRecipients: () => vi.fn(),
  useEmailRecipients: () => ({ data: [], isPending: false, isError: false }),
  useSignupRecipients: signupRecipients,
}));

function Harness({ initial }: { initial: string[] }) {
  const [list, setList] = useState(initial);
  return <RecipientsField recipients={list} onChange={setList} />;
}

const input = () => screen.getByRole("textbox") as HTMLInputElement;

describe("RecipientsField sign-up shortcuts", () => {
  beforeEach(() => {
    signupRecipients.mockReset().mockReturnValue({
      data: [],
      isFetching: false,
      isError: false,
    });
  });

  it.each([
    ["newInvestors", "INVESTOR"],
    ["newSmes", "SME"],
  ])("opens %s with the matching role and adjustable dates", (label, role) => {
    render(<Harness initial={[]} />);
    fireEvent.click(
      screen.getByRole("button", { name: `admin.email.signupDate.${label}` }),
    );
    const dialog = within(screen.getByRole("dialog"));
    const last7 = dialog.getByRole("radio", {
      name: "admin.email.signupDate.presets.last7",
      checked: true,
    });
    const week = presetDays("last7");
    const weekRange = signupRange(week.from, week.to);
    if (!weekRange.ok) throw new Error("Invalid week dates");
    expect(signupRecipients).toHaveBeenLastCalledWith(
      { from: weekRange.from, to: weekRange.to },
      role,
    );

    for (const preset of ["today", "last30"] as const) {
      fireEvent.click(
        dialog.getByRole("radio", {
          name: `admin.email.signupDate.presets.${preset}`,
        }),
      );
      const days = presetDays(preset);
      const range = signupRange(days.from, days.to);
      if (!range.ok) throw new Error("Invalid preset dates");
      expect(signupRecipients).toHaveBeenLastCalledWith(
        { from: range.from, to: range.to },
        role,
      );
    }

    fireEvent.change(dialog.getByLabelText("admin.email.signupDate.from"), {
      target: { value: week.from },
    });
    expect(last7.getAttribute("aria-checked")).toBe("false");
    expect(signupRecipients).toHaveBeenLastCalledWith(
      { from: weekRange.from, to: weekRange.to },
      role,
    );
  });

  it("shows how many new addresses fit and only adds them after confirmation", () => {
    const current = Array.from(
      { length: MAX_RECIPIENTS - 1 },
      (_, index) => `u${index}@x.vn`,
    );
    signupRecipients.mockReturnValue({
      data: [{ email: "U0@x.vn" }, { email: "a@x.vn" }, { email: "b@x.vn" }],
      isFetching: false,
      isError: false,
    });
    render(<Harness initial={current} />);
    fireEvent.click(
      screen.getByRole("button", { name: "admin.email.signupDate.newSmes" }),
    );
    expect(screen.queryByText("a@x.vn")).toBeNull();
    fireEvent.click(
      screen.getByRole("button", { name: "admin.email.signupDate.addOne" }),
    );
    expect(screen.getByText("a@x.vn")).toBeTruthy();
    expect(screen.queryByText("b@x.vn")).toBeNull();
  });
});

describe("RecipientsField invalid addresses", () => {
  it("shows a typed non-address as a red chip with a hint, and valid ones plainly", () => {
    render(<Harness initial={[]} />);
    fireEvent.change(input(), {
      target: { value: "ok@fundlok.com, not-an-email " },
    });

    const bad = screen.getByRole("button", {
      name: "admin.email.recipients.editInvalid",
    });
    expect(bad.parentElement?.className).toContain("text-destructive");
    expect(
      screen.getByText("ok@fundlok.com").parentElement?.className,
    ).not.toContain("text-destructive");
    expect(screen.getByRole("alert").textContent).toContain(
      "admin.email.recipients.invalidHint",
    );
  });

  it("puts a red chip back into the input to be fixed", () => {
    render(<Harness initial={["ok@fundlok.com", "typo@fundlok"]} />);
    fireEvent.click(
      screen.getByRole("button", {
        name: "admin.email.recipients.editInvalid",
      }),
    );

    expect(input().value).toBe("typo@fundlok");
    expect(screen.queryByRole("alert")).toBeNull();
    fireEvent.change(input(), { target: { value: "typo@fundlok.com" } });
    fireEvent.keyDown(input(), { key: "Enter" });
    expect(screen.getByText("typo@fundlok.com")).toBeTruthy();
    expect(screen.queryByRole("alert")).toBeNull();
  });
});

describe("merge", () => {
  it("counts added, already-listed and over-cap addresses", () => {
    const current = Array.from(
      { length: MAX_RECIPIENTS - 2 },
      (_, i) => `u${i}@x.vn`,
    );
    const out = merge(current, [
      "U0@x.vn",
      "a@x.vn",
      "b@x.vn",
      "c@x.vn",
      "d@x.vn",
    ]);
    expect(out).toMatchObject({ added: 2, duplicates: 1, dropped: 2 });
    expect(out.list).toHaveLength(MAX_RECIPIENTS);
  });
});
