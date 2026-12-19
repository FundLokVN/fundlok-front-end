"use client";

import { useSyncExternalStore } from "react";
import { readReferralCode } from "@/lib/referral-capture";

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  return () => window.removeEventListener("storage", onChange);
}

// The referral code kept from a /r/{code} link, if any. Null on the server, so
// the first render matches the HTML.
export function useCapturedReferralCode(): string | null {
  return useSyncExternalStore(
    subscribe,
    () => {
      const capture = readReferralCode();
      return capture?.source === "LINK" && !capture.owner ? capture.code : null;
    },
    () => null,
  );
}
