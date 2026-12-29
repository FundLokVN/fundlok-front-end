import { useState } from "react";
import Image from "next/image";
import { Check, Copy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useCurrentUser } from "@/hooks/use-authentication";
import { useToast } from "@/hooks/use-toast";
import { copyPng } from "@/lib/copy-image";
import { CONTROL_HOVER } from "@/lib/ui-tokens";
import type { Detail } from "@/services/bd.service";
import {
  answers,
  callQuestions,
  messages,
  type MessageId,
} from "./outreach-script";
import { card, control, useLabels } from "./shared";

const PICTURE = "/images/outreach/how-fundlok-works-vi.png";
const TITLE_KEY = "bd-outreach-job-title";
const steps: Record<string, MessageId[]> = {
  first: ["first"],
  reminder: ["reminder"],
  welcome: ["welcome", "consentCall", "consentZalo", "noThanks"],
  call: ["opening"],
  close: ["closeCompany", "closeHousehold"],
  questions: [],
};
const startAt: Record<string, string> = {
  CONTACTED: "reminder",
  INTERESTED: "call",
};

type Field = "title" | "signal";
const blanks: Record<Field, string> = {
  title: "{chức vụ}",
  signal: "{tín hiệu cụ thể}",
};
const shown = (field: Field, value: string) => value.trim() || blanks[field];
// Where a field sits in the script, so typing in it can update a message that
// was already edited by hand without touching the rest of that message.
const places: Record<Field, ((value: string) => string)[]> = {
  title: [(v) => `, ${v} của FundLok`],
  signal: [(v) => `xem ${v} của shop`, (v) => `thấy ${v} nên`],
};

function savedTitle() {
  try {
    const saved = window.localStorage.getItem(TITLE_KEY);
    if (saved !== null) return saved;
  } catch {
    // Storage blocked: use the default.
  }
  return "Chăm sóc khách hàng";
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
  onChange,
}: {
  title: string;
  text: string;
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
    </div>
  );
}

export function OutreachScript({ lead }: { lead: Detail }) {
  const { label } = useLabels();
  const { data: user } = useCurrentUser();
  const [step, setStep] = useState(startAt[lead.status] ?? "first");
  const [fields, setFields] = useState<Record<Field, string>>(() => ({
    title: savedTitle(),
    signal: "",
  }));
  const [drafts, setDrafts] = useState<Record<string, string>>({});

  function change(field: Field, next: string) {
    setDrafts(
      Object.fromEntries(
        Object.entries(drafts).map(([id, text]) => [
          id,
          places[field].reduce(
            (t, place) =>
              t.replace(place(shown(field, fields[field])), () =>
                place(shown(field, next)),
              ),
            text,
          ),
        ]),
      ),
    );
    setFields({ ...fields, [field]: next });
    if (field !== "title") return;
    try {
      window.localStorage.setItem(TITLE_KEY, next);
    } catch {
      // Storage blocked: the title just isn't remembered.
    }
  }

  function message(id: string, title: string, template: string) {
    const text =
      drafts[id] ??
      template
        .replace(blanks.title, () => shown("title", fields.title))
        .replace(blanks.signal, () => shown("signal", fields.signal))
        .replaceAll("{Tên thương hiệu}", () => lead.brand)
        .replace("{Tên}", (blank) => user?.full_name || blank);
    return (
      <Message
        key={id}
        title={title}
        text={text}
        onChange={(value) => setDrafts({ ...drafts, [id]: value })}
      />
    );
  }

  return (
    <section className={card}>
      <h3 className="font-medium">{label("script.heading")}</h3>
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
          {(["title", "signal"] as const).map(
            (field) =>
              (field === "signal" || step === "first") && (
                <label key={field} className="grid gap-1 text-sm">
                  {label(field === "title" ? "jobTitle" : "script.signal")}
                  <input
                    className={control}
                    maxLength={200}
                    value={fields[field]}
                    placeholder={
                      field === "signal" ? "các mẫu ví và túi da" : undefined
                    }
                    onChange={(e) => change(field, e.target.value)}
                  />
                </label>
              ),
          )}
        </div>
      )}
      {steps[step].map((id) =>
        message(id, label(`script.messages.${id}`), messages[id]),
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
        answers.map(({ question, answer }) => (
          <details key={question} className="border-b pb-3">
            <summary lang="vi" className="cursor-pointer text-sm font-medium">
              {question}
            </summary>
            <div className="pt-3">
              {message(question, label("script.messages.answer"), answer)}
            </div>
          </details>
        ))}
    </section>
  );
}
