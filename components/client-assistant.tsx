"use client";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowRight, LoaderCircle, MessageCircle, Send, X } from "lucide-react";
import { useAppearance } from "@/components/appearance-provider";
import { AssistantAnswer } from "@/components/assistant-answer";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Textarea } from "@/components/ui/textarea";
import { useCurrentUser } from "@/hooks/use-authentication";
import {
  useClientAssistantStatus,
  useSendClientAssistantMessage,
} from "@/hooks/use-client-assistant";
import { useTranslations } from "@/lib/i18n";
import type { SelectableRole } from "@/services/authentication.service";
import type {
  ClientAssistantPage,
  ClientAssistantTurn,
} from "@/services/client-assistant.service";

const MAX_MESSAGE_LENGTH = 2_000;
const NEAR_BOTTOM_PX = 24;
const REVEAL_FRAME_MS = 32;
const MIN_REVEAL_MS = 240;
const MAX_REVEAL_MS = 900;

const GUIDE_PAGES = new Map<string, ClientAssistantPage>([
  ["/dashboard", "overview"],
  ["/dashboard/security", "security"],
  ["/dashboard/transactions", "transactions"],
  ["/dashboard/analytics", "analytics"],
  ["/dashboard/settings/profile", "profile"],
  ["/dashboard/settings/appearance", "appearance"],
  ["/project-application", "funding_application"],
  ["/dashboard/projects", "projects"],
  ["/dashboard/invest", "investment"],
]);

function guidePage(pathname: string): ClientAssistantPage | undefined {
  if (/^\/dashboard\/projects\/[^/]+$/.test(pathname)) return "project_details";
  if (/^\/dashboard\/repayments\/[^/]+$/.test(pathname))
    return "repayment_details";
  return GUIDE_PAGES.get(pathname);
}

