"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { LoaderCircle, MessageCircle, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { useCurrentUser } from "@/hooks/use-authentication";
import {
  useClientAssistantStatus,
  useSendClientAssistantMessage,
} from "@/hooks/use-client-assistant";
import { useTranslations } from "@/lib/i18n";
import type { SelectableRole } from "@/services/authentication.service";
import type { ClientAssistantTurn } from "@/services/client-assistant.service";

const MAX_MESSAGE_LENGTH = 2_000;

export function ClientAssistant() {
  const { data: user, isError } = useCurrentUser();
  if (isError || !user || (user.role !== "SME" && user.role !== "INVESTOR"))
    return null;
  return <ClientChat key={user.id} userId={user.id} role={user.role} />;
}

function ClientChat({
  userId,
  role,
}: {
  userId: string;
  role: SelectableRole;
}) {
  const { t, locale } = useTranslations();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [includeDashboard, setIncludeDashboard] = useState(false);
  const [turns, setTurns] = useState<
    (ClientAssistantTurn & { includeDashboard: boolean })[]
  >([]);
  const logRef = useRef<HTMLDivElement>(null);
  const composerRef = useRef<HTMLTextAreaElement>(null);
  const status = useClientAssistantStatus(userId, open);
  const send = useSendClientAssistantMessage(userId);
  const exhausted = status.data?.remaining_messages === 0;
  const error = send.error;
  const visibleTurns = turns.filter(
    (turn) => turn.includeDashboard === includeDashboard,
  );

  useEffect(() => {
    if (open && logRef.current)
      logRef.current.scrollTop = logRef.current.scrollHeight;
  }, [open, includeDashboard, visibleTurns.length, send.isPending]);

  if (error?.code === "CLIENT_ASSISTANT_SESSION_CHANGED") return null;
  if (!status.data?.enabled && !open) return null;

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const question = draft.trim();
    if (!question || send.isPending || exhausted || !status.data?.enabled)
      return;

    send.mutate(
      {
        account_id: userId,
        message: question,
        language: locale,
        include_dashboard: includeDashboard,
        history: visibleTurns
          .slice(-4)
          .map(({ question, answer }) => ({ question, answer })),
      },
      {
        onSuccess: ({ answer }) => {
          setTurns((previous) => [
            ...previous,
            { question, answer, includeDashboard },
          ]);
          setDraft("");
        },
      },
    );
  }

  const accountQuestion = t(
    role === "SME"
      ? "clientAssistant.smeQuestion"
      : "clientAssistant.investorQuestion",
  );
  const starter = includeDashboard
    ? accountQuestion
    : t("clientAssistant.fundlokQuestion");
  let errorText = null;
  if (exhausted) {
    errorText = t("clientAssistant.limit");
  } else if (error?.code === "CONSENT_REQUIRED") {
    errorText = t("clientAssistant.consentRequired");
  } else if (error && error.code !== "CLIENT_ASSISTANT_RATE_LIMITED") {
    errorText = t("clientAssistant.failed");
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) void status.refetch();
      }}
    >
      <DialogTrigger asChild>
        <Button className="fixed right-4 bottom-4 z-40 rounded-full px-4 shadow-lg sm:right-6 sm:bottom-6">
          <MessageCircle aria-hidden="true" />
          {t("clientAssistant.title")}
        </Button>
      </DialogTrigger>
      <DialogContent className="flex h-[min(42rem,calc(100dvh-2rem))] flex-col gap-0 overflow-hidden p-0">
        <header className="border-b px-5 py-4 pr-12">
          <DialogTitle className="text-lg">
            {t("clientAssistant.title")}
          </DialogTitle>
          <DialogDescription className="mt-1 text-xs">
            {t("clientAssistant.description")}
          </DialogDescription>
        </header>

        <div
          ref={logRef}
          role="log"
          aria-label={t("clientAssistant.conversation")}
          className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto overscroll-contain px-5 py-4 text-sm"
        >
          {visibleTurns.length === 0 && !send.isPending && (
            <Button
              type="button"
              variant="outline"
              className="h-auto max-w-full self-start whitespace-normal text-left"
              onClick={() => {
                setDraft(starter);
                composerRef.current?.focus();
              }}
            >
              {starter}
            </Button>
          )}
          {visibleTurns.map(({ question, answer }, index) => (
            <div key={index} className="flex flex-col gap-2">
              <p className="max-w-[90%] self-end whitespace-pre-wrap break-words rounded-2xl bg-primary px-3 py-2 text-primary-foreground">
                <span className="sr-only">{t("clientAssistant.you")} </span>
                {question}
              </p>
              <p className="max-w-[95%] self-start whitespace-pre-wrap break-words rounded-2xl bg-muted px-3 py-2">
                <span className="sr-only">{t("clientAssistant.title")} </span>
                {answer}
              </p>
            </div>
          ))}
          {send.isPending && (
            <p className="flex items-center gap-2 text-muted-foreground">
              <LoaderCircle
                aria-hidden="true"
                className="size-4 animate-spin"
              />
              {t("clientAssistant.waiting")}
            </p>
          )}
        </div>

        <form
          onSubmit={onSubmit}
          className="flex flex-col gap-2 border-t px-5 py-4"
        >
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={includeDashboard}
              disabled={send.isPending}
              onChange={(event) => setIncludeDashboard(event.target.checked)}
              className="size-4 accent-primary"
            />
            {t("clientAssistant.includeDashboard")}
          </label>
          {errorText && (
            <p role="alert" className="text-sm text-destructive">
              {errorText}
            </p>
          )}
          <div className="flex items-end gap-2">
            <Textarea
              ref={composerRef}
              value={draft}
              maxLength={MAX_MESSAGE_LENGTH}
              onChange={(event) => {
                if (error && !send.isPending) send.reset();
                setDraft(event.target.value);
              }}
              readOnly={send.isPending}
              aria-label={t("clientAssistant.question")}
              placeholder={t("clientAssistant.question")}
              rows={2}
              className="max-h-28 resize-none"
            />
            <Button
              type="submit"
              size="icon"
              aria-label={t("clientAssistant.send")}
              disabled={
                !draft.trim() ||
                send.isPending ||
                exhausted ||
                !status.data?.enabled
              }
            >
              <Send aria-hidden="true" />
            </Button>
          </div>
          {status.data && (
            <p className="text-xs text-muted-foreground" aria-live="polite">
              {t("clientAssistant.remaining").replace(
                "{count}",
                String(status.data.remaining_messages),
              )}
            </p>
          )}
        </form>
      </DialogContent>
    </Dialog>
  );
}
