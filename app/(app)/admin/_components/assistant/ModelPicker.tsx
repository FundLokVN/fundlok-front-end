"use client";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useTranslations } from "@/lib/i18n";
import { useAssistantContext } from "./AssistantContext";

/** The Claude model for the next message; remembered on this browser. */
export function ModelPicker() {
  const { t } = useTranslations();
  const { status, model, setModel, conversation } = useAssistantContext();
  const models = status?.models ?? [];
  if (models.length === 0 || !model) return null;
  const current = models.find((option) => option.id === model);

  return (
    <Select value={model} onValueChange={setModel} disabled={conversation.busy}>
      <SelectTrigger
        size="sm"
        className="h-8 w-auto min-w-0 gap-1.5 text-xs"
        aria-label={t("admin.assistant.model.label")}
      >
        {/* The label only: the items also carry their prices. */}
        <SelectValue>{current?.label ?? model}</SelectValue>
      </SelectTrigger>
      <SelectContent align="end">
        {models.map((option) => (
          <SelectItem key={option.id} value={option.id} className="py-2">
            <span className="flex flex-col items-start gap-0.5">
              <span className="text-sm">{option.label}</span>
              <span className="text-[11px] text-muted-foreground">
                {t("admin.assistant.model.price", {
                  input: option.input_usd_per_mtok,
                  output: option.output_usd_per_mtok,
                })}
              </span>
            </span>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
