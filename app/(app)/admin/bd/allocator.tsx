import { useState } from "react";
import { UsersRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useAllocation } from "@/hooks/use-bd";
import type { Actor } from "@/services/bd.service";
import { control, ErrorText, tiers, useLabels, who } from "./shared";

export function Allocator({
  staff,
  close,
}: {
  staff: Actor[];
  close: () => void;
}) {
  const { label } = useLabels();
  const [ids, setIds] = useState<string[]>([]);
  const [tier, setTier] = useState("");
  const [limit, setLimit] = useState("100");
  const request = useAllocation();
  const result = request.data;
  const done = request.isSuccess && !!request.variables?.plan_digest;
  const selected = ids
    .map((id) => staff.find((person) => person.id === id))
    .filter((a): a is Actor => !!a);
  const valid =
    ids.length > 0 &&
    ids.length === selected.length &&
    ids.length <= 100 &&
    Number.isInteger(+limit) &&
    +limit > 0 &&
    +limit <= 500;
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !request.isPending) close();
      }}
    >
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <UsersRound className="size-5" />
            {label("allocate")}
          </DialogTitle>
          <DialogDescription>{label("allocationScope")}</DialogDescription>
        </DialogHeader>
        {!result ? (
          <fieldset className="space-y-4 min-w-0" disabled={request.isPending}>
            <div className="grid grid-cols-2 gap-3">
              <label className="grid gap-1 text-sm">
                {label("tier")}
                <select
                  className={control}
                  value={tier}
                  onChange={(e) => setTier(e.target.value)}
                >
                  <option value="">{label("all")}</option>
                  {tiers.map((t) => (
                    <option key={t}>{t}</option>
                  ))}
                </select>
              </label>
              <label className="grid gap-1 text-sm">
                {label("batchLimit")}
                <input
                  className={control}
                  type="number"
                  min={1}
                  max={500}
                  value={limit}
                  onChange={(e) => setLimit(e.target.value)}
                />
              </label>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span>
                {label("assignees")} · {ids.length}
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={!staff.length || staff.length > 100}
                onClick={() =>
                  setIds(
                    ids.length === staff.length ? [] : staff.map((a) => a.id),
                  )
                }
              >
                {label(
                  ids.length === staff.length ? "clearTeam" : "selectTeam",
                )}
              </Button>
            </div>
            <div className="max-h-56 overflow-y-auto divide-y rounded-md border">
              {staff.map((person) => (
                <label
                  key={person.id}
                  className="flex items-center gap-3 p-3 text-sm break-all cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={ids.includes(person.id)}
                    onChange={(e) =>
                      setIds(
                        e.target.checked
                          ? [...ids, person.id]
                          : ids.filter((id) => id !== person.id),
                      )
                    }
                  />
                  <span>
                    {who(person)}
                    {person.full_name && (
                      <small className="block text-muted-foreground">
                        {person.email}
                      </small>
                    )}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
        ) : (
          <div className="space-y-3">
            <p role="status" className="font-medium">
              {label(
                done
                  ? "allocated"
                  : result.total
                    ? "splitPreview"
                    : "emptyQueue",
              )}{" "}
              {result.total}
            </p>
            {result.total > 0 && (
              <ul className="divide-y rounded-md border">
                {selected.map((person) => (
                  <li
                    key={person.id}
                    className="flex justify-between gap-3 p-3 text-sm"
                  >
                    <span className="break-all">
                      {who(person)}
                      {person.full_name && (
                        <small className="block text-muted-foreground">
                          {person.email}
                        </small>
                      )}
                    </span>
                    <strong className="tabular-nums">
                      {result.counts[person.id] ?? 0}
                    </strong>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
        <ErrorText error={request.error} />
        <DialogFooter>
          {done ? (
            <Button onClick={close}>{label("finishSplit")}</Button>
          ) : (
            <>
              {result && (
                <Button variant="outline" onClick={() => request.reset()}>
                  {label("editSplit")}
                </Button>
              )}
              <Button
                disabled={request.isPending || !valid || result?.total === 0}
                onClick={() =>
                  request.mutate({
                    staff_ids: ids,
                    tier: tier || null,
                    limit: +limit,
                    plan_digest: result?.plan_digest,
                  })
                }
              >
                {label(result ? "confirmSplit" : "previewSplit")}
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
