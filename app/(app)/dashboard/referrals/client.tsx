"use client";

import { m } from "framer-motion";
import { CalendarClock, Hourglass, Loader2 } from "lucide-react";
import { Card } from "@/components/ui/card";
import { useReferralMe } from "@/hooks/use-referrals";
import { fadeInUpProps, pageTransitionProps } from "@/lib/animations";
import { formatDate } from "@/lib/format-date";
import { useTranslations } from "@/lib/i18n";
import {
  PLACEHOLDER_AGREEMENT_VERSIONS,
  type ReferralMe,
} from "@/services/referrals.service";
import { AgreementCard } from "./_components/AgreementCard";
import { MyCodeCard } from "./_components/MyCodeCard";
import { MyReferrerCard } from "./_components/MyReferrerCard";
import { PayoutCard } from "./_components/PayoutCard";
import { StatementsCard } from "./_components/StatementsCard";

const K = "referrals";

/**
 * /dashboard/referrals: the referral programme for everyone who refers
 * (docs/specs/referrals/). One code per account; staff refer from their own
 * personal account. A customer accepts the referral agreement before their
 * code is shown; staff never do (Q-034).
 *
 * What the page shows depends on GET /referrals/me:
 *   code set                     → code, link, QR, payout, statements
 *   customer, agreement to sign  → the agreement (unless it is the
 *                                  placeholder text, which is not offered)
 *   otherwise                    → customer codes are not open yet
 * "Who referred you" is shown to everyone: any customer may enter a code
 * someone gave them, until their first disbursement.
 */
export function ReferralsClient() {
  const { t, locale } = useTranslations();
  const me = useReferralMe();

  return (
    <m.div {...pageTransitionProps} className="space-y-6 md:space-y-8">
      <m.header {...fadeInUpProps}>
        <h1 className="text-3xl font-bold tracking-tight text-foreground">
          {t(`${K}.title`)}
        </h1>
        <p className="mt-1.5 max-w-2xl text-sm text-muted-foreground">
          {t(`${K}.subtitle`)}
        </p>
      </m.header>

      {me.isLoading && (
        <div className="flex justify-center py-10">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      )}
      {me.isError && (
        <p role="alert" className="text-sm text-destructive">
          {t(`${K}.loadFailed`)}
        </p>
      )}

      {me.data && (
        <>
          {me.data.paused_from && (
            <p className="flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-700 dark:text-amber-400">
              <CalendarClock className="mt-0.5 h-4 w-4 shrink-0" />
              {t(`${K}.paused`, {
                date: formatDate(me.data.paused_from, locale),
              })}
            </p>
          )}
          <ProgrammeSection me={me.data} />
          {me.data.code && (
            <>
              <PayoutCard me={me.data} />
              <StatementsCard />
            </>
          )}
        </>
      )}

      <MyReferrerCard />
    </m.div>
  );
}

function ProgrammeSection({ me }: { me: ReferralMe }) {
  if (me.code) return <MyCodeCard me={me} />;
  const canAccept =
    !me.is_staff &&
    me.agreement_required &&
    !PLACEHOLDER_AGREEMENT_VERSIONS.has(me.agreement_version);
  if (canAccept) return <AgreementCard />;
  return <NotOpenCard accepted={!me.agreement_required && !me.is_staff} />;
}

// Customer codes stay off until the final agreement is in the app in both
// languages and an admin switches them on.
function NotOpenCard({ accepted }: { accepted: boolean }) {
  const { t } = useTranslations();
  return (
    <Card className="p-6 md:p-8">
      <h2 className="flex items-center gap-2.5 text-lg font-semibold text-foreground">
        <Hourglass className="h-5 w-5 text-primary" />
        {t(`${K}.notOpen.title`)}
      </h2>
      <p className="mt-1 max-w-xl text-sm text-muted-foreground">
        {accepted
          ? t(`${K}.notOpen.descriptionAccepted`)
          : t(`${K}.notOpen.description`)}
      </p>
    </Card>
  );
}
