"use client";

import { useState } from "react";
import { AlertCircle, Download, FileCheck2, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  useInvestorAgreement,
  useSignedInvestorAgreement,
  useTrancheContractPdf,
} from "@/hooks/use-funding";
import { useObjectUrl } from "@/hooks/use-object-url";
import { formatDate } from "@/lib/format-date";
import { useTranslations } from "@/lib/i18n";
import type { ApiError } from "@/lib/types";

const K = "investConfirm.signedContracts";

type PdfFile = { blob: Blob; filename: string | null };

interface PdfRowProps {
  title: string;
  note: string;
  testId: string;
  fallbackName: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  file: PdfFile | undefined;
  error: ApiError | null;
  /** Shown instead of the generic failure when the backend says 409. */
  notReadyText?: string;
}

/** One signed document: a line with View, and a dialog with the PDF and Download. */
function PdfRow({
  title,
  note,
  testId,
  fallbackName,
  open,
  onOpenChange,
  file,
  error,
  notReadyText,
}: PdfRowProps) {
  const { t } = useTranslations();
  const url = useObjectUrl(file?.blob ?? null);
  const filename = file?.filename ?? fallbackName;
  const failure =
    error && error.status === 409 && notReadyText
      ? notReadyText
      : t(`${K}.loadFailed`);

  return (
    <li
      className="flex flex-wrap items-center justify-between gap-2"
      data-testid={testId}
    >
      <div className="min-w-0">
        <p className="text-sm font-medium text-foreground">{title}</p>
        <p className="text-xs text-muted-foreground">{note}</p>
      </div>
      <Button
        type="button"
        size="sm"
        variant="outline"
        className="h-8 text-xs"
        onClick={() => onOpenChange(true)}
      >
        {t(`${K}.view`)}
      </Button>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            <DialogDescription>{note}</DialogDescription>
          </DialogHeader>
          <div className="flex h-[65vh] items-center justify-center overflow-hidden rounded-lg border bg-muted/30">
            {error ? (
              <p
                role="alert"
                className="flex items-center gap-2 px-4 text-sm text-foreground"
              >
                <AlertCircle className="h-4 w-4 shrink-0 text-destructive" />
                {failure}
              </p>
            ) : url ? (
              <iframe
                src={`${url}#view=FitH`}
                title={title}
                className="h-full w-full bg-background"
                data-testid={`${testId}-preview`}
              />
            ) : (
              <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
            )}
          </div>
          {url && (
            <Button
              asChild
              variant="outline"
              size="sm"
              className="w-fit gap-1.5"
            >
              <a href={url} download={filename}>
                <Download className="h-3.5 w-3.5" />
                {t(`${K}.download`)}
              </a>
            </Button>
          )}
        </DialogContent>
      </Dialog>
    </li>
  );
}

/**
 * The two documents a lender signed for one investment, to reopen at any
 * time: their own loan contract for this ticket (made on Day 13, signed by
 * the business and by them on Day 14) and the Investor Service Agreement
 * with FundLok (signed once, and it covers every investment). Each PDF is
 * fetched only when its dialog opens.
 */
export function SignedContracts({ trancheId }: { trancheId: string }) {
  const { t, locale } = useTranslations();
  const [contractOpen, setContractOpen] = useState(false);
  const [agreementOpen, setAgreementOpen] = useState(false);
  const agreement = useInvestorAgreement();
  const signedAt = agreement.data?.signed_at ?? null;
  const contract = useTrancheContractPdf(trancheId, contractOpen);
  const signedAgreement = useSignedInvestorAgreement(signedAt, agreementOpen);

  return (
    <section
      className="space-y-3 rounded-xl border bg-muted/20 p-4"
      aria-labelledby={`signed-contracts-${trancheId}`}
      data-testid="signed-contracts"
    >
      <div className="flex items-center gap-2">
        <FileCheck2 className="h-4 w-4 shrink-0 text-primary" />
        <h3
          id={`signed-contracts-${trancheId}`}
          className="text-sm font-semibold text-foreground"
        >
          {t(`${K}.title`)}
        </h3>
      </div>
      <ul className="space-y-3">
        <PdfRow
          title={t(`${K}.loanContract`)}
          note={t(`${K}.loanContractNote`)}
          testId="signed-contracts-loan"
          fallbackName="FundLok-hop-dong-cho-vay.pdf"
          open={contractOpen}
          onOpenChange={setContractOpen}
          file={contract.data}
          error={contract.error}
          notReadyText={t(`${K}.loanContractNotReady`)}
        />
        {signedAt && (
          <PdfRow
            title={t(`${K}.agreement`)}
            note={t(`${K}.agreementNote`, {
              date: formatDate(signedAt, locale),
            })}
            testId="signed-contracts-agreement"
            fallbackName="FundLok-hop-dong-dich-vu-da-ky.pdf"
            open={agreementOpen}
            onOpenChange={setAgreementOpen}
            file={signedAgreement.data}
            error={signedAgreement.error}
          />
        )}
      </ul>
    </section>
  );
}
