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
  const { t, locale } = useTranslations();
  const { toast } = useToast();
  const user = useCurrentUser();
  const setReferrer = useSetMyReferrer();
  const sent = useRef(false);
  // The code the switch question is about. Kept after the answer, with the
  // name shown, so the dialog does not change text while it closes.
  const [pending, setPending] = useState<CapturedReferral | null>(null);
  const [open, setOpen] = useState(false);
  const [answeredName, setAnsweredName] = useState<string | null>(null);
  // The button's click and the dialog's close both fire on an answer: the ref
  // makes the first one count.
  const pendingRef = useRef<CapturedReferral | null>(null);
  const current = useMyReferrer(pending !== null);

  const signedInCustomer =
    user.isSuccess && !!user.data && !isAdminRole(user.data.role);

  useEffect(() => {
    if (!signedInCustomer || sent.current) return;
    const captured = readReferralCode();
    if (!captured) return;
    sent.current = true;
    setReferrer.mutate(
      { code: captured.code, source: captured.source },
      {
        onSuccess: () => {
          clearReferralCode();
          toast({
            title: t(`${K}.addedTitle`),
            description: t(`${K}.addedDescription`, { code: captured.code }),
          });
        },
        onError: (error) => {
          if (error.code === "CODE_ALREADY_SET") {
            pendingRef.current = captured;
            setPending(captured);
            setOpen(true);
            return;
          }
          // A refusal the customer cannot fix by trying again: drop the code.
          // A network failure keeps it for the next page load.
          if (error.status && error.status < 500) clearReferralCode();
          toast({
            variant: "destructive",
            title: t(`${K}.failedTitle`),
            description: referralErrorMessage(error, t, locale),
          });
        },
      },
    );
    // setReferrer, t and toast change identity on re-render; the ref keeps
    // this to one attempt per page load.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- run once when signed in
  }, [signedInCustomer]);

  const liveName = current.data?.referrer_masked_name ?? null;

  const answer = (switchCode: boolean) => {
    const captured = pendingRef.current;
    pendingRef.current = null;
    if (!captured) return;
    setAnsweredName(liveName);
    setOpen(false);
    if (!switchCode) {
      clearReferralCode();
      return;
    }
    setReferrer.mutate(
      { code: captured.code, source: captured.source, confirm_switch: true },
      {
        onSuccess: () => {
          clearReferralCode();
          toast({
            title: t(`${K}.switchedTitle`),
            description: t(`${K}.addedDescription`, { code: captured.code }),
          });
        },
        onError: (error) => {
          if (error.status && error.status < 500) clearReferralCode();
          toast({
            variant: "destructive",
            title: t(`${K}.failedTitle`),
            description: referralErrorMessage(error, t, locale),
          });
        },
      },
    );
  };

  const currentName = open ? liveName : answeredName;

  return (
    <AlertDialog
      open={open}
      onOpenChange={(open) => {
        if (!open) answer(false);
      }}
    >
      <AlertDialogContent className="sm:max-w-md">
        <AlertDialogHeader>
          <AlertDialogTitle>{t(`${K}.switchTitle`)}</AlertDialogTitle>
          <AlertDialogDescription className="[overflow-wrap:anywhere]">
            {currentName
              ? t(`${K}.switchDescriptionNamed`, {
                  name: currentName,
                  code: pending?.code ?? "",
                })
              : t(`${K}.switchDescription`, { code: pending?.code ?? "" })}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel onClick={() => answer(false)}>
            {t(`${K}.keepCurrent`)}
          </AlertDialogCancel>
          <AlertDialogAction type="button" onClick={() => answer(true)}>
            {t(`${K}.switchConfirm`)}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
