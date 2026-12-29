import { useState } from "react";
import Image from "next/image";
import { Check, Copy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useCurrentUser } from "@/hooks/use-authentication";
import { useScript } from "@/hooks/use-bd";
import { useToast } from "@/hooks/use-toast";
import { copyPng } from "@/lib/copy-image";
import { CONTROL_HOVER } from "@/lib/ui-tokens";
import type { Detail, Script, ScriptState } from "@/services/bd.service";
import { ScriptEditor } from "./script-editor";
import { card, control, useLabels } from "./shared";

const PICTURE = "/images/outreach/how-fundlok-works-vi.png";
const TITLE_KEY = "bd-outreach-job-title";
const steps: Record<string, (keyof Script["messages"])[]> = {
  first: ["first"],
  reminder: ["reminder"],
  welcome: ["welcome", "consent_call", "consent_zalo", "no_thanks"],
  call: ["opening"],
  close: ["close_company", "close_household"],
  questions: [],
};
const startAt: Record<string, string> = {
  CONTACTED: "reminder",
  INTERESTED: "call",
};

// Asked on the call, in order. Guidance for each is admin.bd.script.notFit.
const callQuestions = [
  "Shop mình bán chủ yếu ở đâu ạ: sàn, web hay cửa hàng?",
  "Mình là công ty hay hộ kinh doanh ạ? Có doanh thu được bao lâu rồi, và mình có xuất hoá đơn điện tử không?",
  "Doanh thu mỗi tháng của shop tầm bao nhiêu ạ?",
  "Mình cần vốn để làm gì, khoảng bao nhiêu, tầm tháng nào cần ạ?",
  "Mình đang có khoản vay nào khác không ạ?",
];

// What the sender can type for this lead; left empty, the script's own default.
type Field = "job_title" | "shop_line";
// A message edited by hand: the template it came from, and what its blanks were
// filled with.
type Draft = { text: string; template: string; used: Record<Field, string> };
const names: Field[] = ["job_title", "shop_line"];
const blanks: Record<Field, string> = {
  job_title: "{chức vụ}",
  shop_line: "{tín hiệu cụ thể}",
};

/**
 * Changes a filled-in blank inside a message that was already edited by hand,
 * found by the words around that blank in the template.
 */
function swap(
  text: string,
  template: string,
  blank: string,
  from: string,
  to: string,
) {
  const parts = template.split(blank);
  return parts.slice(1).reduce((result, next, i) => {
    const before = parts[i].slice(-10).split("}").at(-1);
    const after = next.slice(0, 10).split("{")[0];
    return result.replace(
      `${before}${from}${after}`,
      () => `${before}${to}${after}`,
    );
  }, text);
}

function savedTitle() {
  try {
    return window.localStorage.getItem(TITLE_KEY) ?? "";
  } catch {
    // Storage blocked: use the script's default.
    return "";
  }
}

function CopyButton({
  text,
  copy,
}: {
  text: string;
  copy: () => Promise<void>;
}) {
  const { label } = useLabels();
  const { toast } = useToast();
  const [copied, setCopied] = useState(false);
  return (
    <Button
      type="button"
      size="sm"
      variant="outline"
      className={CONTROL_HOVER}
      onClick={async () => {
        try {
          await copy();
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
        } catch {
          toast({ variant: "destructive", title: label("copyFailed") });
        }
      }}
    >
      {copied ? <Check aria-hidden /> : <Copy aria-hidden />}
      {copied ? label("copied") : text}
    </Button>
  );
}

function Message({
  title,
  text,
  outdated,
  onChange,
}: {
  title: string;
  text: string;
  outdated: string[];
  onChange: (text: string) => void;
}) {
  const { label } = useLabels();
  const missing = [...new Set(text.match(/\{[^{}]+\}/g))];
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-3">
        <h4 className="text-sm font-medium">{title}</h4>
        <CopyButton
          text={label("copyMessage")}
          copy={() => navigator.clipboard.writeText(text)}
        />
      </div>
      <Textarea
        lang="vi"
        className="max-h-80"
        aria-label={title}
        value={text}
        onChange={(e) => onChange(e.target.value)}
      />
      {missing.length > 0 && (
        <p className="text-sm text-destructive">
          {label("script.missing")} {missing.join(", ")}
        </p>
      )}
      {outdated.length > 0 && (
        <p className="text-sm text-destructive">
          {label("script.outdated")} {outdated.join(", ")}
        </p>
      )}
    </div>
  );
}

export function OutreachScript({
  lead,
  system,
}: {
  lead: Detail;
  system: boolean;
}) {
  const { label } = useLabels();
  const { data, error } = useScript();
  // A failed refresh keeps the loaded script, and the edits made on it.
  if (!data)
    return error ? (
      <p role="alert" className="rounded-md border p-3 text-sm">
        {label("script.unavailable")}
      </p>
    ) : (
      <p role="status" className="text-sm text-muted-foreground">
        {label("script.loading")}
      </p>
    );
  return <Steps lead={lead} system={system} current={data} />;
}

