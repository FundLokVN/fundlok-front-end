"use client";

import { useEffect, useRef, useState } from "react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useCurrentUser } from "@/hooks/use-authentication";
import { useMyReferrer, useSetMyReferrer } from "@/hooks/use-referrals";
import { useToast } from "@/hooks/use-toast";
import { useTranslations } from "@/lib/i18n";
import {
  clearReferralCode,
  readReferralCode,
  referralOwner,
  type CapturedReferral,
} from "@/lib/referral-capture";
import { referralErrorMessage } from "@/lib/referral-errors";
import { isAdminRole } from "@/services/authentication.service";

const K = "referrals.capture";

// Sends a referral code kept from a /r/{code} link or the sign-up form once
// the visitor is signed in (attribution.md §4: capture is one call after
// sign-in, so email and Google sign-up need no change). Mounted on the pages a
// new customer lands on. If a different code is already on the account, the
// customer is asked before it is switched (409 CODE_ALREADY_SET).
export function ReferralCaptureHandler() {
  const user = useCurrentUser();
  if (!user.isSuccess || !user.data || isAdminRole(user.data.role)) return null;
  return <CustomerCapture key={user.data.id} email={user.data.email} />;
}

function CustomerCapture({ email }: { email: string }) {
  const { t, locale } = useTranslations();
  const { toast } = useToast();
  const setReferrer = useSetMyReferrer();
  const [captured] = useState(() => readReferralCode());
  const [switching, setSwitching] = useState(false);
  const [open, setOpen] = useState(!!captured && !captured.owner);
  const current = useMyReferrer(switching);
  const currentName = current.data?.referrer_masked_name;

  const send = (capture: CapturedReferral, confirmSwitch: boolean) => {
    setReferrer.mutate(
      {
        code: capture.code,
        source: capture.source,
        confirm_switch: confirmSwitch,
      },
      {
        onSuccess: () => {
          clearReferralCode(capture);
          toast({
            title: t(confirmSwitch ? `${K}.switchedTitle` : `${K}.addedTitle`),
            description: t(`${K}.addedDescription`, { code: capture.code }),
          });
        },
        onError: (error) => {
          if (!confirmSwitch && error.code === "CODE_ALREADY_SET") {
            setSwitching(true);
            setOpen(true);
            return;
          }
          if (error.status && error.status < 500) clearReferralCode(capture);
          toast({
            variant: "destructive",
            title: t(`${K}.failedTitle`),
            description: referralErrorMessage(error, t, locale),
          });
        },
      },
    );
  };

  useEffect(() => {
    if (!captured?.owner) return;
    let cancelled = false;
    void referralOwner(email).then((owner) => {
      if (!cancelled && owner === captured.owner) send(captured, false);
    });
    return () => {
      cancelled = true;
    };
    // Only attempt the saved code once for this account.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [captured, email]);

  const accepting = useRef(false);
  if (!captured) return null;
  return (
    <AlertDialog
      open={open}
      onOpenChange={(next) => {
        if (!next && !accepting.current) clearReferralCode(captured);
        accepting.current = false;
        setOpen(next);
      }}
    >
      <AlertDialogContent className="sm:max-w-md">
        <AlertDialogHeader>
          <AlertDialogTitle>
            {t(switching ? `${K}.switchTitle` : `${K}.applyTitle`)}
          </AlertDialogTitle>
          <AlertDialogDescription className="[overflow-wrap:anywhere]">
            {!switching
              ? t(`${K}.applyDescription`, { code: captured.code, email })
              : currentName
                ? t(`${K}.switchDescriptionNamed`, {
                    name: currentName,
                    code: captured.code,
                  })
                : t(`${K}.switchDescription`, { code: captured.code })}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>
            {t(switching ? `${K}.keepCurrent` : "common.cancel")}
          </AlertDialogCancel>
          <AlertDialogAction
            type="button"
            onClick={() => {
              accepting.current = true;
              send(captured, switching);
            }}
          >
            {t(switching ? `${K}.switchConfirm` : `${K}.applyConfirm`)}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
