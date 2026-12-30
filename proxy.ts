import { NextRequest, NextResponse } from "next/server";
import {
  SUSPENDED,
  middlewareService,
  type CurrentUser,
} from "@/services/middleware.service";
import { applyBackendSecret } from "@/lib/backend-secret";
import { applyClientIp } from "@/lib/client-ip";
import {
  LOCALE_COOKIE,
  LOCALE_HEADER,
  isMarketingPath,
  localeCookie,
  localizedPath,
  marketingRoute,
  parseLocalePath,
  publicPathname,
  type ParsedLocalePath,
} from "@/lib/locale-routing";
import { safeNextPath } from "@/lib/safe-next-path";
import { BRAND_ACCENT_HEADER, isBrandAccentPath } from "@/lib/appearance";
import { NONCE_HEADER, contentSecurityPolicy, createNonce } from "@/lib/csp";
import { SESSION_USER_HEADER, encodeSessionUser } from "@/lib/session-user";

// Same default as next.config.ts and middleware.service.ts. Kept in step with
// both: they all describe one hop, Next → FastAPI.
const API_ORIGIN = process.env.API_URL || "http://127.0.0.1:8000";

// Routes that require a valid session cookie to access.
const PROTECTED_ROUTES = [
  "/dashboard",
  "/project-application",
  "/admin",
  "/select-role",
  "/verify-phone",
  "/kyc",
  "/consent",
];

// Routes that should redirect based on whether the user already has projects.
// `/login` covers sign-up too (?mode=register); /register was removed and now
// 308s here from next.config.
const AUTH_ROUTES = ["/login", "/"];
const APPLICATION_ROUTE = "/project-application";
const DASHBOARD_ROUTE = "/dashboard";
const ADMIN_ROUTE = "/admin";
// Where users without a role pick one (SME / Investor) before continuing.
const SELECT_ROLE_ROUTE = "/select-role";
// Where every SME and investor accepts the Terms & Services and data consent
// (Contract 1), after proving their email and phone and before choosing a role.
const CONSENT_ROUTE = "/consent";
// Where a new account proves a phone number, right after the email link and
// before the consent and the role (see the phone gate below).
const VERIFY_PHONE_ROUTE = "/verify-phone";
// On-demand identity/business verification screen. No longer a blanket entry
// gate — reached only when a user hits a verification-gated action route.
const KYC_ROUTE = "/kyc";
// Phone side of the KYC QR handoff; ungated (see the bypass below).
const KYC_MOBILE_ROUTE = "/kyc/mobile";
// Frontend system-settings page (distinct from the backend /system API prefix).
const SYSTEM_SETTINGS_ROUTE = "/admin/system";
// Users' Lok Bot chats: SYSTEM_ADMIN only, like system settings.
const LOK_BOT_CHATS_ROUTE = "/admin/lok-bot-chats";
const MAINTENANCE_ROUTE = "/maintenance";
// Where a suspended account lands. Reachable ONLY while suspended — see the
// gate below.
const SUSPENDED_ROUTE = "/suspended";

// --- On-demand verification gates ---
// KYC/KYB is NOT a blanket gate after login anymore. Users register, pick a
// role, and browse freely. Verification is only demanded when a user takes a
// value action that legally requires it:
//   INVESTOR invests  → KYC  (the mock /dashboard/invest route)
//   SME asks for fund → KYB  (/project-application)
// Hitting one of these routes unverified sends the user to /kyc?next=<route>,
// and they're returned to the action once approved.
const INVESTOR_KYC_ROUTES = ["/dashboard/invest"];
const SME_KYB_ROUTES = [APPLICATION_ROUTE];

// --- Local-development bypass for the verification gates ---
// The KYB/KYC flows call the GVerify partner API, and app/gverify/client.py
// raises as soon as GVERIFY_BASE_URL / GVERIFY_API_KEY / GVERIFY_PARTNER_CODE
// are unset — so with no partner credentials the screen cannot be passed at
// all locally, which strands SMEs before /project-application.
//
// Two deliberate constraints:
//   * Server-only variable, NOT NEXT_PUBLIC_ — proxy.ts runs on the server, so
//     keeping it off the client bundle means it can never be flipped from the
//     browser.
//   * Hard-guarded on NODE_ENV. These gates enforce a Decree 94 obligation, so
//     a bypass that could be switched on in production would be a real
//     vulnerability rather than a convenience.
//
// This skips the ROUTE GATE only. It does not approve anyone: /gverify/kyb
// still reports the user as unverified, and any backend check stays in force.
const SKIP_VERIFICATION_GATES =
  process.env.NODE_ENV !== "production" &&
  process.env.SKIP_VERIFICATION_GATES === "true";

