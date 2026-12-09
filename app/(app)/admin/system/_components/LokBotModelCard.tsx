"use client";

import { useId, useState } from "react";
import { Bot, CheckCircle2, Loader2 } from "lucide-react";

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
import { useLokBotModel, useSetLokBotModel } from "@/hooks/use-admin-assistant";
import { useToast } from "@/hooks/use-toast";
import { apiErrorMessage } from "@/lib/api-error-message";
import { formatDateTime } from "@/lib/format-date";
import { useTranslations } from "@/lib/i18n";
import { CONTROL_HOVER } from "@/lib/ui-tokens";
import { cn } from "@/lib/utils";
import type { AssistantModel } from "@/services/admin-assistant.service";

// Which Claude model Lok Bot, the SME and investor chat, answers with. The
// server applies a change from the next message and audits it. Each option
// shows its list price; moving to a dearer model asks first, since every
// Claude feature shares one monthly budget.
//
// The options are toggle buttons (aria-pressed) rather than a radiogroup: a
// radiogroup selects on arrow keys, and here each selection is a saved,
// audited change.
export function LokBotModelCard() {
  const { t, locale } = useTranslations();
  const { toast } = useToast();
  const { data, isLoading, isError, refetch } = useLokBotModel();
  const { mutateAsync: setModel, isPending } = useSetLokBotModel();
  const [confirming, setConfirming] = useState<AssistantModel | null>(null);
  const id = useId();
  const titleId = `${id}-title`;

  const current = data?.options.find((option) => option.id === data.model);
  const currentLabel = current?.label ?? data?.model ?? "";
  const defaultLabel =
    data?.options.find((option) => option.default)?.label ?? currentLabel;

  const apply = async (option: AssistantModel) => {
    try {
      await setModel(option.id);
      toast({
        title: t("admin.system.lokBot.saved").replace("{model}", option.label),
      });
    } catch (err) {
      toast({
        variant: "destructive",
        title: t("admin.system.lokBot.error"),
        description: apiErrorMessage(err, locale, t("common.tryAgain")),
      });
    }
  };

  const choose = (option: AssistantModel) => {
    if (!data || option.id === data.model || isPending) return;
    if (current && option.output_usd_per_mtok > current.output_usd_per_mtok) {
      setConfirming(option);
      return;
    }
    void apply(option);
  };

  const times =
    confirming && current && current.output_usd_per_mtok > 0
      ? Math.round(confirming.output_usd_per_mtok / current.output_usd_per_mtok)
      : null;

  return (
    <div className="rounded-lg border bg-card p-6">
      <div className="flex flex-col gap-1">
        <h2
          id={titleId}
          className="flex items-center gap-2 text-lg font-semibold text-foreground"
        >
          <Bot className="h-4 w-4 text-primary" aria-hidden />
          {t("admin.system.lokBot.title")}
        </h2>
        <p className="text-sm text-muted-foreground">
          {t("admin.system.lokBot.description")}
        </p>
      </div>

      {isLoading ? (
        <div
          role="status"
          className="flex items-center gap-2 py-8 text-sm text-muted-foreground"
        >
          <Loader2 className="h-5 w-5 animate-spin" aria-hidden />
          {t("admin.assistant.loading")}
        </div>
      ) : isError || !data ? (
        <div role="alert" className="mt-6 flex flex-wrap items-center gap-3">
          <p className="text-sm text-destructive">
            {t("admin.system.lokBot.loadFailed")}
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void refetch()}
          >
            {t("admin.system.lokBot.retry")}
          </Button>
        </div>
      ) : (
        <div className="mt-6 flex flex-col gap-4">
          <div
            role="group"
            aria-labelledby={titleId}
            className="grid gap-3 sm:grid-cols-3"
          >
            {data.options.map((option) => {
              const selected = data.model === option.id;
              const nameId = `${id}-${option.id}-name`;
              const badgeId = `${id}-${option.id}-badge`;
              const priceId = `${id}-${option.id}-price`;
              return (
                <button
                  key={option.id}
                  type="button"
                  aria-pressed={selected}
                  // aria-disabled, not disabled: keyboard focus stays on the
                  // button while the change saves. choose() ignores clicks.
                  aria-disabled={isPending || undefined}
                  aria-labelledby={
                    option.default ? `${nameId} ${badgeId}` : nameId
                  }
                  aria-describedby={priceId}
                  onClick={() => choose(option)}
                  className={cn(
                    "flex flex-col gap-2 rounded-md border p-4 text-left transition-colors",
                    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                    selected
                      ? "border-primary bg-primary/5"
                      : `border-border ${CONTROL_HOVER}`,
                    isPending && "cursor-wait opacity-70",
                  )}
                >
                  <span className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-2 text-sm font-semibold text-foreground">
                      <span id={nameId}>{option.label}</span>
                      {option.default && (
                        <span
                          id={badgeId}
                          className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground"
                        >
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
                  <span
                    id={priceId}
                    className="text-xs leading-relaxed text-muted-foreground"
                  >
                    {t("admin.assistant.model.price")
                      .replace("{input}", String(option.input_usd_per_mtok))
                      .replace("{output}", String(option.output_usd_per_mtok))}
                  </span>
                </button>
              );
            })}
          </div>

          <p className="flex items-center gap-2 text-xs text-muted-foreground">
            {isPending && (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
            )}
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

      <AlertDialog
        open={confirming !== null}
        onOpenChange={(open) => !open && setConfirming(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {t("admin.system.lokBot.confirmTitle").replace(
                "{model}",
                confirming?.label ?? "",
              )}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {t("admin.system.lokBot.confirmBody")
                .replace("{times}", String(times ?? ""))
                .replace("{current}", currentLabel)}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("common.cancel")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                const option = confirming;
                setConfirming(null);
                if (option) void apply(option);
              }}
            >
              {t("admin.system.lokBot.confirmAction").replace(
                "{model}",
                confirming?.label ?? "",
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
