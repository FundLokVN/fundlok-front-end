"use client";

import { useState } from "react";
import { Loader2, Lock, UserRound } from "lucide-react";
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
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useMyReferrer, useSetMyReferrer } from "@/hooks/use-referrals";
import { useToast } from "@/hooks/use-toast";
import { formatDate } from "@/lib/format-date";
import { useTranslations } from "@/lib/i18n";
import { normaliseReferralCode } from "@/lib/referral-capture";
import { referralErrorMessage } from "@/lib/referral-errors";

const K = "referrals.referrer";

// Who referred the signed-in user. A customer can add or change the code
// until their first disbursement, when it locks for good (attribution.md
// rule 5). Only a masked name is ever shown.
export function MyReferrerCard() {
  const { t, locale } = useTranslations();
  const { toast } = useToast();
  const referrer = useMyReferrer();
  const setReferrer = useSetMyReferrer();
  const [code, setCode] = useState("");
  const [editing, setEditing] = useState(false);
  // The switch waiting for the customer's answer: the code and who it would
  // replace, captured when asked so the dialog keeps its text while closing.
  const [confirm, setConfirm] = useState<{
    code: string;
    name: string | null;
  } | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const send = (value: string, confirmSwitch: boolean) => {
    setReferrer.mutate(
      { code: value, source: "ACCOUNT", confirm_switch: confirmSwitch },
      {
        onSuccess: () => {
          setCode("");
          setEditing(false);
          toast({
            title: t(`${K}.savedTitle`),
            description: t(`${K}.savedDescription`, { code: value }),
          });
        },
        onError: (error) => {
          if (error.code === "CODE_ALREADY_SET") {
            setConfirm({
              code: value,
              name: referrer.data?.referrer_masked_name ?? null,
            });
            setConfirmOpen(true);
            return;
          }
          toast({
            variant: "destructive",
            title: t(`${K}.failedTitle`),
            description: referralErrorMessage(error, t, locale),
          });
        },
      },
    );
  };

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const value = normaliseReferralCode(code);
    if (value) send(value, false);
  };

  const data = referrer.data;
  const canEdit = data?.status !== "LOCKED";

  return (
    <Card className="p-6 md:p-8">
      <div className="mb-5 space-y-1">
        <h2 className="flex items-center gap-2.5 text-lg font-semibold text-foreground">
          <UserRound className="h-5 w-5 text-primary" />
          {t(`${K}.title`)}
        </h2>
        <p className="max-w-xl text-sm text-muted-foreground">
          {t(`${K}.description`)}
        </p>
      </div>

      {referrer.isLoading && (
        <div className="flex justify-center py-4">
          <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
        </div>
      )}
      {referrer.isError && (
        <p role="alert" className="text-sm text-destructive">
          {t(`${K}.loadFailed`)}
        </p>
      )}

      {data && data.status !== "NONE" && (
        <div className="rounded-xl border border-border/60 bg-muted/20 p-4">
          <p className="text-sm text-foreground">
            {t(`${K}.referredBy`, {
              name: data.referrer_masked_name ?? t(`${K}.someone`),
            })}
          </p>
          {data.status === "LOCKED" ? (
            <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
              <Lock className="h-3.5 w-3.5" />
              {data.locked_at
                ? t(`${K}.lockedOn`, {
                    date: formatDate(data.locked_at, locale),
                  })
                : t(`${K}.locked`)}
            </p>
          ) : (
            <p className="mt-1 text-xs text-muted-foreground">
              {t(`${K}.openHint`)}
            </p>
          )}
        </div>
      )}

      {data && data.status === "NONE" && (
        <p className="text-sm text-muted-foreground">{t(`${K}.none`)}</p>
      )}

      {data && canEdit && (data.status === "NONE" || editing) && (
        <form onSubmit={submit} className="mt-4 flex max-w-md flex-col gap-2">
          <Label htmlFor="referral-code-input">{t(`${K}.codeLabel`)}</Label>
          <div className="flex gap-2">
            <Input
              id="referral-code-input"
              value={code}
              onChange={(event) => setCode(event.target.value)}
              placeholder={t(`${K}.codePlaceholder`)}
              className="uppercase"
              autoComplete="off"
              autoCapitalize="characters"
              maxLength={64}
              disabled={setReferrer.isPending}
            />
            <Button
              type="submit"
              className="rounded-full"
              disabled={!code.trim() || setReferrer.isPending}
            >
              {setReferrer.isPending && (
                <Loader2 className="h-4 w-4 animate-spin" />
              )}
              {data.status === "NONE" ? t(`${K}.add`) : t(`${K}.change`)}
            </Button>
          </div>
        </form>
      )}

      {data && data.status === "OPEN" && !editing && (
        <Button
          type="button"
          variant="link"
          className="mt-2 h-auto px-0"
          onClick={() => setEditing(true)}
        >
          {t(`${K}.changeCode`)}
        </Button>
      )}

      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent className="sm:max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle>
              {t("referrals.capture.switchTitle")}
            </AlertDialogTitle>
            <AlertDialogDescription className="[overflow-wrap:anywhere]">
              {confirm?.name
                ? t("referrals.capture.switchDescriptionNamed", {
                    name: confirm.name,
                    code: confirm.code,
                  })
                : t("referrals.capture.switchDescription", {
                    code: confirm?.code ?? "",
                  })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>
              {t("referrals.capture.keepCurrent")}
            </AlertDialogCancel>
            <AlertDialogAction
              type="button"
              onClick={() => {
                if (confirm) send(confirm.code, true);
              }}
            >
              {t("referrals.capture.switchConfirm")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  );
}
