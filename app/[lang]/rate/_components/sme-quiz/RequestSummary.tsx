import { Pencil } from "lucide-react";
import { groupDigits } from "../../amount-input";
import { useSmeQuizContext } from "./SmeQuizContext";
import { termLabel } from "./use-sme-quiz";

export function RequestSummary({ locked = false }: { locked?: boolean }) {
  const { state, locale, t, goTo } = useSmeQuizContext();
  return (
    <div className="flex items-center justify-between gap-2 rounded-xl bg-(--soft) px-3 py-2 text-sm sm:px-4">
      <strong>
        {t("ratePage.quiz.askSummary", {
          amount: groupDigits(String(state.amountVnd), locale) + " ₫",
          term: termLabel(state.tenorMonths, t),
        })}
      </strong>
      {!state.sentInquiryId && (
        <button
          type="button"
          disabled={locked}
          className="inline-flex min-h-9 shrink-0 cursor-pointer items-center gap-1 font-medium text-(--green) underline underline-offset-4"
          onClick={() => goTo(0)}
        >
          <Pencil size={14} aria-hidden />
          {t("ratePage.quiz.edit")}
        </button>
      )}
    </div>
  );
}
