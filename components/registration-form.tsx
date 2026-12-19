"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTurnstile } from "@/hooks/use-turnstile";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { useRegister } from "@/hooks/use-authentication";
import {
  User,
  Mail,
  Lock,
  Phone,
  Loader2,
  Eye,
  EyeOff,
  Gift,
} from "lucide-react";
import { useCapturedReferralCode } from "@/hooks/use-captured-referral";
import { referralOwner, saveReferralCode } from "@/lib/referral-capture";
import { useTranslations } from "@/lib/i18n";
import { apiErrorMessage } from "@/lib/api-error-message";
import { isPasswordBreached, passwordProblem } from "@/lib/password-policy";
import type { ApiError } from "@/lib/types";

// The one signup refusal the visitor can fix themselves. The backend sends no
// X-Error-Code for it yet, so this matches its fixed detail; otherwise
// apiErrorMessage turns it into "check your information" on the Vietnamese
// site and the visitor never learns the number is taken.
const PHONE_TAKEN_DETAIL = "Phone number already registered";

const isPhoneTaken = (error: unknown) => {
  const { status, message } = (error ?? {}) as Partial<ApiError>;
  return status === 400 && message === PHONE_TAKEN_DETAIL;
};

const normalizePhoneNumber = (value: string) =>
  value.trim().replace(/[\s().-]/g, "");

const isValidPhoneNumber = (value: string) => {
  if (!value.trim()) {
    return true;
  }

  const normalized = normalizePhoneNumber(value);

  return (
    /^(?:\+84|84|0)(?:3|5|7|8|9)\d{8}$/.test(normalized) ||
    /^\+?[1-9]\d{7,14}$/.test(normalized)
  );
};

interface RegistrationFormProps {
  // Receives the registered email so the caller can show the verify-email step.
  onSuccess?: (email: string) => void;
}