function Steps({
  lead,
  system,
  current,
}: {
  lead: Detail;
  system: boolean;
  current: ScriptState;
}) {
  const { script } = current;
  const { label } = useLabels();
  const { data: user } = useCurrentUser();
  const [editing, setEditing] = useState(false);
  const [step, setStep] = useState(startAt[lead.status] ?? "first");
  const [fields, setFields] = useState<Record<Field, string>>(() => ({
    job_title: savedTitle(),
    shop_line: "",
  }));
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const shown = (field: Field, value: string) => value.trim() || script[field];

  function change(field: Field, next: string) {
    const to = shown(field, next);
    setDrafts(
      Object.fromEntries(
        Object.entries(drafts).map(([id, draft]) => {
          const { text, template, used } = draft;
          const swapped = swap(text, template, blanks[field], used[field], to);
          return [
            id,
            swapped === text
              ? draft
              : { template, text: swapped, used: { ...used, [field]: to } },
          ];
        }),
      ),
    );
    setFields({ ...fields, [field]: next });
    if (field !== "job_title") return;
    try {
      window.localStorage.setItem(TITLE_KEY, next);
    } catch {
      // Storage blocked: the title just isn't remembered.
    }
  }

  function message(id: string, title: string, template: string) {
    const filled = {
      job_title: shown("job_title", fields.job_title),
      shop_line: shown("shop_line", fields.shop_line),
    };
    const draft = drafts[id];
    const text =
      draft?.text ??
      template
        .replaceAll(blanks.job_title, () => filled.job_title)
        .replaceAll(blanks.shop_line, () => filled.shop_line)
        .replaceAll("{Tên thương hiệu}", () => lead.brand)
        .replaceAll("{Tên}", (blank) => user?.full_name || blank);
    return (
      <Message
        key={id}
        title={title}
        text={text}
        // Words around a blank were rewritten, so a new value could not be put
        // in: say so rather than let the old one be sent.
        outdated={names
          .filter(
            (field) =>
              draft?.template.includes(blanks[field]) &&
              draft.used[field] !== filled[field] &&
              !text.includes(filled[field]),
          )
          .map((field) => filled[field])}
        onChange={(value) =>
          setDrafts({
            ...drafts,
            [id]: {
              text: value,
              template: draft?.template ?? template,
              used: draft?.used ?? filled,
            },
          })
        }
      />
    );
  }

  if (editing)
    return (
      <section className={card}>
        <h3 className="font-medium">{label("script.edit")}</h3>
        <ScriptEditor
          current={current}
          close={() => setEditing(false)}
          onSaved={(saved) => {
            const templates = [
              ...Object.values(saved.messages),
              ...saved.answers.map(({ answer }) => answer),
            ];
            setDrafts(
              Object.fromEntries(
                Object.entries(drafts).filter(([, { template }]) =>
                  templates.includes(template),
                ),
              ),
            );
            setEditing(false);
          }}
        />
      </section>
    );

  return (
    <section className={card}>
      <div className="flex items-center justify-between gap-3">
        <h3 className="font-medium">{label("script.heading")}</h3>
        {system && (
          <Button
            type="button"
            size="sm"
            variant="outline"
            className={CONTROL_HOVER}
            onClick={() => setEditing(true)}
          >
            {label("script.edit")}
          </Button>
        )}
      </div>
      <div
        role="group"
        aria-label={label("script.heading")}
        className="flex flex-wrap gap-2"
      >
        {Object.keys(steps).map((key) => (
          <Button
            key={key}
            type="button"
            size="sm"
            variant={key === step ? "default" : "outline"}
            className={key === step ? undefined : CONTROL_HOVER}
            aria-pressed={key === step}
            onClick={() => setStep(key)}
          >
            {label(`script.steps.${key}`)}
          </Button>
        ))}
      </div>
      <p className="text-sm text-muted-foreground">
        {label(`script.tips.${step}`)}
      </p>
      {step === "first" && lead.eligibility !== "YES" && (
        <p role="alert" className="text-sm text-destructive">
          {label("script.notEligible")}
        </p>
      )}
      {(step === "first" || step === "questions") && (
        <div className="grid gap-3 sm:grid-cols-2">
          {names.map(
            (field) =>
              (field === "shop_line" || step === "first") && (
                <label key={field} className="grid gap-1 text-sm">
                  {label(field === "job_title" ? "jobTitle" : "script.signal")}
                  <input
                    className={control}
                    maxLength={200}
                    value={fields[field]}
                    placeholder={script[field]}
                    onChange={(e) => change(field, e.target.value)}
                  />
                </label>
              ),
          )}
        </div>
      )}
      {steps[step].map((id) =>
        message(id, label(`script.messages.${id}`), script.messages[id]),
      )}
      {step === "first" && (
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-3">
            <h4 className="text-sm font-medium">{label("script.picture")}</h4>
            <CopyButton
              text={label("script.copyPicture")}
              copy={() => copyPng(PICTURE)}
            />
          </div>
          <Image
            src={PICTURE}
            alt={label("script.pictureAlt")}
            width={1080}
            height={1350}
            unoptimized
            className="h-auto w-48 rounded-md border"
          />
        </div>
      )}
      {step === "call" && (
        <ol className="list-decimal space-y-3 pl-5 text-sm">
          {callQuestions.map((question, i) => (
            <li key={question}>
              <span lang="vi">{question}</span>
              {i > 0 && (
                <span className="block text-muted-foreground">
                  {label(`script.notFit.${i}`)}
                </span>
              )}
            </li>
          ))}
        </ol>
      )}
      {step === "questions" &&
        script.answers.map(({ question, answer }, i) => (
          <details key={question} className="border-b pb-3">
            <summary lang="vi" className="cursor-pointer text-sm font-medium">
              {question}
            </summary>
            <div className="pt-3">
              {message(`answer-${i}`, label("script.messages.answer"), answer)}
            </div>
          </details>
        ))}
    </section>
  );
}
