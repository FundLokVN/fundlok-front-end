"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import {
  useAdminInvestorTransfer,
  useReviewDuplicateReceipt,
} from "@/hooks/use-admin-funding";
import { useCurrentUser } from "@/hooks/use-authentication";
import { useToast } from "@/hooks/use-toast";
import { useTranslations } from "@/lib/i18n";
import { formatCurrency } from "@/lib/format-currency";
import { formatDateTime } from "@/lib/format-date";
import type { ApiError } from "@/lib/types";
import {
  DUPLICATE_NOTE_MAX,
  type AdminDuplicateReceipt,
} from "@/services/admin-funding.service";
import { OriginBadge } from "./DuplicateReceipts";
import { ReceiptViewer } from "./ReceiptViewer";
import { transferErrorMessage } from "./transfer-errors";

const K = "admin.transactions.duplicates";

// One refused receipt next to where it was first used, so staff can tell a
// wrong file picked twice from someone else's receipt. Closing it takes a
// note, moves no money and changes no investment; the ticket itself is still
// decided on the Transfers tab. Staff never close their own.
export function DuplicateReceiptSheet({
  duplicate,
  onClose,
  onReviewed,
}: {
  duplicate: AdminDuplicateReceipt | null;
  onClose: () => void;
  onReviewed: (duplicateEventId: string) => void;
}) {
  const { t, locale } = useTranslations();
  const { data: me } = useCurrentUser();

  return (
    <Sheet
      open={duplicate !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <SheetContent className="w-full overflow-y-auto sm:max-w-xl">
        <SheetHeader>
          <SheetTitle>{t(`${K}.sheetTitle`)}</SheetTitle>
          <SheetDescription>
            {duplicate ? t(`${K}.explain.${duplicate.duplicate_type}`) : null}
          </SheetDescription>
        </SheetHeader>

        {duplicate && (
          // Keyed so another row starts with closed receipts and a clean note.
          <div
            key={duplicate.duplicate_event_id}
            className="space-y-6 px-4 pb-8"
          >
            <section className="space-y-3">
              <h3 className="text-sm font-semibold">{t(`${K}.thisUpload`)}</h3>
              <Investment
                trancheId={duplicate.tranche_id}
                memo={duplicate.reference_code}
              >
                <Row label={t(`${K}.amount`)}>
                  <span className="tabular-nums">
                    {formatCurrency(duplicate.amount_vnd, locale)}
                  </span>
                </Row>
                <Row label={t(`${K}.uploaded`)}>
                  {formatDateTime(duplicate.occurred_at, locale)}
                </Row>
              </Investment>
              {duplicate.duplicate_type === "FILE" ? (
                <Hint>
                  {t(
                    duplicate.original?.has_receipt
                      ? `${K}.fileNotKept`
                      : `${K}.fileNotKeptOnly`,
                  )}
                </Hint>
              ) : (
                <Receipt
                  transferId={duplicate.transfer_id}
                  hasReceipt={duplicate.has_receipt}
                />
              )}
            </section>

            <Separator />

            <section className="space-y-3">
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-sm font-semibold">{t(`${K}.firstUse`)}</h3>
                <OriginBadge duplicate={duplicate} />
              </div>
              {duplicate.original ? (
                <>
                  {duplicate.original.kind !== "DISBURSEMENT" && (
                    <Hint>{t(`${K}.notInvestment`)}</Hint>
                  )}
                  <Investment
                    trancheId={duplicate.original.tranche_id}
                    memo={duplicate.original.reference_code}
                  />
                  <Receipt
                    transferId={duplicate.original.transfer_id}
                    hasReceipt={duplicate.original.has_receipt}
                  />
                </>
              ) : (
                <Hint>{t(`${K}.originalMissing`)}</Hint>
              )}
            </section>

            <Separator />

            {me?.id === duplicate.investor_id ? (
              <Hint>{t("admin.transactions.sheet.ownTransfer")}</Hint>
            ) : (
              <CloseForm
                duplicateEventId={duplicate.duplicate_event_id}
                myId={me?.id}
                onReviewed={onReviewed}
              />
            )}
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}

// Whose investment it is. The queue carries only memos, so the names come from
// the ticket; without them the memo still identifies it.
function Investment({
  trancheId,
  memo,
  children,
}: {
  trancheId: string;
  memo: string;
  children?: React.ReactNode;
}) {
  const { t } = useTranslations();
  const { data, isError } = useAdminInvestorTransfer(trancheId);
  return (
    <>
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-xs">
        <Row label={t("admin.transactions.table.memo")}>
          <span className="font-mono">{memo}</span>
        </Row>
        {data && (
          <>
            <Row label={t("admin.transactions.table.investor")}>
              <span className="break-words">
                {data.investor_full_name
                  ? `${data.investor_full_name} · ${data.investor_email}`
                  : data.investor_email}
              </span>
            </Row>
            <Row label={t("admin.transactions.table.project")}>
              {data.project_name}
            </Row>
          </>
        )}
        {children}
      </dl>
      {isError && <Hint>{t(`${K}.detailsFailed`)}</Hint>}
    </>
  );
}

function Receipt({
  transferId,
  hasReceipt,
}: {
  transferId: string | null;
  hasReceipt: boolean;
}) {
  const { t } = useTranslations();
  return transferId && hasReceipt ? (
    <ReceiptViewer transferId={transferId} filename={null} />
  ) : (
    <Hint>{t(`${K}.noReceipt`)}</Hint>
  );
}

function CloseForm({
  duplicateEventId,
  myId,
  onReviewed,
}: {
  duplicateEventId: string;
  myId: string | undefined;
  onReviewed: (duplicateEventId: string) => void;
}) {
  const { t, locale } = useTranslations();
  const { toast } = useToast();
  const { mutateAsync: review, isPending } = useReviewDuplicateReceipt();
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const text = note.trim();
    if (!text) {
      setError(t(`${K}.noteRequired`));
      return;
    }
    setError(null);
    try {
      const done = await review({ duplicateEventId, note: text });
      // The first review stands, so say so when it was not this one (someone
      // else's, or this admin's own from another tab).
      toast(
        done.reviewed_by === myId && done.note === text
          ? { title: t(`${K}.closed`) }
          : {
              title: t(`${K}.alreadyClosed`),
              description: t(`${K}.alreadyClosedBody`),
            },
      );
      onReviewed(duplicateEventId);
    } catch (err) {
      toast({
        variant: "destructive",
        title: t(`${K}.failed`),
        description: transferErrorMessage(err as ApiError, t, locale),
      });
    }
  };

  return (
    <form onSubmit={submit} noValidate className="space-y-3">
      <div className="space-y-1">
        <h3 className="text-sm font-semibold">{t(`${K}.closeHeading`)}</h3>
        <Hint>{t(`${K}.closeHelp`)}</Hint>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="duplicate-note">{t(`${K}.noteLabel`)}</Label>
        <Textarea
          id="duplicate-note"
          rows={3}
          maxLength={DUPLICATE_NOTE_MAX}
          placeholder={t(`${K}.notePlaceholder`)}
          value={note}
          onChange={(event) => setNote(event.target.value)}
          aria-invalid={error !== null}
          aria-describedby={error ? "duplicate-note-error" : undefined}
        />
        {error && (
          <p
            id="duplicate-note-error"
            role="alert"
            className="text-xs text-destructive"
          >
            {error}
          </p>
        )}
      </div>
      <Button type="submit" disabled={isPending} className="w-full sm:w-auto">
        {isPending && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
        {t(isPending ? `${K}.submitting` : `${K}.submit`)}
      </Button>
    </form>
  );
}

function Hint({ children }: { children: React.ReactNode }) {
  return (
    <p className="text-xs leading-relaxed text-muted-foreground">{children}</p>
  );
}

function Row({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <>
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="min-w-0 text-foreground">{children}</dd>
    </>
  );
}