export function RegistrationForm({ onSuccess }: RegistrationFormProps) {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [phone, setPhone] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  // Optional. Kept on this device and sent after the first sign-in
  // (ReferralCaptureHandler); a code typed here replaces one from a link.
  const [referralCode, setReferralCode] = useState("");
  const linkCode = useCapturedReferralCode();

  // Cloudflare Turnstile Hook
  const {
    turnstileToken,
    turnstileContainerRef,
    reset: resetTurnstile,
  } = useTurnstile();

  const router = useRouter();
  const { toast } = useToast();
  const { mutate: register, isPending } = useRegister();
  const { t, locale, localize } = useTranslations();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!isValidPhoneNumber(phone)) {
      toast({
        variant: "destructive",
        title: t("auth.register.validationErrorTitle"),
        description: t("auth.register.phoneInvalid"),
      });
      return;
    }

    const problem = passwordProblem(password, t);
    if (problem) {
      toast({
        variant: "destructive",
        title: t("auth.register.validationErrorTitle"),
        description: problem,
      });
      return;
    }

    if (password !== confirmPassword) {
      toast({
        variant: "destructive",
        title: t("auth.register.validationErrorTitle"),
        description: t("auth.register.passwordMismatch"),
      });
      return;
    }

    if (!turnstileToken) {
      toast({
        variant: "destructive",
        title: t("auth.register.validationErrorTitle"),
        description: t("auth.securityCheckRequired"),
      });
      return;
    }

    register(
      {
        full_name: fullName,
        email,
        password,
        phone: phone || null,
        turnstile_token: turnstileToken,
      },
      {
        onSuccess: async () => {
          const code = referralCode.trim() || linkCode;
          if (code)
            saveReferralCode(
              code,
              referralCode.trim() ? "SIGNUP" : "LINK",
              await referralOwner(email),
            );
          toast({
            title: t("auth.register.successTitle"),
            description: t("auth.register.successDescription"),
          });
          // Hand the email to the caller so it can show the verify-email step;
          // fall back to the login page when used without a callback.
          if (onSuccess) {
            setTimeout(() => onSuccess(email), 1200);
          } else {
            setTimeout(() => router.push(localize("/login")), 1200);
          }
        },
        onError: (error) => {
          // See login-form.tsx: the token is spent, so a retry without a
          // reset fails on `timeout-or-duplicate` instead of the real error.
          resetTurnstile();
          toast({
            variant: "destructive",
            title: t("auth.register.failedTitle"),
            description: isPasswordBreached(error)
              ? t("auth.passwordPolicy.breached")
              : isPhoneTaken(error)
                ? t("auth.register.phoneTaken")
                : apiErrorMessage(
                    error,
                    locale,
                    t("auth.register.failedDescription"),
                  ),
          });
        },
      },
    );
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="space-y-2">
        <Label htmlFor="fullName">{t("auth.register.fullNameLabel")}</Label>
        <div className="relative">
          <User className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
          <Input
            id="fullName"
            type="text"
            placeholder={t("auth.register.fullNamePlaceholder")}
            className="pl-10"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            required
            disabled={isPending}
          />
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="email">{t("auth.register.emailLabel")}</Label>
        <div className="relative">
          <Mail className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
          <Input
            id="email"
            type="email"
            placeholder={t("auth.register.emailPlaceholder")}
            className="pl-10"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            disabled={isPending}
          />
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="phone">{t("auth.register.phoneLabel")}</Label>
        <div className="relative">
          <Phone className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
          <Input
            id="phone"
            type="tel"
            placeholder={t("auth.register.phonePlaceholder")}
            className="pl-10"
            inputMode="tel"
            autoComplete="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            disabled={isPending}
          />
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="password">{t("auth.register.passwordLabel")}</Label>
        <div className="relative">
          <Lock className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
          <Input
            id="password"
            type={showPassword ? "text" : "password"}
            placeholder={t("auth.register.passwordPlaceholder")}
            className="px-10"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            disabled={isPending}
          />
          <button
            type="button"
            onClick={() => setShowPassword(!showPassword)}
            className="absolute right-3 top-3 text-muted-foreground hover:text-foreground"
          >
            {showPassword ? (
              <EyeOff className="h-4 w-4" />
            ) : (
              <Eye className="h-4 w-4" />
            )}
          </button>
        </div>
        <p className="text-xs text-muted-foreground">
          {t("auth.passwordPolicy.hint")}
        </p>
      </div>
      <div className="space-y-2">
        <Label htmlFor="confirmPassword">
          {t("auth.register.confirmPasswordLabel")}
        </Label>
        <div className="relative">
          <Lock className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
          <Input
            id="confirmPassword"
            type={showConfirmPassword ? "text" : "password"}
            placeholder={t("auth.register.passwordPlaceholder")}
            className="px-10"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            required
            disabled={isPending}
          />
          <button
            type="button"
            onClick={() => setShowConfirmPassword(!showConfirmPassword)}
            className="absolute right-3 top-3 text-muted-foreground hover:text-foreground"
          >
            {showConfirmPassword ? (
              <EyeOff className="h-4 w-4" />
            ) : (
              <Eye className="h-4 w-4" />
            )}
          </button>
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="referralCode">
          {t("auth.register.referralCodeLabel")}
        </Label>
        <div className="relative">
          <Gift className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
          <Input
            id="referralCode"
            type="text"
            placeholder={linkCode ?? t("auth.register.referralCodePlaceholder")}
            className="pl-10 uppercase"
            autoComplete="off"
            autoCapitalize="characters"
            maxLength={64}
            value={referralCode}
            onChange={(e) => setReferralCode(e.target.value)}
            disabled={isPending}
            aria-describedby="referralCodeHint"
          />
        </div>
        <p id="referralCodeHint" className="text-xs text-muted-foreground">
          {linkCode && !referralCode.trim()
            ? t("auth.register.referralCodeFromLink", { code: linkCode })
            : t("auth.register.referralCodeHint")}
        </p>
      </div>

      {/* Cloudflare Turnstile Spam Prevention */}
      {process.env.NEXT_PUBLIC_DISABLE_TURNSTILE !== "true" && (
        <div className="flex justify-center py-2">
          <div ref={turnstileContainerRef} />
        </div>
      )}

      <Button
        type="submit"
        disabled={
          isPending ||
          !email ||
          !password ||
          !confirmPassword ||
          !fullName ||
          !turnstileToken
        }
        className="w-full h-12 text-base font-medium"
      >
        {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
        {isPending ? t("auth.register.submitting") : t("auth.register.submit")}
      </Button>

      <p className="text-xs text-center text-muted-foreground pt-1">
        {t("auth.register.termsNotice").split("{termsLink}")[0]}
        <Link
          href={localize("/terms")}
          className="underline underline-offset-2 hover:text-foreground transition-colors font-medium"
        >
          {t("auth.footer.termsLink")}
        </Link>
        {t("auth.register.termsNotice").split("{termsLink}")[1]}
      </p>
    </form>
  );
}