if (SKIP_VERIFICATION_GATES) {
  console.warn(
    "[proxy] SKIP_VERIFICATION_GATES is on — KYC/KYB route gates are bypassed. " +
      "Local development only; this is inert when NODE_ENV=production.",
  );
}

// The verification kind a route requires for a given role, or null if the route
// is ungated for that role. Matches the exact path and any nested sub-path.
function requiredVerificationForPath(
  pathname: string,
  role?: string,
): "KYC" | "KYB" | null {
  // Returning null here also skips the /gverify/*/status fetch below, since
  // nothing on this request depends on the answer.
  if (SKIP_VERIFICATION_GATES) return null;

  const matches = (routes: string[]) =>
    routes.some((r) => pathname === r || pathname.startsWith(`${r}/`));
  if (role === "INVESTOR" && matches(INVESTOR_KYC_ROUTES)) return "KYC";
  if (role === "SME" && matches(SME_KYB_ROUTES)) return "KYB";
  return null;
}

// Paths whose auth/role rules are handled below. The matcher runs the proxy on
// every page, but anything outside this set (bar /maintenance) only gets the
// language header and the CSP nonce.
function isHandledRoute(pathname: string) {
  return (
    pathname === "/" ||
    pathname === "/login" ||
    pathname === "/verify-email" ||
    pathname === VERIFY_PHONE_ROUTE ||
    pathname === SELECT_ROLE_ROUTE ||
    pathname === CONSENT_ROUTE ||
    pathname === SUSPENDED_ROUTE ||
    pathname.startsWith(KYC_ROUTE) ||
    pathname.startsWith("/dashboard") ||
    pathname.startsWith("/project-application") ||
    pathname.startsWith("/admin")
  );
}

// Continue with the page, carrying the language the URL asked for and this
// request's Content-Security-Policy.
//
// A marketing page (lib/locale-routing.ts MARKETING_PATHS) was prerendered
// once per language under app/[lang]/, so it is REWRITTEN to that build —
// /rate to /vi/rate; /en/rate already is one — and served as it was built. It
// reads no request header, so it gets none, and it carries no nonce, so it
// gets the fixed policy (contentSecurityPolicy(null), see lib/csp.ts).
//
// Otherwise, for /en/... (/en/login) the request is REWRITTEN to the
// unprefixed page (there is one
// page component per route; the prefix is not a separate route tree) and the
// header tells the server to render English. For an unprefixed localized page
// the header says "vi". The header is always overwritten here, never passed
// through, so a client cannot pick a localized page's language by sending it.
//
// The policy goes on the request as well as the response: Next reads the nonce
// out of the request's copy and stamps it on every script it renders. Every
// page the proxy lets through leaves via this function, so none can render
// without its nonce. See lib/csp.ts.
//
// `sessionUser` is the /users/me body this request was routed on, if it was
// looked up at all; the root layout seeds it into React Query so the page does
// not fetch it again (lib/session-user.ts). Like the language header it is
// always overwritten, so a browser cannot hand the page a user of its own.
function continueToPage(
  request: NextRequest,
  route: ParsedLocalePath,
  sessionUser: CurrentUser | null = null,
): NextResponse {
  if (route.locale && isMarketingPath(route.path)) {
    const target = marketingRoute(route.path, route.locale);
    let response: NextResponse;
    if (target === request.nextUrl.pathname) {
      response = NextResponse.next();
    } else {
      const url = request.nextUrl.clone();
      url.pathname = target;
      response = NextResponse.rewrite(url);
    }
    response.headers.set(
      "Content-Security-Policy",
      contentSecurityPolicy(null),
    );
    return response;
  }

  const headers = new Headers(request.headers);
  headers.delete(LOCALE_HEADER);
  if (route.locale) headers.set(LOCALE_HEADER, route.locale);
  headers.delete(BRAND_ACCENT_HEADER);
  if (isBrandAccentPath(route.path)) headers.set(BRAND_ACCENT_HEADER, "1");
  headers.delete(SESSION_USER_HEADER);
  const encodedUser = encodeSessionUser(sessionUser);
  if (encodedUser) headers.set(SESSION_USER_HEADER, encodedUser);

  const nonce = createNonce();
  const csp = contentSecurityPolicy(nonce);
  headers.set(NONCE_HEADER, nonce);
  headers.set("Content-Security-Policy", csp);

  let response: NextResponse;
  if (route.prefixed) {
    const url = request.nextUrl.clone();
    url.pathname = route.path;
    response = NextResponse.rewrite(url, { request: { headers } });
  } else {
    response = NextResponse.next({ request: { headers } });
  }
  response.headers.set("Content-Security-Policy", csp);
  return response;
}

