import { useState } from "react";
import { BriefcaseBusiness, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useReport } from "@/hooks/use-bd";
import { useTranslations } from "@/lib/i18n";
import type { AttachedLead } from "@/hooks/use-admin-assistant";
import { ErrorText, Pager, control } from "../../bd/shared";

function Matches({
  search,
  choose,
}: {
  search: string;
  choose: (lead: AttachedLead) => void;
}) {
  const { t } = useTranslations();
  const [page, go] = useState(1);
  const { data, error, isPending } = useReport("leads", {
    search,
    page,
    page_size: 10,
  });
  if (error) return <ErrorText error={error} />;
  if (isPending) return <p role="status">{t("admin.assistant.loading")}</p>;
  if (data && page > Math.max(1, data.total_pages))
    go(Math.max(1, data.total_pages));
  if (!data?.items.length) return <p>{t("admin.assistant.bd.noMatch")}</p>;
  return (
    <>
      <div key={page} className="max-h-40 overflow-y-auto space-y-1">
        {data.items.map((r) => {
          const available =
            !r.linked_user_id &&
            r.eligibility !== "NO" &&
            ["NEW", "CONTACTED", "INTERESTED"].includes(r.status);
          return (
            <Button
              type="button"
              key={r.id}
              disabled={!available}
              variant="outline"
              className="h-auto block w-full whitespace-normal break-words text-left text-xs"
              onClick={() =>
                choose({
                  id: r.id,
                  brand: r.brand,
                  company_name: r.company_name,
                  source_ref: r.source_ref,
                })
              }
            >
              {r.brand} · {r.source_ref || r.id.slice(0, 8)}
              <span className="block text-muted-foreground">
                {r.company_name}{" "}
                {!available && t("admin.assistant.bd.unavailable")}
              </span>
            </Button>
          );
        })}
      </div>
      {data.total_pages > 1 && <Pager data={data} go={go} />}
    </>
  );
}

export function BdLeadPicker({
  lead,
  onSelect,
  disabled,
}: {
  lead: AttachedLead | null;
  onSelect: (lead: AttachedLead | null) => void;
  disabled: boolean;
}) {
  const { t } = useTranslations();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  return (
    <div className="px-3 pb-2 space-y-2 text-xs">
      <Button
        type="button"
        size="sm"
        variant="outline"
        className="h-auto max-w-full text-xs"
        disabled={disabled}
        onClick={() => {
          onSelect(null);
          setSearch("");
          setOpen(!lead && !open);
        }}
      >
        {open || lead ? (
          <X className="size-3" />
        ) : (
          <BriefcaseBusiness className="size-3" />
        )}
        <span className="truncate">
          {lead
            ? t("admin.assistant.bd.remove", { brand: lead.brand })
            : t(
                open ? "admin.assistant.bd.close" : "admin.assistant.bd.choose",
              )}
        </span>
      </Button>
      {lead && (
        <p className="text-muted-foreground">
          {t("admin.assistant.bd.oneMessage")}
        </p>
      )}
      {open && !disabled && (
        <>
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              setSearch(
                String(new FormData(e.currentTarget).get("query") ?? "").trim(),
              );
            }}
          >
            <input
              className={control + " flex-1"}
              name="query"
              type="search"
              required
              maxLength={100}
              onChange={() => setSearch("")}
              placeholder={t("admin.assistant.bd.search")}
              aria-label={t("admin.assistant.bd.search")}
            />
            <Button type="submit" size="sm">
              {t("admin.bd.search")}
            </Button>
          </form>
          {search && (
            <Matches
              key={search}
              search={search}
              choose={(choice) => {
                onSelect(choice);
                setOpen(false);
                setSearch("");
              }}
            />
          )}
        </>
      )}
    </div>
  );
}
