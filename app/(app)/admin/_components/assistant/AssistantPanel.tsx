"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2, RotateCcw, Send, Sparkles, Square } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { useTranslations } from "@/lib/i18n";
import { CONTROL_HOVER } from "@/lib/ui-tokens";
import { cn } from "@/lib/utils";
import { ASSISTANT_MESSAGE_MAX } from "@/services/admin-assistant.service";
import { useAssistantContext } from "./AssistantContext";
import { AssistantMessage } from "./AssistantMessage";
import { BudgetMeter } from "./BudgetMeter";
import { ModelPicker } from "./ModelPicker";

/** The side panel: the month's budget, the conversation and the message box. */
export function AssistantPanel() {
  const { t } = useTranslations();
  const { status, model, conversation } = useAssistantContext();
  const { items, busy, send, stop, reset } = conversation;
  const [draft, setDraft] = useState("");
  const scroller = useRef<HTMLDivElement>(null);
  const budget = status?.budget ?? null;
  const paused = budget?.state === "exhausted" || budget?.state === "off";
  const canSend = !busy && !paused && draft.trim().length > 0;

  // Keep the newest message in view as it streams in.
  useEffect(() => {
    const el = scroller.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [items]);

  const submit = (text = draft) => {
    if (busy || paused || !text.trim()) return;
    void send(text, model);
    setDraft("");
  };

  return (
    <SheetContent
      side="right"
      className="flex w-full flex-col gap-0 p-0 sm:max-w-md"
    >
      <SheetHeader className="space-y-3 border-b p-4 pr-12 text-left">
        <div className="flex items-center justify-between gap-2">
          <SheetTitle className="flex items-center gap-2 text-base">
            <Sparkles className="h-4 w-4 text-primary" />
            {t("admin.assistant.title")}
          </SheetTitle>
          <div className="flex items-center gap-1">
            <ModelPicker />
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className={cn("h-8 w-8 text-muted-foreground", CONTROL_HOVER)}
              onClick={reset}
              disabled={items.length === 0}
              aria-label={t("admin.assistant.newChat")}
              title={t("admin.assistant.newChat")}
            >
              <RotateCcw className="h-4 w-4" />
            </Button>
          </div>
        </div>
        <SheetDescription className="text-xs">
          {t("admin.assistant.description")}
        </SheetDescription>
        {budget && <BudgetMeter budget={budget} />}
      </SheetHeader>

      <div
        ref={scroller}
        className="flex-1 space-y-5 overflow-y-auto overscroll-contain p-4"
        aria-live="polite"
      >
        {items.length === 0 ? (
          <div className="space-y-2">
            <p className="text-xs font-medium text-muted-foreground">
              {t("admin.assistant.tryAsking")}
            </p>
            {(status?.suggestions ?? []).map((suggestion) => (
              <button
                key={suggestion}
                type="button"
                disabled={paused}
                onClick={() => submit(suggestion)}
                className={cn(
                  "block w-full rounded-md border px-3 py-2 text-left text-sm text-foreground transition disabled:opacity-50",
                  CONTROL_HOVER,
                )}
              >
                {suggestion}
              </button>
            ))}
          </div>
        ) : (
          items.map((item) =>
            item.role === "user" ? (
              <div key={item.id} className="flex justify-end">
                <p className="max-w-[85%] whitespace-pre-wrap rounded-lg bg-primary/10 px-3 py-2 text-sm text-foreground">
                  <span className="sr-only">{t("admin.assistant.you")}: </span>
                  {item.text}
                </p>
              </div>
            ) : (
              <AssistantMessage key={item.id} item={item} />
            ),
          )
        )}
      </div>

      <form
        className="space-y-2 border-t p-3"
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        <Textarea
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (
              event.key === "Enter" &&
              !event.shiftKey &&
              !event.nativeEvent.isComposing
            ) {
              event.preventDefault();
              submit();
            }
          }}
          maxLength={ASSISTANT_MESSAGE_MAX}
          rows={2}
          disabled={paused}
          placeholder={t("admin.assistant.placeholder")}
          aria-label={t("admin.assistant.placeholder")}
          className="max-h-40 min-h-16 resize-none text-sm"
        />
        <div className="flex items-center justify-between gap-2">
          <p className="text-[11px] text-muted-foreground">
            {t("admin.assistant.disclaimer")}
          </p>
          {busy ? (
            <Button type="button" size="sm" variant="outline" onClick={stop}>
              <Square className="h-3.5 w-3.5" />
              {t("admin.assistant.stop")}
            </Button>
          ) : (
            <Button type="submit" size="sm" disabled={!canSend}>
              {busy ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Send className="h-3.5 w-3.5" />
              )}
              {t("admin.assistant.send")}
            </Button>
          )}
        </div>
      </form>
    </SheetContent>
  );
}
