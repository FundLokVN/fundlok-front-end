"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { useCurrentUser } from "@/hooks/use-authentication";
import { useTranslations } from "@/lib/i18n";
import { referralOwner, saveReferralCode } from "@/lib/referral-capture";

// Keeps the code, then sends the visitor on: to sign-up when signed out, or to
// their referrals page when signed in, where ReferralCaptureHandler applies it
// (asking first if they already have a referrer). The code is checked only
// then, by the backend, so an unknown code cannot be probed from this page.
export function ReferralLinkClient({ code }: { code: string }) {
  const router = useRouter();
  const { t } = useTranslations();
  const user = useCurrentUser();
  const settled = user.isSuccess || user.isError;

  useEffect(() => {
    if (!settled) return;
    let cancelled = false;
    async function capture() {
      const owner = user.data
        ? await referralOwner(user.data.email)
        : undefined;
      if (cancelled) return;
      saveReferralCode(code, "LINK", owner);
      router.replace(
        user.isSuccess ? "/dashboard/referrals" : "/login?mode=register",
      );
    }
    void capture();
    return () => {
      cancelled = true;
    };
  }, [code, settled, user.data, user.isSuccess, router]);

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-3 bg-background px-6 text-center">
      <Loader2
        className="h-6 w-6 animate-spin text-muted-foreground"
        aria-hidden
      />
      <p className="text-sm text-muted-foreground" role="status">
        {t("referrals.link.redirecting")}
      </p>
    </main>
  );
}
