// Keeps a referral code from a /r/{code} link, or from the sign-up form, until
// the visitor is signed in, when ReferralCaptureHandler sends it to
// PUT /referrals/me/referrer (attribution.md §4). Sign-up and Google sign-in
// both happen on this origin, so localStorage carries the code across them;
// the login form's mode switch drops any query string, so the URL cannot.

export type CapturedSource = "LINK" | "SIGNUP";

export interface CapturedReferral {
  code: string;
  source: CapturedSource;
  savedAt: number;
  owner?: string;
}

const STORAGE_KEY = "fundlok_referral_code";
// A link older than this is not applied: the visitor has long since moved on.
const MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;
// Mirrors SetReferrerIn.code; the backend trims, upper-cases and maps
// look-alike letters itself.
const MAX_CODE_LENGTH = 64;

export function normaliseReferralCode(raw: string): string {
  return raw.trim().toUpperCase().slice(0, MAX_CODE_LENGTH);
}

function storage(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    // Private mode or storage blocked: the code is simply not kept.
    return null;
  }
}

// Registration returns only an acknowledgement. Match the later sign-in
// without keeping the email address in browser storage.
export async function referralOwner(
  email: string,
): Promise<string | undefined> {
  try {
    const bytes = new TextEncoder().encode(email.trim().toLowerCase());
    const digest = await crypto.subtle.digest("SHA-256", bytes);
    return Array.from(new Uint8Array(digest), (byte) =>
      byte.toString(16).padStart(2, "0"),
    ).join("");
  } catch {
    // Without Web Crypto the customer must confirm the code.
    return undefined;
  }
}

export function saveReferralCode(
  raw: string,
  source: CapturedSource,
  owner?: string,
): void {
  const code = normaliseReferralCode(raw);
  if (!code) return;
  const value: CapturedReferral = { code, source, owner, savedAt: Date.now() };
  try {
    storage()?.setItem(STORAGE_KEY, JSON.stringify(value));
  } catch {
    // Quota or blocked storage: nothing to keep.
  }
}

export function readReferralCode(now = Date.now()): CapturedReferral | null {
  try {
    const raw = storage()?.getItem(STORAGE_KEY);
    if (!raw) return null;
    const value = JSON.parse(raw) as Partial<CapturedReferral>;
    if (
      typeof value.code !== "string" ||
      !value.code ||
      (value.source !== "LINK" && value.source !== "SIGNUP") ||
      (value.owner !== undefined && typeof value.owner !== "string") ||
      typeof value.savedAt !== "number" ||
      now - value.savedAt > MAX_AGE_MS
    ) {
      clearReferralCode();
      return null;
    }
    return {
      code: value.code,
      source: value.source,
      owner: value.owner,
      savedAt: value.savedAt,
    };
  } catch {
    clearReferralCode();
    return null;
  }
}

export function clearReferralCode(expected?: CapturedReferral): void {
  try {
    // A newer invitation may have arrived in another tab during the request.
    if (expected && readReferralCode()?.savedAt !== expected.savedAt) return;
    storage()?.removeItem(STORAGE_KEY);
  } catch {
    // Nothing to clear.
  }
}