// Carry a refreshed pair into the rest of THIS request, so the session lookup
// below and the page render both see the new access token rather than the
// expired one the browser sent. A Set-Cookie that deletes (Max-Age=0 — the
// backend clears the remember marker that way) removes the cookie instead.
function applyRefreshedCookies(request: NextRequest, setCookies: string[]) {
  for (const line of setCookies) {
    const [pair] = line.split(";");
    const separator = pair.indexOf("=");
    if (separator === -1) continue;
    const name = pair.slice(0, separator).trim();
    if (/;\s*max-age=0\s*(;|$)/i.test(line)) {
      request.cookies.delete(name);
    } else {
      request.cookies.set(name, pair.slice(separator + 1).trim());
    }
  }
}

// Did the visitor get here through the language switcher's link, without its
// script? The switcher writes the cookie and then navigates, but until the page
// hydrates (or in a new tab, or with JavaScript off) the browser just follows
// the href, and the cookie still names the language being left.
//
// The Referer tells that apart from someone arriving on the other language's
// URL: it is the SAME page of this site in the other language, which only the
// switcher links to (every other internal link goes through localize(); an
// unlocalized one to its own page would count as a switch). Browsers send the full path same-origin under our
// Referrer-Policy (next.config.ts); without one the cookie decides, as before.
function isLanguageSwitch(
  request: NextRequest,
  route: ParsedLocalePath,
): boolean {
  const referer = request.headers.get("referer");
  if (!referer || !URL.canParse(referer)) return false;
  const from = new URL(referer);
  // The Host header, not nextUrl: Next normalises nextUrl's hostname.
  if (from.host !== request.headers.get("host")) return false;
  const previous = parseLocalePath(from.pathname);
  return (
    previous.locale !== null &&
    previous.locale !== route.locale &&
    previous.path === route.path
  );
}

export async function proxy(request: NextRequest) {
  // Set-Cookie lines from a session refresh made while routing this request,
  // or from a language switch (isLanguageSwitch).
  // Appended here, once, because routeRequest has a dozen exits (every
  // redirect and pass-through) and each must hand the browser its new pair —
  // a redirect that dropped them would leave the browser holding a refresh
  // token the backend has already rotated out.
  const refreshed: string[] = [];
  const response = await routeRequest(request, refreshed);
  for (const line of refreshed) response.headers.append("Set-Cookie", line);
  return response;
}

