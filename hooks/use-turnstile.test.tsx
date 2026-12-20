import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { useTurnstile } from "./use-turnstile";

function Verification() {
  const { turnstileContainerRef, turnstileToken, turnstileError, reset } =
    useTurnstile({ appearance: "interaction-only", size: "flexible" });
  return (
    <>
      <div ref={turnstileContainerRef} />
      {turnstileError && <button onClick={reset}>Retry</button>}
      <button disabled={!turnstileToken}>Submit</button>
    </>
  );
}

const script = () => document.getElementById("cloudflare-turnstile-script")!;
afterEach(() => {
  script()?.remove();
  delete window.turnstile;
  vi.useRealTimers();
});

it.each(["blocked", "timeout"])(
  "retries a %s verification script without accepting an unverified submission",
  (reason) => {
    vi.useFakeTimers();
    render(<Verification />);
    const first = script();
    if (reason === "timeout") act(() => vi.advanceTimersByTime(15000));
    else fireEvent.error(first);
    expect(screen.getByText("Submit")).toBeDisabled();
    fireEvent.click(screen.getByText("Retry"));
    expect(script()).not.toBe(first);
    expect(screen.getByText("Submit")).toBeDisabled();
    window.turnstile = {
      render: (_, options) => {
        expect(options.size).toBe("flexible");
        options.callback("test-token");
        return "example";
      },
      reset: vi.fn(),
      remove: vi.fn(),
    };
    fireEvent.load(script());
    expect(screen.getByText("Submit")).toBeEnabled();
    expect(screen.queryByText("Retry")).toBeNull();
  },
);
