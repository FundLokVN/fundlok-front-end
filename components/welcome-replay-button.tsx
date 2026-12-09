"use client";

import { PlayCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useWelcomeControls } from "@/components/product-tour";
import { useTranslations } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { CONTROL_HOVER } from "@/lib/ui-tokens";

/**
 * Replays the welcome cutscreen: how FundLok works, and above all how daily
 * repayment and relief for slow months work. An SME who later asks "what
 * happens if this month is slow?" can watch it again rather than dig through
 * the FAQ.
 */
export function WelcomeReplayButton() {
  const { t } = useTranslations();
  const { replay } = useWelcomeControls();
  const label = t("welcome.common.replay");

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          onClick={replay}
          aria-label={label}
          className={cn("h-9 w-9 rounded-full", CONTROL_HOVER)}
        >
          <PlayCircle className="h-[18px] w-[18px]" />
        </Button>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}

/**
 * The same replay as a labelled row for the mobile menu sheet. On a phone the
 * header has no room for a fifth icon (it pushed the portal badge under the
 * language switch), and a tooltip never shows on touch, so the label is the
 * only way to know what the icon does.
 *
 * It does not start the replay itself. The owner closes its sheet first and
 * replays from the sheet's onCloseAutoFocus: started in the same tick, the
 * sheet's focus return to the menu button would land after the cutscreen took
 * focus, leaving keyboard focus behind the full-screen dialog.
 */
export function WelcomeReplayMenuItem({
  onSelect,
  className,
}: {
  onSelect: () => void;
  className?: string;
}) {
  const { t } = useTranslations();

  return (
    <button
      type="button"
      onClick={onSelect}
      className={cn(
        "flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium transition duration-200",
        className,
      )}
    >
      <PlayCircle className="h-[18px] w-[18px] shrink-0 text-muted-foreground" />
      {t("welcome.common.replay")}
    </button>
  );
}
