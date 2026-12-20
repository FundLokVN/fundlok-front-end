import { useState, useEffect, useRef } from "react";

export const isTurnstileDisabled =
  process.env.NEXT_PUBLIC_DISABLE_TURNSTILE === "true";

export interface UseTurnstileOptions {
  /**
   * "interaction-only" keeps the widget invisible unless Cloudflare actually
   * needs the visitor to click (the rate quiz uses it). Default: always shown,
   * as before.
   */
  appearance?: "always" | "interaction-only";
  size?: "flexible";
}

export function useTurnstile(options: UseTurnstileOptions = {}) {
  const { appearance, size } = options;
  const [turnstileToken, setTurnstileToken] = useState<string | null>(
    isTurnstileDisabled ? "mock-token" : null,
  );
  // Set when the widget reports an error, so a page can say why its button is
  // waiting instead of leaving it grey with no explanation.
  const [turnstileError, setTurnstileError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const turnstileContainerRef = useRef<HTMLDivElement>(null);
  const widgetIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (isTurnstileDisabled) {
      return;
    }
    const scriptId = "cloudflare-turnstile-script";
    let script = document.getElementById(scriptId) as HTMLScriptElement;

    if (!script) {
      script = document.createElement("script");
      script.id = scriptId;
      script.src =
        "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
      script.async = true;
      script.defer = true;
      document.body.appendChild(script);
    }

    let timer: number | undefined;
    const loadFailed = () => {
      window.clearTimeout(timer);
      setTurnstileError(true);
      if (!window.turnstile) script.remove();
    };
    const initializeTurnstile = () => {
      window.clearTimeout(timer);
      if (!window.turnstile) return loadFailed();
      if (!turnstileContainerRef.current) return;
      try {
        widgetIdRef.current = window.turnstile.render(
          turnstileContainerRef.current,
          {
            sitekey:
              process.env.NEXT_PUBLIC_CLOUDFLARE_TURNSTILE_SITE_KEY ||
              "0x4AAAAAAADgp22IT7NjMKXhN",
            ...(size ? { size } : {}),
            ...(appearance ? { appearance } : {}),
            callback: (token: string) => {
              setTurnstileToken(token);
              setTurnstileError(false);
            },
            "expired-callback": () => {
              setTurnstileToken(null);
            },
            "error-callback": () => {
              setTurnstileToken(null);
              setTurnstileError(true);
            },
          },
        );
      } catch {
        loadFailed();
      }
    };

    if (window.turnstile) {
      initializeTurnstile();
    } else {
      script.addEventListener("load", initializeTurnstile);
      script.addEventListener("error", loadFailed);
      timer = window.setTimeout(loadFailed, 15000);
    }

    return () => {
      window.clearTimeout(timer);
      script.removeEventListener("load", initializeTurnstile);
      script.removeEventListener("error", loadFailed);
      if (window.turnstile && widgetIdRef.current) {
        try {
          window.turnstile.remove(widgetIdRef.current);
        } catch {
          /* Widget already removed. */
        }
        widgetIdRef.current = null;
      }
    };
  }, [appearance, size, attempt]);

  const reset = () => {
    if (isTurnstileDisabled) {
      setTurnstileToken("mock-token");
      return;
    }
    setTurnstileToken(null);
    setTurnstileError(false);
    if (window.turnstile && widgetIdRef.current) {
      try {
        window.turnstile.reset(widgetIdRef.current);
      } catch {
        setAttempt((current) => current + 1);
      }
    } else {
      setAttempt((current) => current + 1);
    }
  };

  return {
    turnstileToken,
    turnstileContainerRef,
    reset,
    isTurnstileDisabled,
    turnstileError,
  };
}
