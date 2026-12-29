import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useSaveScript } from "@/hooks/use-bd";
import { CONTROL_HOVER } from "@/lib/ui-tokens";
import type { Script, ScriptState } from "@/services/bd.service";
import { control, ErrorText, useLabels } from "./shared";

/** System admins edit the script every BD colleague copies from. */
export function ScriptEditor({
  current,
  onSaved,
  close,
}: {
  current: ScriptState;
  onSaved: (script: Script) => void;
  close: () => void;
}) {
  const { label } = useLabels();
  const save = useSaveScript();
  // The copy being edited. A refresh in the background must not change it, or
  // the save would look up to date when it is not.
  const [{ script, updated_at }] = useState(current);

  function submit(form: HTMLFormElement) {
    const data = new FormData(form);
    const value = (name: string) =>
      String(data.get(name)).replaceAll("\r\n", "\n");
    save.mutate(
      {
        updated_at,
        script: {
          job_title: value("job_title"),
          shop_line: value("shop_line"),
          messages: Object.fromEntries(
            Object.keys(script.messages).map((id) => [id, value(id)]),
          ) as Script["messages"],
          answers: script.answers.map(({ question }, i) => ({
            question,
            answer: value(`answer-${i}`),
          })),
        },
      },
      { onSuccess: (saved) => onSaved(saved.script) },
    );
  }

  const text = (name: string, title: string, defaultValue: string) => (
    <label key={name} className="grid gap-1 text-sm">
      {title}
      <Textarea
        lang="vi"
        className="max-h-80"
        name={name}
        defaultValue={defaultValue}
        maxLength={5000}
        required
      />
    </label>
  );

  return (
    <form
      className="grid gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        submit(e.currentTarget);
      }}
    >
      <p className="text-sm text-muted-foreground">
        {label("script.editHint")}
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        {(["job_title", "shop_line"] as const).map((name) => (
          <label key={name} className="grid gap-1 text-sm">
            {label(`script.defaults.${name}`)}
            <input
              className={control}
              name={name}
              defaultValue={script[name]}
              maxLength={200}
              required
            />
          </label>
        ))}
      </div>
      {Object.entries(script.messages).map(([id, message]) =>
        text(id, label(`script.messages.${id}`), message),
      )}
      <h4 className="text-sm font-medium">{label("script.steps.questions")}</h4>
      {script.answers.map(({ question, answer }, i) =>
        text(`answer-${i}`, question, answer),
      )}
      <ErrorText error={save.error} />
      <div className="flex gap-3">
        <Button disabled={save.isPending}>{label("script.save")}</Button>
        <Button
          type="button"
          variant="outline"
          className={CONTROL_HOVER}
          disabled={save.isPending}
          onClick={close}
        >
          {label("script.cancel")}
        </Button>
      </div>
    </form>
  );
}