type ChatTurn = ClientAssistantTurn & {
  includeDashboard: boolean;
  showProjects: boolean;
};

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
  const pathname = usePathname();
  const { reduceMotion } = useAppearance();
  const [open, setOpen] = useState(false);
  const titleId = useId();
  const descriptionId = useId();
  const [draft, setDraft] = useState("");
  const [includeDashboard, setIncludeDashboard] = useState(false);
  // The chat is kept server-side under this id for staff review. Closing the
  // panel keeps it; a page load or account change starts a new one.
  const [conversationId, setConversationId] = useState<string>();
  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const [pendingTurn, setPendingTurn] = useState<ChatTurn>();
  const [reveal, setReveal] = useState<{ turn: ChatTurn; text: string }>();
  const revealTurn = reveal?.turn;
  const logRef = useRef<HTMLDivElement>(null);
  const followReply = useRef(true);
  const composerRef = useRef<HTMLTextAreaElement>(null);
  const status = useClientAssistantStatus(userId, open);
  const send = useSendClientAssistantMessage(userId);
  const appGuidance = status.data?.app_guidance;
  const page = appGuidance && pathname ? guidePage(pathname) : undefined;
  const exhausted = status.data?.remaining_messages === 0;
  const error = send.error;
  const visibleTurns = turns.filter(
    (turn) => turn.includeDashboard === includeDashboard,
  );
  const conversation = pendingTurn
    ? [...visibleTurns, pendingTurn]
    : visibleTurns;

  useEffect(() => {
    if (!revealTurn) return;
    const { answer } = revealTurn;
    const characters =
      typeof Intl.Segmenter === "function"
        ? Array.from(
            new Intl.Segmenter().segment(answer),
            ({ segment }) => segment,
          )
        : Array.from(answer);
    const duration = Math.min(
      MAX_REVEAL_MS,
      Math.max(MIN_REVEAL_MS, characters.length * 14),
    );
    const start = performance.now();
    const timer = window.setInterval(() => {
      const elapsed = performance.now() - start;
      const count = Math.ceil((elapsed / duration) * characters.length);
      const finished = count >= characters.length;
      if (finished) window.clearInterval(timer);
      setReveal((current) => {
        if (current?.turn !== revealTurn) return current;
        if (finished) return undefined;
        return {
          turn: revealTurn,
          text: characters.slice(0, count).join(""),
        };
      });
    }, REVEAL_FRAME_MS);
    return () => window.clearInterval(timer);
  }, [revealTurn]);

  useEffect(() => {
    if (open && followReply.current && logRef.current)
      logRef.current.scrollTop = logRef.current.scrollHeight;
  }, [
    open,
    includeDashboard,
    conversation.length,
    reveal?.text,
    revealTurn,
    reduceMotion,
    send.isPending,
  ]);

  if (error?.code === "CLIENT_ASSISTANT_SESSION_CHANGED") return null;
  if (!status.data?.enabled && !open) return null;

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const question = draft.trim();
    if (
      !question ||
      pendingTurn ||
      send.isPending ||
      exhausted ||
      !status.data?.enabled
    )
      return;

    followReply.current = true;
    setReveal(undefined);
    setPendingTurn({
      question,
      answer: "",
      includeDashboard,
      showProjects: false,
    });
    setDraft("");
    send.mutate(
      {
        account_id: userId,
        ...(conversationId && { conversation_id: conversationId }),
        message: question,
        language: locale,
        ...(page && { page }),
        include_dashboard: includeDashboard,
        history: visibleTurns
          .slice(-4)
          .map(({ question, answer }) => ({ question, answer })),
      },
      {
        onSuccess: ({ answer, show_projects, conversation_id }) => {
          const turn = {
            question,
            answer,
            includeDashboard,
            showProjects: show_projects,
          };
          if (
            answer &&
            !reduceMotion &&
            !window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
          ) {
            setReveal({ turn, text: "" });
          }
          setConversationId(conversation_id);
          setTurns((previous) => [...previous, turn]);
        },
        onError: (failure) => {
          setDraft(draft);
          // The question was kept even though the answer failed: a retry
          // joins the same chat rather than starting a second one.
          if (failure.conversationId) setConversationId(failure.conversationId);
          // The saved chat is gone (or belongs to another account): start a
          // new one, without the old turns as context.
          if (failure.code === "CLIENT_ASSISTANT_CONVERSATION_NOT_FOUND") {
            setConversationId(undefined);
            setTurns([]);
          }
        },
        onSettled: () => setPendingTurn(undefined),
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
  const walkthrough = t(
    page
      ? "clientAssistant.walkthroughPage"
      : "clientAssistant.walkthroughStart",
  );
  let errorText = null;
  if (exhausted) {
    errorText = t("clientAssistant.limit");
  } else if (error?.code === "CONSENT_REQUIRED") {
    errorText = t("clientAssistant.consentRequired");
  } else if (error && error.code !== "CLIENT_ASSISTANT_RATE_LIMITED") {
    errorText = t("clientAssistant.failed");
  }

  return (
    <Popover
      modal={false}
      open={open}
      onOpenChange={(next) => {
        if (next) followReply.current = true;
        setOpen(next);
        if (next) void status.refetch();
      }}
    >
      <PopoverTrigger asChild>
        <Button className="fixed right-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-40 rounded-full px-4 shadow-lg sm:right-6 sm:bottom-[max(1.5rem,env(safe-area-inset-bottom))]">
          <MessageCircle aria-hidden="true" />
          {t("clientAssistant.title")}
        </Button>
      </PopoverTrigger>
      <PopoverContent
        side="top"
        align="end"
        sideOffset={8}
        collisionPadding={12}
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        onInteractOutside={(event) => event.preventDefault()}
        className="flex h-[min(34rem,calc(100dvh-5rem),var(--radix-popover-content-available-height))] w-[min(26rem,calc(100vw-2rem))] flex-col gap-0 overflow-y-auto rounded-xl p-0 shadow-xl"
      >
        <header className="relative shrink-0 border-b px-4 py-3 pr-12 sm:px-5 sm:pr-12">
          <h2 id={titleId} className="text-lg font-semibold">
            {t("clientAssistant.title")}
          </h2>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            className="absolute top-2 right-2"
            aria-label={t("common.close")}
            onClick={() => setOpen(false)}
          >
            <X aria-hidden="true" />
          </Button>
          <p id={descriptionId} className="mt-1 text-xs text-muted-foreground">
            {t("clientAssistant.description")} {t("clientAssistant.saved")}
          </p>
        </header>

        <div
          ref={logRef}
          onScroll={({ currentTarget: log }) => {
            followReply.current =
              log.scrollHeight - log.scrollTop - log.clientHeight <=
              NEAR_BOTTOM_PX;
          }}
          role="log"
          aria-label={t("clientAssistant.conversation")}
          className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto overscroll-contain px-5 py-4 text-sm"
        >
          {conversation.length === 0 && !send.isPending && (
            <div className="flex flex-wrap gap-2">
              {(appGuidance ? [walkthrough, starter] : [starter]).map(
                (prompt) => (
                  <Button
                    key={prompt}
                    type="button"
                    variant="outline"
                    className="h-auto max-w-full whitespace-normal text-left"
                    onClick={() => {
                      setDraft(prompt);
                      composerRef.current?.focus();
                    }}
                  >
                    {prompt}
                  </Button>
                ),
              )}
            </div>
          )}
          {conversation.map((turn, index) => {
            const revealing = !reduceMotion && turn === revealTurn;
            const answer = revealing ? reveal?.text : turn.answer;
            return (
              <div key={index} className="flex flex-col gap-2">
                <p className="max-w-[90%] self-end whitespace-pre-wrap break-words rounded-2xl bg-primary px-3 py-2 text-primary-foreground">
                  <span className="sr-only">{t("clientAssistant.you")} </span>
                  {turn.question}
                </p>
                {answer && (
                  <div
                    aria-busy={revealing}
                    className="max-w-[95%] self-start break-words rounded-2xl bg-muted px-3 py-2"
                  >
                    <span className="sr-only">
                      {t("clientAssistant.title")}{" "}
                    </span>
                    <AssistantAnswer text={answer} />
                  </div>
                )}
                {turn.showProjects && !revealing && (
                  <Button
                    asChild
                    variant="outline"
                    size="sm"
                    className="self-start"
                  >
                    <Link
                      href="/dashboard/projects"
                      onClick={() => setOpen(false)}
                    >
                      {t("clientAssistant.projects")}
                      <ArrowRight aria-hidden="true" />
                    </Link>
                  </Button>
                )}
              </div>
            );
          })}
          {pendingTurn && (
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
          className="flex shrink-0 flex-col gap-2 border-t px-4 py-3 sm:px-5"
        >
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={includeDashboard}
              disabled={send.isPending}
              onChange={(event) => {
                followReply.current = true;
                setIncludeDashboard(event.target.checked);
              }}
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
              onKeyDown={(event) => {
                if (
                  event.key === "Enter" &&
                  !event.shiftKey &&
                  !event.nativeEvent.isComposing &&
                  event.keyCode !== 229
                ) {
                  event.preventDefault();
                  event.currentTarget.form?.requestSubmit();
                }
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
      </PopoverContent>
    </Popover>
  );
}
