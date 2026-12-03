import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";

import { MAX_RECIPIENTS } from "@/services/admin-email.service";
import { RecipientsField, merge } from "./RecipientsField";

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
  useSignupRecipients: () => ({ data: [], isFetching: false, isError: false }),
}));

function Harness({ initial }: { initial: string[] }) {
  const [list, setList] = useState(initial);
  return <RecipientsField recipients={list} onChange={setList} />;
}

const input = () => screen.getByRole("textbox") as HTMLInputElement;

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
