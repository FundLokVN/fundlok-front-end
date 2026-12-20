"use client";

import React, { useState, useSyncExternalStore } from "react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { useTurnstile } from "@/hooks/use-turnstile";
import { useSubmitContact } from "@/hooks/use-contact";
import { CONTACT_PURPOSE_OPTIONS } from "@/lib/constants/contact-purposes";
import { Loader2, ArrowRight } from "lucide-react";
import { useTranslations } from "@/lib/i18n";
import { apiErrorMessage } from "@/lib/api-error-message";

const field =
  "w-full min-w-0 rounded-xl border border-border bg-background/40 px-3.5 py-3 text-base sm:text-sm font-normal outline-none focus-visible:ring-2 focus-visible:ring-ring";
// Keep the static server render and the first browser render identical.
const noSubscribe = () => () => {};
function linkedPurpose() {
  const value = new URLSearchParams(window.location.search).get("purpose");
  return (
    CONTACT_PURPOSE_OPTIONS.find((option) => option.value === value)?.value ??
    ""
  );
}

export function ContactForm() {
  const { t, locale } = useTranslations();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const initialPurpose = useSyncExternalStore(
    noSubscribe,
    linkedPurpose,
    () => "",
  );
  const [chosenPurpose, setPurpose] = useState<string>();
  const purpose = chosenPurpose ?? initialPurpose;
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");

  // Cloudflare Turnstile Hook
  const {
    turnstileToken,
    turnstileError,
    turnstileContainerRef,
    reset: resetTurnstile,
  } = useTurnstile({ appearance: "interaction-only", size: "flexible" });

  const { toast } = useToast();
  const submitContact = useSubmitContact();
  const isPending = submitContact.isPending;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    // The trigger is a button, not a <select>, so `required` can't enforce this.
    if (!purpose) {
      toast({
        variant: "destructive",
        title: t("contactPage.form.purposeRequired"),
        description: t("contactPage.form.selectPurpose"),
      });
      return;
    }

    if (!turnstileToken) {
      toast({
        variant: "destructive",
        title: t("contactPage.form.securityCheckRequired"),
        description: t("contactPage.form.completeSecurityCheck"),
      });
      return;
    }

    submitContact.mutate(
      {
        name,
        email,
        purpose,
        subject,
        message,
        turnstile_token: turnstileToken,
      },
      {
        onSuccess: () => {
          toast({
            title: t("contactPage.form.messageSent"),
            description: t("contactPage.form.inquirySubmitted"),
          });

          // Reset form states
          setName("");
          setEmail("");
          setPurpose("");
          setSubject("");
          setMessage("");
          // Reset Turnstile widget visually
          resetTurnstile();
        },
        onError: (error) => {
          resetTurnstile();
          toast({
            variant: "destructive",
            title: t("contactPage.form.failedToSendMessage"),
            description: apiErrorMessage(
              error,
              locale,
              locale === "vi"
                ? "Đã có lỗi xảy ra. Vui lòng thử lại."
                : "Something went wrong. Please try again.",
            ),
          });
        },
      },
    );
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4 text-sm font-medium">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="grid min-w-0 gap-2">
          {t("contactPage.form.namePlaceholder")}
          <input
            type="text"
            autoComplete="name"
            name="name"
            className={field}
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            disabled={isPending}
          />
        </label>
        <label className="grid min-w-0 gap-2">
          {t("contactPage.form.emailPlaceholder")}
          <input
            type="email"
            autoComplete="email"
            name="email"
            className={field}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            disabled={isPending}
          />
        </label>
      </div>
      <div className="grid gap-2">
        <label htmlFor="contact-purpose">{t("contactPage.form.topic")}</label>
        <Select value={purpose} onValueChange={setPurpose} disabled={isPending}>
          <SelectTrigger
            id="contact-purpose"
            aria-required="true"
            className={
              field + " data-[size=default]:h-auto whitespace-normal text-left"
            }
          >
            <SelectValue
              placeholder={t("contactPage.form.purposePlaceholder")}
            />
          </SelectTrigger>
          <SelectContent>
            {CONTACT_PURPOSE_OPTIONS.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {t("contactPage.form.purposes." + option.labelKey)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <label className="grid gap-2">
        {t("contactPage.form.subjectPlaceholder")}
        <input
          type="text"
          name="subject"
          className={field}
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
          required
          disabled={isPending}
        />
      </label>
      <label className="grid gap-2">
        {t("contactPage.form.messagePlaceholder")}
        <textarea
          rows={4}
          name="message"
          placeholder={t("contactPage.form.hint")}
          className={field + " resize-y"}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          required
          disabled={isPending}
        />
      </label>
      {process.env.NEXT_PUBLIC_DISABLE_TURNSTILE !== "true" && (
        <div ref={turnstileContainerRef} />
      )}
      {turnstileError && (
        <div role="alert">
          {t("contactPage.form.checkFailed")}{" "}
          <button type="button" className="underline" onClick={resetTurnstile}>
            {t("contactPage.form.retry")}
          </button>
        </div>
      )}
      <button
        type="submit"
        disabled={isPending || !turnstileToken}
        className="inline-flex w-full items-center justify-center gap-3 rounded-full bg-emerald-800 px-5 py-3.5 font-semibold text-white hover:bg-emerald-900 dark:bg-emerald-300 dark:text-emerald-950 dark:hover:bg-emerald-200 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
      >
        {isPending
          ? t("contactPage.form.sending")
          : t("contactPage.form.sendMessage")}
        {isPending ? (
          <Loader2 aria-hidden className="size-4 animate-spin" />
        ) : (
          <ArrowRight size={18} aria-hidden />
        )}
      </button>
    </form>
  );
}
