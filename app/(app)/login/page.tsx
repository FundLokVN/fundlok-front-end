import type { Metadata } from "next";
import { GoogleOAuthProvider } from "@react-oauth/google";
import { AuthLayout } from "@/components/auth-layout";
import { AuthFormSwitcher } from "@/components/auth-form-switcher";
import { GOOGLE_CLIENT_ID_OR_PLACEHOLDER } from "@/lib/google-oauth";
import { getServerTranslations } from "@/lib/i18n/server";
import { languageAlternates, localizedPath } from "@/lib/locale-routing";
import { localeAlternates } from "@/lib/seo";

// `?mode=register` opens straight on the sign-up form. This is the only entry
// point to registration now that /register is gone: the footer link, the rate
// page's CTA and the 308 from the old route all land here, and a button that
// says "sign up" has to show the sign-up form rather than a login box.
type LoginSearchParams = Promise<{ mode?: string }>;

const isRegister = (mode: string | undefined) => mode === "register";

export async function generateMetadata({
  searchParams,
}: {
  searchParams: LoginSearchParams;
}): Promise<Metadata> {
  const { mode } = await searchParams;
  const { locale, t } = await getServerTranslations();

  // noindex on both views: neither answers a search. `follow` keeps the links
  // on the page counting. Never also block /login in robots.ts, or Google
  // cannot read this and keeps the URL.
  const robots = { index: false, follow: true };

  // The register view keeps the old /register page's copy and canonicalises to
  // itself, so the 308 does not land on a URL that points somewhere else.
  return isRegister(mode)
    ? {
        robots,
        // hreflang is keyed to the page, not the query: both languages of the
        // register view carry the same ?mode=register suffix.
        alternates: {
          canonical: `${localizedPath("/login", locale)}?mode=register`,
          languages: Object.fromEntries(
            Object.entries(languageAlternates("/login")).map(([lang, href]) => [
              lang,
              `${href}?mode=register`,
            ]),
          ),
        },
        title: t("seo.registerTitle"),
        description: t("seo.registerDescription"),
      }
    : {
        robots,
        alternates: localeAlternates("/login", locale),
        title: t("seo.loginTitle"),
        description: t("seo.loginDescription"),
      };
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: LoginSearchParams;
}) {
  const { mode } = await searchParams;

  return (
    <AuthLayout>
      {/* Only this page signs in with Google, so only this page pays for the
          provider's sign-in script. Never an empty client id:
          @react-oauth/google throws on init with one, and Next turns that
          hydration error into a full-page crash — taking password sign-in
          down with it. See lib/google-oauth.ts. */}
      <GoogleOAuthProvider clientId={GOOGLE_CLIENT_ID_OR_PLACEHOLDER}>
        <AuthFormSwitcher
          initialMode={isRegister(mode) ? "register" : "login"}
        />
      </GoogleOAuthProvider>
    </AuthLayout>
  );
}
