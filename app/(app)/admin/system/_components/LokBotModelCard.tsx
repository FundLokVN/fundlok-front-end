"use client";

import { Bot, CheckCircle2, Loader2 } from "lucide-react";

import { useLokBotModel, useSetLokBotModel } from "@/hooks/use-admin-assistant";
import { useToast } from "@/hooks/use-toast";
import { apiErrorMessage } from "@/lib/api-error-message";
import { formatDateTime } from "@/lib/format-date";
import { useTranslations } from "@/lib/i18n";
import { cn } from "@/lib/utils";

// Which Claude model Lok Bot, the SME and investor chat, answers with. The
// server applies a change from the next message and audits it. Each option
// shows its list price, since the larger models use the shared monthly Claude
// budget much faster.
export function LokBotModelCard() {
  const { t, locale } = useTranslations();
  const { toast } = useToast();
  const { data, isLoading, isError } = useLokBotModel();
  const { mutateAsync: setModel, isPending } = useSetLokBotModel();

  const labelFor = (id: string) =>
    data?.options.find((option) => option.id === id)?.label ?? id;
  const defaultLabel = labelFor(
    data?.options.find((option) => option.default)?.id ?? "",
  );

  const choose = async (model: string) => {
    if (!data || model === data.model || isPending) return;
    try {
      await setModel(model);
      toast({
        title: t("admin.system.lokBot.saved").replace(
          "{model}",
          labelFor(model),
        ),
      });
    } catch (err) {
      toast({
        variant: "destructive",
        title: t("admin.system.lokBot.error"),
        description: apiErrorMessage(err, locale, t("common.tryAgain")),
      });
    }
  };

  return (
    <div className="rounded-lg border bg-card p-6">
      <div className="flex flex-col gap-1">
        <h2 className="flex items-center gap-2 text-lg font-semibold text-foreground">
          <Bot className="h-4 w-4 text-primary" aria-hidden />
          {t("admin.system.lokBot.title")}
        </h2>
        <p className="text-sm text-muted-foreground">
          {t("admin.system.lokBot.description")}
        </p>
      </div>

      {isLoading ? (
        <div className="flex items-center gap-2 py-8 text-muted-foreground">
          <Loader2 className="h-5 w-5 animate-spin" />
        </div>
      ) : isError || !data ? (
        <p role="alert" className="mt-6 text-sm text-destructive">
          {t("admin.system.lokBot.loadFailed")}
        </p>
      ) : (
        <div className="mt-6 flex flex-col gap-4">
          <div
            role="radiogroup"
            aria-label={t("admin.system.lokBot.title")}
            className="grid gap-3 sm:grid-cols-3"
          >
            {data.options.map((option) => {
              const selected = data.model === option.id;
              return (
                <button
                  key={option.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  disabled={isPending}
                  onClick={() => void choose(option.id)}
                  className={cn(
                    "flex flex-col gap-2 rounded-md border p-4 text-left transition-colors",
                    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                    selected
                      ? "border-primary bg-primary/5"
                      : "border-border hover:bg-muted/50",
                    isPending && "cursor-wait opacity-70",
                  )}
                >
                  <span className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-2 text-sm font-semibold text-foreground">
                      {option.label}
                      {option.default && (
                        <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                          {t("admin.system.lokBot.default")}
                        </span>
                      )}
                    </span>
                    {selected && (
                      <CheckCircle2
                        className="h-4 w-4 text-primary"
                        aria-hidden
                      />
                    )}
                  </span>
                  <span className="text-xs leading-relaxed text-muted-foreground">
                    {t("admin.assistant.model.price")
                      .replace("{input}", String(option.input_usd_per_mtok))
                      .replace("{output}", String(option.output_usd_per_mtok))}
                  </span>
                </button>
              );
            })}
          </div>

          <p className="flex items-center gap-2 text-xs text-muted-foreground">
            {isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            {data.updated_at
              ? t("admin.system.lokBot.lastChanged").replace(
                  "{date}",
                  formatDateTime(data.updated_at, locale),
                )
              : t("admin.system.lokBot.neverChanged").replace(
                  "{model}",
                  defaultLabel,
                )}
          </p>
        </div>
      )}
    </div>
  );
}
