"use client";

import { useEffect, useRef, useState } from "react";
import {
  ImagePlus,
  Loader2,
  RotateCcw,
  Send,
  Sparkles,
  Square,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import type { ChatItem } from "@/hooks/use-admin-assistant";
import {
  ASSISTANT_IMAGE_TYPES,
  ASSISTANT_IMAGES_MAX,
  shrinkImage,
} from "@/lib/assistant-image";
import { accountQuestionKeys, accountReference } from "@/lib/admin-assistant";
import { useTranslations } from "@/lib/i18n";
import { CONTROL_HOVER } from "@/lib/ui-tokens";
import { cn } from "@/lib/utils";
import { ASSISTANT_MESSAGE_MAX } from "@/services/admin-assistant.service";
import { useAssistantContext } from "./AssistantContext";
import type { AttachedLead } from "@/hooks/use-admin-assistant";
import { BdLeadPicker } from "./BdLeadPicker";
import { AttachedAccountChip } from "./AttachedAccountChip";
import { AssistantMessage } from "./AssistantMessage";
import { BudgetMeter } from "./BudgetMeter";
import { ModelPicker } from "./ModelPicker";

/** Whether a drag carries files (not text or a link being moved). */
const carriesFiles = (data: DataTransfer | null) =>
  !!data && Array.from(data.types).includes("Files");

/** The account a question was asked with, for the cards in its answer. */
const accountAsked = (question: ChatItem | undefined) =>
  question?.role === "user" ? question.account : null;

/** The side panel: the month's budget, the conversation and the message box. */
export function AssistantPanel() {
  const { t } = useTranslations();
  const {
    status,
    model,
    conversation,
    open,
    account,
    cards,
    removeAccount,
    returnFocus,
  } = useAssistantContext();
  const { items, busy, send, stop, reset } = conversation;
  const [lead, setLead] = useState<AttachedLead | null>(null);
  const [draft, setDraft] = useState("");
  const [images, setImages] = useState<string[]>([]);
  const [imageError, setImageError] = useState<string | null>(null);
  const [reading, setReading] = useState(false);
  const [dragging, setDragging] = useState(false);
  // dragenter and dragleave fire for every child the pointer crosses.
  const dragDepth = useRef(0);
  const filePicker = useRef<HTMLInputElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const budget = status?.budget ?? null;
  const paused = budget?.state === "exhausted" || budget?.state === "off";
  const canSend = !busy && !paused && !reading && draft.trim().length > 0;
  const suggestions = account
    ? accountQuestionKeys(account.role, cards).map((key) => t(key))
    : (status?.suggestions ?? []);

  // Keep the newest message in view as it streams in.
  useEffect(() => {
    const el = scroller.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [items]);

  // A file dropped just outside the panel would open in the tab and lose the
  // conversation: while the panel is open, such a drop does nothing.
  useEffect(() => {
    if (!open) return;
    const ignore = (event: DragEvent) => {
      // The panel itself has already taken it.
      if (event.defaultPrevented || !carriesFiles(event.dataTransfer)) return;
      event.preventDefault();
      if (event.type === "dragover" && event.dataTransfer)
        event.dataTransfer.dropEffect = "none";
    };
    window.addEventListener("dragover", ignore);
    window.addEventListener("drop", ignore);
    return () => {
      window.removeEventListener("dragover", ignore);
      window.removeEventListener("drop", ignore);
    };
  }, [open]);

  const submit = (text = draft) => {
    if (busy || paused || reading || !text.trim()) return;
    void send(text, model, images, account, lead ?? undefined).then((ok) => {
      if (ok) setLead(null);
      // Put a failed question back, images included, unless a new one was begun.
      if (ok || images.length === 0) return;
      setDraft((now) => now || text);
      setImages((now) => (now.length ? now : images));
    });
    setDraft("");
    setImages([]);
    setImageError(null);
  };

  const attach = async (files: File[]) => {
    if (reading || files.length === 0) return;
    const free = ASSISTANT_IMAGES_MAX - images.length;
    setImageError(
      files.length > free
        ? t("admin.assistant.image.tooMany", { count: ASSISTANT_IMAGES_MAX })
        : null,
    );
    setReading(true);
    const read = await Promise.allSettled(
      files
        .slice(0, free)
        .map((file) =>
          ASSISTANT_IMAGE_TYPES.includes(file.type)
            ? shrinkImage(file)
            : Promise.reject(new Error("Not an image")),
        ),
    );
    setReading(false);
    if (read.some((result) => result.status === "rejected"))
      setImageError(t("admin.assistant.errors.IMAGE_UNREADABLE"));
    setImages((all) => [
      ...all,
      ...read.flatMap((result) =>
        result.status === "fulfilled" ? [result.value] : [],
      ),
    ]);
  };

  const canDrop = !paused && !reading;

  return (
    <SheetContent
      side="right"
      className="flex w-full flex-col gap-0 p-0 sm:max-w-md"
      onCloseAutoFocus={(event) => {
        // Opened from a user panel that is still on screen: go back to it, not
        // to the top bar behind it.
        if (returnFocus()) event.preventDefault();
      }}
      onDragEnter={(event) => {
        if (!carriesFiles(event.dataTransfer)) return;
        event.preventDefault();
        dragDepth.current += 1;
        if (!paused) setDragging(true);
      }}
      onDragOver={(event) => {
        if (!carriesFiles(event.dataTransfer)) return;
        // Without this the browser opens the file instead of dropping it here.
        event.preventDefault();
        event.dataTransfer.dropEffect = canDrop ? "copy" : "none";
      }}
      onDragLeave={(event) => {
        if (!carriesFiles(event.dataTransfer)) return;
        dragDepth.current = Math.max(0, dragDepth.current - 1);
        if (dragDepth.current === 0) setDragging(false);
      }}
      onDrop={(event) => {
        if (!carriesFiles(event.dataTransfer)) return;
        event.preventDefault();
        dragDepth.current = 0;
        setDragging(false);
        if (canDrop) void attach(Array.from(event.dataTransfer.files));
      }}
    >
      {dragging && (
        <div
          aria-hidden
          className="pointer-events-none absolute inset-2 z-20 flex flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-primary bg-background/90 p-6 text-center"
        >
          <ImagePlus className="h-8 w-8 text-primary" />
          <p className="text-sm font-medium text-foreground">
            {t("admin.assistant.image.drop")}
          </p>
          <p className="text-xs text-muted-foreground">
            {t("admin.assistant.image.dropHint", {
              count: ASSISTANT_IMAGES_MAX,
            })}
          </p>
        </div>
      )}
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
              onClick={() => {
                reset();
                setLead(null);
                removeAccount();
                setImages([]);
                setImageError(null);
              }}
              disabled={items.length === 0 || reading}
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
            {suggestions.map((suggestion) => (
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
          items.map((item, i) =>
            item.role === "user" ? (
              <div key={item.id} className="flex flex-col items-end gap-2">
                {item.account && (
                  <AttachedAccountChip
                    account={item.account}
                    className="max-w-[85%]"
                  />
                )}
                {item.images.length > 0 && (
                  <div className="flex flex-wrap justify-end gap-2">
                    {item.images.map((url, at) => (
                      // eslint-disable-next-line @next/next/no-img-element -- a local data URL
                      <img
                        key={at}
                        src={url}
                        alt={t("admin.assistant.image.alt", { number: at + 1 })}
                        className="max-h-40 max-w-[85%] rounded-lg border object-contain"
                      />
                    ))}
                  </div>
                )}
                <p className="max-w-[85%] whitespace-pre-wrap rounded-lg bg-primary/10 px-3 py-2 text-sm text-foreground">
                  <span className="sr-only">{t("admin.assistant.you")}: </span>
                  {item.text}
                </p>
              </div>
            ) : (
              <AssistantMessage
                key={item.id}
                item={item}
                account={accountAsked(items[i - 1])}
              />
            ),
          )
        )}
      </div>

      {cards?.includes("bd_action") && !account && (
        <BdLeadPicker
          lead={lead}
          onSelect={setLead}
          disabled={busy || paused}
        />
      )}
      <form
        className="space-y-2 border-t p-3"
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        {account && (
          <div className="space-y-1">
            <AttachedAccountChip account={account} onRemove={removeAccount} />
            <p className="text-[11px] text-muted-foreground">
              {t("admin.assistant.account.privacy", {
                reference: accountReference(account.id),
              })}
            </p>
          </div>
        )}
        {(images.length > 0 || reading) && (
          <div className="flex items-center gap-2">
            {images.map((url, i) => (
              <div key={i} className="relative">
                {/* eslint-disable-next-line @next/next/no-img-element -- a local data URL */}
                <img
                  src={url}
                  alt={t("admin.assistant.image.alt", { number: i + 1 })}
                  className="h-16 w-16 rounded-md border object-cover"
                />
                <button
                  type="button"
                  onClick={() =>
                    setImages((all) => all.filter((_, at) => at !== i))
                  }
                  aria-label={t("admin.assistant.image.remove", {
                    number: i + 1,
                  })}
                  className="absolute -right-2 -top-2 rounded-full border bg-background p-1.5 text-muted-foreground shadow-sm hover:text-foreground"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            ))}
            {reading && (
              <span role="status">
                <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                <span className="sr-only">{t("admin.assistant.loading")}</span>
              </span>
            )}
          </div>
        )}
        {images.length > 0 && (
          <p className="text-[11px] text-muted-foreground">
            {t("admin.assistant.image.privacy")}
          </p>
        )}
        {imageError && (
          <p role="alert" className="text-xs text-destructive">
            {imageError}
          </p>
        )}
        <Textarea
          value={draft}
          onPaste={(event) => {
            const files = Array.from(event.clipboardData.files);
            // Excel and Word put a picture of the text beside the text: keep the text.
            if (files.length === 0 || event.clipboardData.getData("text/plain"))
              return;
            event.preventDefault();
            void attach(files);
          }}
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
          <input
            ref={filePicker}
            type="file"
            accept={ASSISTANT_IMAGE_TYPES.join(",")}
            multiple
            hidden
            onChange={(event) => {
              void attach(Array.from(event.target.files ?? []));
              event.target.value = ""; // the same file can be picked again
            }}
          />
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            className={cn("text-muted-foreground", CONTROL_HOVER)}
            onClick={() => filePicker.current?.click()}
            disabled={
              paused || reading || images.length >= ASSISTANT_IMAGES_MAX
            }
            aria-label={t("admin.assistant.image.attach")}
            title={t("admin.assistant.image.attach")}
          >
            <ImagePlus className="h-4 w-4" />
          </Button>
          <p className="flex-1 text-[11px] text-muted-foreground">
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
