import { Badge } from "@/components/ui/badge";
import { humanizeEnum } from "@/lib/enum-labels";

type Translate = (
  key: string,
  values?: Record<string, string | number>,
) => string;

/**
 * The label for a name-check reason. One this build does not know yet (the
 * backend added it) reads as a humanised code rather than a raw key.
 */
export function nameCheckLabel(t: Translate, reason: string): string {
  const key = `admin.nameCheck.reasons.${reason}`;
  const label = t(key);
  return label === key ? humanizeEnum(reason) : label;
}

/**
 * Why a member's name is worth checking, under the name. The backend flags a
 * name, a person decides, so the wording never calls the account fake. Nothing
 * for an ordinary name, or from a backend without the check.
 */
export function NameCheckReasons({
  reasons,
  t,
}: {
  reasons: readonly string[] | undefined;
  t: Translate;
}) {
  if (!reasons?.length) return null;
  // <span>s: the table can wrap this cell in the row's button.
  return (
    <span
      className="flex flex-wrap gap-1"
      title={t("admin.nameCheck.namesToCheck")}
    >
      {reasons.map((reason) => (
        <Badge
          key={reason}
          variant="outline"
          className="border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-400"
        >
          {nameCheckLabel(t, reason)}
        </Badge>
      ))}
    </span>
  );
}