async function routeRequest(request: NextRequest, refreshed: string[]) {
  const rawPathname = request.nextUrl.pathname;

  // --- /api/* → FastAPI, stamped with the shared secret --------------------
  //
  // This rewrite duplicates the one in next.config.ts because a config rewrite
  // CANNOT add a request header to its destination — `headers()` sets response
  // headers, and `rewrites()` takes `has`/`missing` conditions but nothing that
  // injects one. Doing the rewrite here is the only way to put
  // X-Backend-Secret on browser-originated API traffic without exposing the
  // secret to the browser — and X-Client-IP next to it, the visitor's address
  // as the platform saw it (lib/client-ip.ts).
  //
  // MUST stay the first thing in this function: everything below calls the
  // backend to resolve the session, and letting an /api request fall through to
  // that would have the proxy fetch through itself.
  //
  // The next.config.ts rewrite is deliberately left in place as a fallback. If
  // this branch ever stops matching, API calls still reach the backend but
  // without the header — Cloudflare then rejects them loudly, which is a far
  // better failure than every request 404ing.
  if (rawPathname.startsWith("/api/")) {
    const target = new URL(
      rawPathname.slice("/api".length) + request.nextUrl.search,
      API_ORIGIN,
    );
    if (target.origin !== new URL(API_ORIGIN).origin) {
      return new NextResponse("Invalid rewrite destination", { status: 400 });
    }
    return NextResponse.rewrite(target, {
      request: {
        headers: applyClientIp(
          applyBackendSecret(new Headers(request.headers)),
        ),
      },
    });
  }

  // --- Language prefix -------------------------------------------------------
  // Public pages have a URL per language: /rate (Vietnamese) and /en/rate
  // (English). See lib/locale-routing.ts. Everything below this block works on
  // the UNPREFIXED path, so every auth and role rule applies to /en/login
  // exactly as it does to /login.
  // /vi/rate and friends: the internal route a marketing page is prerendered
  // at (see continueToPage), not a URL of its own. Sent to the public one, so
  // the same page is never reachable — or indexable — at two addresses.
  const publicPath = publicPathname(rawPathname);
  if (publicPath !== rawPathname) {
    const url = request.nextUrl.clone();
    url.pathname = publicPath;
    return NextResponse.redirect(url, 308);
  }

  const route = parseLocalePath(rawPathname);
  if (route.prefixed && route.locale === null) {
    // /en/dashboard and friends: no English URL exists for pages that are not
    // indexed, so send them to the one URL they have instead of a 404.
    const url = request.nextUrl.clone();
    url.pathname = route.path;
    return NextResponse.redirect(url, 308);
  }
  // A visitor who EXPLICITLY chose a language (the switcher writes the cookie)
  // and opens a public page in the other one is sent to their language's URL,
  // so a returning English reader typing fundlok.com is not dropped into
  // Vietnamese every visit.
  //
  // Safe for search: crawlers carry no cookie, so they always get exactly the
  // URL they asked for and every URL keeps its own language. 307 plus
  // no-store/Vary so neither the browser nor a CDN caches the redirect and
  // replays it to someone without the cookie.
  //
  // Unless they are choosing a language right now: then the URL is the newer
  // choice, and the cookie is brought into line with it instead.
  const preferred = request.cookies.get(LOCALE_COOKIE)?.value;
  if (
    route.locale !== null &&
    (preferred === "en" || preferred === "vi") &&
    preferred !== route.locale
  ) {
    if (isLanguageSwitch(request, route)) {
      refreshed.push(localeCookie(route.locale));
    } else {
      const url = request.nextUrl.clone();
      url.pathname = localizedPath(route.path, preferred);
      const response = NextResponse.redirect(url, 307);
      response.headers.set("Cache-Control", "private, no-store");
      response.headers.set("Vary", "Cookie");
      return response;
    }
  }

  const pathname = route.path;
  const effectiveLocale =
    route.locale ??
    (preferred === "en" || preferred === "vi" ? preferred : "vi");
  const localizedLoginPath = localizedPath("/login", effectiveLocale);
  // Set once the session is known, below; the early exits pass before then.
  let sessionUser: CurrentUser | null = null;
  const pass = () => continueToPage(request, route, sessionUser);

  // Pages with no auth, role or maintenance rule — the marketing pages (why-us,
  // rate, faq, contact, terms), /forgot-password, /reset-password, the 404 —
  // are in the matcher only for the language, the CSP and (marketing) the
  // rewrite to their prerendered build.
  // Returning here keeps them off the session lookup below.
  if (!isHandledRoute(pathname) && pathname !== MAINTENANCE_ROUTE) {
    return pass();
  }

  // Phone side of the KYC QR handoff. Opened by scanning a QR on another
  // device, so there is no session cookie here — auth is the short-lived
  // handoff token in the query string, validated by the backend on submit.
  // Must bypass every session-based gate (login redirect, KYC gate, …).
  //
  // The exact route or below it only. A bare prefix also matched siblings
  // such as /kyc/mobile-review, which would have skipped every gate the day
  // one was added.
  if (
    pathname === KYC_MOBILE_ROUTE ||
    pathname.startsWith(`${KYC_MOBILE_ROUTE}/`)
  ) {
    return pass();
  }
  // Where the maintenance flag matters (see the gate below), start its lookup
  // now so it runs alongside the session lookup instead of after it. It never
  // rejects (failures resolve to null), so an early redirect that leaves it
  // un-awaited is harmless.
  const isMaintenancePage = pathname === MAINTENANCE_ROUTE;
  const isRegistration =
    pathname === "/login" &&
    request.nextUrl.searchParams.get("mode") === "register";
  const maintenanceLookup =
    isMaintenancePage || isRegistration
      ? middlewareService.getMaintenance(request)
      : null;

  let accessToken = request.cookies.get("access_token")?.value;
  let session = accessToken
    ? await middlewareService.getCurrentUser(request)
    : null;

  // The access token lives 30 minutes; the refresh token 14 days. Reading only
  // the first meant every session ended at the 30-minute mark on the next page
  // load: a remembered login's access cookie expires with its token (so the
  // browser stops sending it), and a session-scoped one is still sent but
  // 401s. Either way the user was bounced to /login holding a perfectly good
  // refresh token — "remember me does nothing". The client-side refresh in
  // lib/api-client.ts never got a chance, because this redirect runs first.
  //
  // So: no usable access token but a refresh cookie → rotate here, once, and
  // carry on as that user. SUSPENDED is not retried — the backend refuses to
  // refresh a suspended account anyway.
  if (session === null && request.cookies.has("refresh_token")) {
    const setCookies = await middlewareService.refreshSession(request);
    if (setCookies) {
      applyRefreshedCookies(request, setCookies);
      refreshed.push(...setCookies);
      accessToken = request.cookies.get("access_token")?.value;
      session = accessToken
        ? await middlewareService.getCurrentUser(request)
        : null;
    }
  }
  const isAuthenticated = !!accessToken;

  // A suspended account holds a valid cookie but the backend refuses it. Sent
  // to /login it would loop: the password is right, sign-in is refused, and
  // nothing says why. /suspended is the one page that explains it, so this
  // gate runs before every other redirect below.
  const isSuspendedSession = session === SUSPENDED;
  if (isSuspendedSession && pathname !== SUSPENDED_ROUTE) {
    return NextResponse.redirect(new URL(SUSPENDED_ROUTE, request.url));
  }
  // Nobody else has any business on that page.
  if (!isSuspendedSession && pathname === SUSPENDED_ROUTE) {
    return NextResponse.redirect(
      new URL(isAuthenticated ? "/dashboard" : localizedLoginPath, request.url),
    );
  }

  const currentUser = session === SUSPENDED ? null : session;
  sessionUser = currentUser;

  // A cookie the backend will not honour is NOT a session.
  //
  // `isAuthenticated` only means "an access_token cookie exists". Once that
  // token expires the cookie is still there, but /users/me 401s and
  // currentUser is null — and every role gate below then reads the user as
  // having no role. An admin refreshing /admin was bounced to /select-role by
  // the admin gate, because authRedirectTarget computes to SELECT_ROLE_ROUTE
  // when there is no role to redirect on. That is the "it asks me to choose a
  // role again" report: not a lost role, a lost session being mistaken for
  // one.
  //
  // Treat it as signed out and say so, keeping ?from= so the user returns to
  // where they were once they sign in again.
  // `!isSuspendedSession` matters: a suspended session also has a null
  // currentUser, and without this it would be bounced to /login — the exact
  // unexplained loop /suspended exists to prevent.
  if (
    isAuthenticated &&
    !currentUser &&
    !isSuspendedSession &&
    isHandledRoute(pathname)
  ) {
    const isPublicEntry =
      AUTH_ROUTES.some((route) => pathname === route) ||
      pathname === "/verify-email";
    if (!isPublicEntry) {
      const loginUrl = new URL(localizedLoginPath, request.url);
      loginUrl.searchParams.set("from", pathname);
      const response = NextResponse.redirect(loginUrl);
      // Clear the stale access token so the next request skips /users/me.
      //
      // NOT the refresh token. Reaching here means the refresh above failed,
      // and a live session can fail it without being dead: refreshSession
      // returns null on a timeout or a backend hiccup too, and a response
      // racing this one (another tab, the client-side refresh in
      // lib/api-client.ts) may be carrying a newer pair to the browser that a
      // delete here would land on top of. Either way, deleting the cookie
      // would sign out someone who is still signed in. A genuinely dead
      // refresh cookie costs one 401 per page load until the next sign-in
      // overwrites it, and the backend's logout already clears it.
      response.cookies.delete("access_token");
      return response;
    }
  }
  const isSystemAdmin = currentUser?.role === "SYSTEM_ADMIN";
  const isAdmin = currentUser?.role === "ADMIN";
  // Both ADMIN and SYSTEM_ADMIN may enter the /admin area (mirrors require_admin).
  const canAccessAdmin = isAdmin || isSystemAdmin;
  const isInvestor = currentUser?.role === "INVESTOR";
  // Authenticated users with no role yet must pick one on the select-role page.
  const hasRole = !!currentUser?.role;

  // --- Maintenance gate ---
  // Block registration during maintenance and keep sign-in available so
  // system admins can turn maintenance off.
  // System admins are never blocked.
  //
  // Scope is deliberate and load-bearing: the flag is only READ on that route
  // and /maintenance itself. Pages without auth rules (/why-us, /faq,
  // /contact, …) return before the session lookup above, and `/` is matched
  // but never reaches this branch — so browsing the site costs zero
  // maintenance lookups.
  // The lookup itself is cached in middleware.service.ts; see the note there
  // for why prefetches can't simply be skipped instead. The lookup was
  // started before the session lookup (maintenanceLookup, above).
  if (maintenanceLookup) {
    const maintenance = await maintenanceLookup;
    const maintenanceOn = !!maintenance?.enabled;

    if (maintenanceOn && isRegistration && !isSystemAdmin) {
      return NextResponse.redirect(new URL(MAINTENANCE_ROUTE, request.url));
    }

    // Don't strand anyone on the maintenance page once it's lifted.
    if (!maintenanceOn && isMaintenancePage) {
      return NextResponse.redirect(new URL("/", request.url));
    }
  }

  // Anything outside the auth/role-managed set just passes through.
  if (!isHandledRoute(pathname)) {
    return pass();
  }

  // Verification is now on-demand, not a login gate. Fetch approval only when it
  // can actually matter this request — on a verification-gated route, or on
  // /kyc itself — so the common path stays at a single /users/me call. Admins
  // are backend-managed and never verify.
  const requiredKind = requiredVerificationForPath(pathname, currentUser?.role);
  const onKycRoute = pathname.startsWith(KYC_ROUTE);
  const shouldCheckApproval =
    isAuthenticated &&
    !!currentUser &&
    hasRole &&
    !canAccessAdmin &&
    (requiredKind !== null || onKycRoute);
  // null = not looked up / unreadable; only a definite `false` blocks a route
  // and only a definite `true` releases /kyc, so a backend hiccup can't loop.
  const isApproved = shouldCheckApproval
    ? await middlewareService.getVerificationApproved(
        request,
        currentUser?.role,
      )
    : null;

  // Post-login landing no longer depends on KYC or project count — users land on
  // their normal home and are routed to verification only by the action gate.
  const authRedirectTarget = canAccessAdmin
    ? ADMIN_ROUTE
    : !hasRole
      ? SELECT_ROLE_ROUTE
      : DASHBOARD_ROUTE;

  // Where to send the user out of /kyc: back to the action they were attempting
  // (?next=), else their normal landing.
  const postKycTarget =
    safeNextPath(request.nextUrl.searchParams.get("next")) ??
    authRedirectTarget;

  // Redirect unauthenticated users away from /verify-email to login — unless
  // they arrived on the emailed link, which carries its own credential in
  // ?token= and is opened from a mail client with no session cookie (same
  // shape as the /kyc/mobile handoff above). Redirecting those to /login threw
  // the token away, so the first verification email appeared to do nothing and
  // only a resend — clicked while already logged in — could verify an account.
  const hasVerificationToken = !!request.nextUrl.searchParams.get("token");
  if (
    !isAuthenticated &&
    pathname === "/verify-email" &&
    !hasVerificationToken
  ) {
    const loginUrl = new URL(localizedLoginPath, request.url);
    loginUrl.searchParams.set("from", pathname);
    return NextResponse.redirect(loginUrl);
  }

  // Redirect authenticated & verified users away from /verify-email.
  if (
    isAuthenticated &&
    currentUser &&
    currentUser.email_verified === true &&
    pathname === "/verify-email"
  ) {
    return NextResponse.redirect(new URL(authRedirectTarget, request.url));
  }

  // Redirect authenticated but unverified users to /verify-email.
  if (
    isAuthenticated &&
    currentUser &&
    currentUser.email_verified === false &&
    pathname !== "/verify-email"
  ) {
    return NextResponse.redirect(new URL("/verify-email", request.url));
  }

  // Phone gate: right after the email, before the consent and the role. A new
  // account — password sign-up or Google — proves a phone number by one-time
  // code before anything else, and the backend refuses PATCH /users/me/role
  // until it has.
  // The backend computes the flag (every SME and investor without a verified
  // phone, old accounts included; never staff), so
  // this reads it rather than re-deriving the rule. `=== true` so a backend
  // that predates the flag gates nobody.
  const needsPhoneVerification =
    isAuthenticated &&
    !!currentUser &&
    currentUser.email_verified !== false &&
    currentUser.phone_verification_required === true;
  if (needsPhoneVerification) {
    if (pathname !== VERIFY_PHONE_ROUTE) {
      // Remember the page (e.g. a repayment link from a Zalo reminder) so the
      // code step returns there, as the consent gate below does.
      const phoneUrl = new URL(VERIFY_PHONE_ROUTE, request.url);
      if (!AUTH_ROUTES.includes(pathname)) {
        phoneUrl.searchParams.set("next", pathname + request.nextUrl.search);
      }
      return NextResponse.redirect(phoneUrl);
    }
    // On /verify-phone with nothing else allowed first: the consent and role
    // gates below would otherwise send them straight back out.
    return pass();
  }
  // Nobody else has any business on that page.
  if (
    isAuthenticated &&
    currentUser &&
    !needsPhoneVerification &&
    pathname === VERIFY_PHONE_ROUTE
  ) {
    return NextResponse.redirect(new URL(authRedirectTarget, request.url));
  }

  const needsConsent =
    isAuthenticated &&
    !!currentUser &&
    !canAccessAdmin &&
    currentUser.email_verified !== false &&
    currentUser.consent_required === true;
  if (needsConsent) {
    if (pathname !== CONSENT_ROUTE) {
      const consentUrl = new URL(CONSENT_ROUTE, request.url);
      if (!AUTH_ROUTES.includes(pathname)) {
        consentUrl.searchParams.set("next", pathname + request.nextUrl.search);
      }
      return NextResponse.redirect(consentUrl);
    }
    // On /consent with nothing else allowed first: the gates below (a new
    // account has no role yet) would otherwise send them straight back out.
    return pass();
  }
  // Nothing to accept: don't strand anyone on /consent.
  if (
    isAuthenticated &&
    currentUser &&
    !needsConsent &&
    pathname === CONSENT_ROUTE
  ) {
    const next = safeNextPath(request.nextUrl.searchParams.get("next"));
    return NextResponse.redirect(
      new URL(next ?? authRedirectTarget, request.url),
    );
  }

  // Send authenticated users without a role to the select-role screen — but
  // only once their email and phone are verified and the consent is given, so this never fights the
  // gates above (an unverified roleless user stays on /verify-email, then
  // /verify-phone, then /consent).
  if (
    isAuthenticated &&
    currentUser &&
    !hasRole &&
    currentUser.email_verified !== false &&
    !needsPhoneVerification &&
    pathname !== SELECT_ROLE_ROUTE &&
    pathname !== "/verify-email" &&
    pathname !== VERIFY_PHONE_ROUTE
  ) {
    return NextResponse.redirect(new URL(SELECT_ROLE_ROUTE, request.url));
  }

  // Users who already have a role shouldn't sit on the select-role screen.
  if (isAuthenticated && hasRole && pathname === SELECT_ROLE_ROUTE) {
    return NextResponse.redirect(new URL(authRedirectTarget, request.url));
  }

  // Action gate: an unverified user attempting a gated action (investor →
  // invest, SME → apply for funding) is sent to /kyc, remembering where they
  // were headed so approval returns them there. Only a definite `false` blocks.
  if (requiredKind !== null && isApproved === false) {
    const kycUrl = new URL(KYC_ROUTE, request.url);
    kycUrl.searchParams.set("next", pathname + request.nextUrl.search);
    return NextResponse.redirect(kycUrl);
  }

  // Don't strand a user on /kyc when there's nothing to verify: admins never
  // verify, and an already-approved user is sent on to their intended action
  // (?next=) or landing. A verifying role with an unreadable status
  // (isApproved === null) is left on /kyc so a backend hiccup can't loop them.
  // Except `?reverify=1`: an investor locked after disbursement day verifies
  // again to unlock (Contract 4 Art. 5.4); the KYC page decides, from
  // /gverify/kyc/status's `reverify_required`, whether there is anything to do.
  const reverifying = request.nextUrl.searchParams.get("reverify") === "1";
  if (onKycRoute && (canAccessAdmin || (isApproved === true && !reverifying))) {
    return NextResponse.redirect(new URL(postKycTarget, request.url));
  }

  // Redirect authenticated users away from auth pages to their landing page.
  if (currentUser && AUTH_ROUTES.some((r) => pathname === r)) {
    return NextResponse.redirect(new URL(authRedirectTarget, request.url));
  }

  // Redirect unauthenticated users away from protected pages to login.
  if (
    !isAuthenticated &&
    PROTECTED_ROUTES.some((r) => pathname.startsWith(r))
  ) {
    const loginUrl = new URL(localizedLoginPath, request.url);
    loginUrl.searchParams.set("from", pathname);
    return NextResponse.redirect(loginUrl);
  }

  // Restrict /admin to admin-capable roles — send everyone else to their landing page.
  if (isAuthenticated && !canAccessAdmin && pathname.startsWith(ADMIN_ROUTE)) {
    return NextResponse.redirect(new URL(authRedirectTarget, request.url));
  }

  // Restrict /admin/system and /admin/lok-bot-chats to SYSTEM_ADMIN — regular
  // admins go back to /admin.
  if (
    isAuthenticated &&
    !isSystemAdmin &&
    (pathname.startsWith(SYSTEM_SETTINGS_ROUTE) ||
      pathname.startsWith(LOK_BOT_CHATS_ROUTE))
  ) {
    return NextResponse.redirect(new URL(ADMIN_ROUTE, request.url));
  }

  // Block SME users from the marketplace listing, /dashboard/projects. Its
  // project pages (/dashboard/projects/<id>) stay open: the SME dashboard
  // links an SME to their own one, as it did when it was project-details.
  if (
    isAuthenticated &&
    !isInvestor &&
    !canAccessAdmin &&
    (pathname === "/dashboard/projects" || pathname === "/dashboard/projects/")
  ) {
    return NextResponse.redirect(new URL(DASHBOARD_ROUTE, request.url));
  }

  // Note: SME project-based routing (no-project SMEs see a dashboard empty
  // state; SMEs who already have a project are kept off /project-application)
  // is handled client-side now — the dashboard and application pages redirect
  // themselves. The middleware no longer counts projects.

  return pass();
}

export const config = {
  matcher: [
    // Every backend call the browser makes. Without it the /api branch above
    // never runs and the secret is never attached — the failure would be
    // silent, since next.config.ts still proxies the traffic.
    "/api/:path*",
    // Every page, because every page needs a Content-Security-Policy (a page
    // the proxy skipped would get none at all) and the marketing pages need
    // the rewrite to their prerendered build. Pages without auth
    // rules return before any session or maintenance lookup, so matching them
    // costs no backend call. Excludes Next's build assets, Vercel's analytics
    // endpoints and any path with a file extension — public/ files,
    // robots.txt, sitemap.xml, llms.txt — none of which is a page.
    "/((?!_next/|_vercel/|.*\\.).*)",
  ],
};
