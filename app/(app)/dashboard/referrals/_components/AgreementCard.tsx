"use client";

import { useState } from "react";
import { FileSignature, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  useAcceptReferralAgreement,
  useReferralAgreement,
} from "@/hooks/use-referrals";
import { useToast } from "@/hooks/use-toast";
import { useTranslations } from "@/lib/i18n";
import { referralErrorMessage } from "@/lib/referral-errors";
import type { AgreementLanguage } from "@/services/referrals.service";
import { AgreementText } from "./AgreementText";

const K = "referrals.agreement";

// The referral agreement a customer accepts before their code is shown
// (agreement clause 3.2, brief Q9). The acceptance sends back the version and
// hash of the exact text on screen, in the language it was read in.
export function AgreementCard() {
  const { t, locale } = useTranslations();
  const { toast } = useToast();
  const language: AgreementLanguage = locale === "vi" ? "vi" : "en";
  const agreement = useReferralAgreement(language);
  const accept = useAcceptReferralAgreement();
  const [agreed, setAgreed] = useState(false);

  const submit = () => {
    if (!agreement.data) return;
    accept.mutate(
      {
        agreement_version: agreement.data.agreement_version,
        text_sha256: agreement.data.text_sha256,
        language: agreement.data.language,
      },
      {
        onSuccess: () =>
          toast({
            title: t(`${K}.acceptedTitle`),
            description: t(`${K}.acceptedDescription`),
          }),
        onError: (error) =>
          toast({
            variant: "destructive",
            title: t(`${K}.failedTitle`),
            description: referralErrorMessage(error, t, locale),
          }),
      },
    );
  };

  return (
    <Card className="p-6 md:p-8">
      <div className="mb-4 space-y-1">
        <h2 className="flex items-center gap-2.5 text-lg font-semibold text-foreground">
          <FileSignature className="h-5 w-5 text-primary" />
          {t(`${K}.title`)}
        </h2>
        <p className="max-w-2xl text-sm text-muted-foreground">
          {t(`${K}.description`)}
        </p>
      </div>

      {agreement.isLoading && (
        <div className="flex justify-center py-8">
          <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
        </div>
      )}
      {agreement.isError && (
        <p role="alert" className="text-sm text-destructive">
          {t(`${K}.loadFailed`)}
        </p>
      )}
      {agreement.data && (
        <>
          <ScrollArea className="h-80 rounded-xl border border-border bg-muted/20 p-5">
            <AgreementText text={agreement.data.text} />
          </ScrollArea>
          <p className="mt-2 text-xs text-muted-foreground">
            {t(`${K}.version`, {
              version: agreement.data.agreement_version,
            })}
          </p>
          <div className="mt-5 flex items-start gap-3">
            <Checkbox
              id="referral-agreement-accept"
              checked={agreed}
              onCheckedChange={(value) => setAgreed(value === true)}
              disabled={accept.isPending}
            />
            <Label
              htmlFor="referral-agreement-accept"
              className="text-sm font-normal leading-snug"
            >
              {t(`${K}.checkbox`)}
            </Label>
          </div>
          <Button
            type="button"
            className="mt-5 rounded-full"
            disabled={!agreed || accept.isPending}
            onClick={submit}
          >
            {accept.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
            {t(`${K}.accept`)}
          </Button>
        </>
      )}
    </Card>
  );
}
