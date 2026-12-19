"use client";

import { Check, Copy, Gift, Share2, UserCheck, UserPlus } from "lucide-react";
import { useState } from "react";
import QRCode from "react-qr-code";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { useTranslations } from "@/lib/i18n";
import { SITE_URL } from "@/lib/site";
import { CONTROL_HOVER } from "@/lib/ui-tokens";
import { cn } from "@/lib/utils";
import type { ReferralMe } from "@/services/referrals.service";

const K = "referrals.code";

// The signed-in user's code, link and QR, and how many customers came through
// them: counts only, never who (attribution.md rule 17).
export function MyCodeCard({ me }: { me: ReferralMe }) {
  const { t } = useTranslations();
  const { toast } = useToast();
  const [copied, setCopied] = useState<"code" | "link" | null>(null);
  // The public address, the same one the SEO canonicals use.
  const link = me.link_path ? `${SITE_URL}${me.link_path}` : null;
  const canShare =
    typeof navigator !== "undefined" && typeof navigator.share === "function";

  const copy = async (value: string, what: "code" | "link") => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(what);
      setTimeout(() => setCopied(null), 2000);
    } catch {
      toast({ variant: "destructive", title: t(`${K}.copyFailed`) });
    }
  };

  const share = async () => {
    if (!link) return;
    try {
      await navigator.share({ title: t(`${K}.shareTitle`), url: link });
    } catch {
      // The visitor closed the share sheet: nothing to do.
    }
  };

  return (
    <Card className="p-6 md:p-8">
      <div className="grid gap-8 md:grid-cols-[1fr_auto] md:items-start">
        <div className="min-w-0 space-y-6">
          <div className="space-y-1">
            <h2 className="flex items-center gap-2.5 text-lg font-semibold text-foreground">
              <Gift className="h-5 w-5 text-primary" />
              {t(`${K}.title`)}
            </h2>
            <p className="max-w-xl text-sm text-muted-foreground">
              {me.is_staff ? t(`${K}.descriptionStaff`) : t(`${K}.description`)}
            </p>
          </div>

          <div className="space-y-2">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              {t(`${K}.codeLabel`)}
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <p className="font-mono text-3xl font-bold tracking-[0.2em] text-foreground">
                {me.code}
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className={cn("rounded-full", CONTROL_HOVER)}
                onClick={() => me.code && void copy(me.code, "code")}
              >
                {copied === "code" ? (
                  <Check className="h-4 w-4" />
                ) : (
                  <Copy className="h-4 w-4" />
                )}
                {copied === "code" ? t(`${K}.copied`) : t(`${K}.copyCode`)}
              </Button>
            </div>
          </div>

          {link && (
            <div className="space-y-2">
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {t(`${K}.linkLabel`)}
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <p className="min-w-0 break-all rounded-lg border border-border bg-muted/30 px-3 py-2 font-mono text-sm text-foreground">
                  {link}
                </p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className={cn("rounded-full", CONTROL_HOVER)}
                  onClick={() => void copy(link, "link")}
                >
                  {copied === "link" ? (
                    <Check className="h-4 w-4" />
                  ) : (
                    <Copy className="h-4 w-4" />
                  )}
                  {copied === "link" ? t(`${K}.copied`) : t(`${K}.copyLink`)}
                </Button>
                {canShare && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className={cn("rounded-full", CONTROL_HOVER)}
                    onClick={() => void share()}
                  >
                    <Share2 className="h-4 w-4" />
                    {t(`${K}.share`)}
                  </Button>
                )}
              </div>
            </div>
          )}

          <dl className="grid max-w-md grid-cols-2 gap-3">
            <div className="rounded-xl border border-border/60 bg-muted/20 p-4">
              <dt className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <UserCheck className="h-3.5 w-3.5" />
                {t(`${K}.lockedCount`)}
              </dt>
              <dd className="mt-1 text-2xl font-semibold text-foreground">
                {me.referred_locked_count}
              </dd>
            </div>
            <div className="rounded-xl border border-border/60 bg-muted/20 p-4">
              <dt className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <UserPlus className="h-3.5 w-3.5" />
                {t(`${K}.openCount`)}
              </dt>
              <dd className="mt-1 text-2xl font-semibold text-foreground">
                {me.referred_open_count}
              </dd>
            </div>
          </dl>
          <p className="max-w-xl text-xs text-muted-foreground">
            {t(`${K}.countsHint`)}
          </p>
        </div>

        {link && (
          <div className="flex flex-col items-center gap-2">
            <div
              // eslint-disable-next-line no-restricted-syntax -- a QR code needs a light quiet zone to scan in dark mode
              className="rounded-2xl border border-border/40 bg-white p-4 shadow-sm"
            >
              <QRCode value={link} size={168} />
            </div>
            <p className="text-xs text-muted-foreground">{t(`${K}.qrHint`)}</p>
          </div>
        )}
      </div>
    </Card>
  );
}
