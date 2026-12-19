/**
 * Stub referral endpoints (backend app/referrals/router.py and admin_router.py)
 * for the E2E suite and local previews. Like the rest of the stub, it asserts
 * nothing about the real API: it answers the shapes the referral screens read.
 *
 * Which referral state a customer sees is picked with the `stub_referral`
 * cookie (support/auth.ts sets it):
 *   unset      → codes not open yet: the placeholder agreement ref-v0.1, as in
 *                production until the final text is loaded
 *   agreement  → the final agreement to accept (ref-v1.0); accepting gives a code
 *   code       → a customer with a code, paid by bank transfer
 *   staff      → a staff member with a code, paid through payroll
 *   paused     → `code`, with a pause scheduled
 * `stub_referrer=locked` makes the customer's own referrer fixed.
 *
 * Mutable state (an accepted agreement, the customer's referrer, statement
 * decisions, staff, settings, rates) is keyed by stub_scope so one test's
 * changes never reach another's.
 */

import type { IncomingMessage, ServerResponse } from "http";

type Json = (
  res: ServerResponse,
  status: number,
  body: unknown,
  headers?: Record<string, string>,
) => void;

export interface ReferralStubContext {
  req: IncomingMessage;
  res: ServerResponse;
  url: URL;
  path: string;
  method: string;
  user: { id: string; role?: string | null; full_name: string };
  /** verificationScope(req, key): the test's slice of the stub's state. */
  scope: (key: string) => string;
  readCookie: (req: IncomingMessage, name: string) => string | null;
  readBody: (req: IncomingMessage) => Promise<Record<string, unknown>>;
  json: Json;
}

const OWN_CODE = "7K3M9Q2P";
const FINAL_VERSION = "ref-v1.0";
const PLACEHOLDER_VERSION = "ref-v0.1";

const AGREEMENT_TEXT = {
  en: `# FundLok Referral Agreement

**Stub text for end-to-end tests.** Not the agreement customers accept.

## 1. Commission

- 0.5% of a business's first disbursed loan you referred
- 0.25% of new money an investor you referred puts in

## 2. Payment

Paid monthly by bank transfer after a 10% personal income tax withholding.`,
  vi: `# Thỏa thuận Giới thiệu FundLok

**Văn bản giả lập cho kiểm thử.** Không phải thỏa thuận khách hàng chấp nhận.

## 1. Hoa hồng

- 0,5% khoản vay giải ngân đầu tiên của doanh nghiệp do bạn giới thiệu
- 0,25% vốn mới của nhà đầu tư do bạn giới thiệu

## 2. Thanh toán

Thanh toán hằng tháng bằng chuyển khoản sau khi khấu trừ 10% thuế thu nhập cá nhân.`,
} as const;

const accepted = new Set<string>();
const referrers = new Map<
  string,
  { masked: string; code: string; source: string }
>();
const statementState = new Map<string, Map<string, string>>();
const staffState = new Map<string, Record<string, unknown>[]>();
const settingsState = new Map<string, Record<string, unknown>>();
const rateState = new Map<string, Record<string, unknown>[]>();

function errorCode(
  ctx: ReferralStubContext,
  status: number,
  code: string,
  message: string,
) {
  ctx.json(ctx.res, status, { detail: message }, { "x-error-code": code });
  return true;
}

function referralMode(ctx: ReferralStubContext): string {
  return ctx.readCookie(ctx.req, "stub_referral") ?? "placeholder";
}

function meFor(ctx: ReferralStubContext) {
  const mode = referralMode(ctx);
  const scoped = ctx.scope(ctx.user.id);
  const staff = mode === "staff";
  const hasCode =
    staff ||
    mode === "code" ||
    mode === "paused" ||
    (mode === "agreement" && accepted.has(scoped));
  const version = mode === "placeholder" ? PLACEHOLDER_VERSION : FINAL_VERSION;
  return {
    eligible: hasCode,
    agreement_required: !staff && !hasCode,
    agreement_version: version,
    code: hasCode ? OWN_CODE : null,
    link_path: hasCode ? `/r/${OWN_CODE}` : null,
    is_staff: staff,
    referred_locked_count: hasCode ? 3 : 0,
    referred_open_count: hasCode ? 2 : 0,
    payout: {
      payable: hasCode,
      blocker: null,
      balance_vnd: hasCode ? 1_250_000 : 0,
      channel: staff ? "PAYROLL" : "BANK",
    },
    paused_from: mode === "paused" ? "2027-01-15" : null,
  };
}

function myStatements(ctx: ReferralStubContext) {
  if (!meFor(ctx).code) return [];
  const staff = referralMode(ctx) === "staff";
  return [
    {
      period_month: "2026-12-01",
      opening_balance_vnd: 0,
      earned_vnd: 1_400_000,
      deducted_vnd: -150_000,
      held_vnd: 200_000,
      closing_balance_vnd: 1_250_000,
      status: "DRAFT",
      carry_reason: null,
      channel: staff ? "PAYROLL" : "BANK",
      paid_at: null,
      pit_withheld_vnd: null,
      net_vnd: null,
    },
    {
      period_month: "2026-11-01",
      opening_balance_vnd: 0,
      earned_vnd: 2_000_000,
      deducted_vnd: 0,
      held_vnd: 0,
      closing_balance_vnd: 2_000_000,
      status: "PAID",
      carry_reason: null,
      channel: staff ? "PAYROLL" : "BANK",
      paid_at: "2026-12-05T03:00:00Z",
      pit_withheld_vnd: staff ? 0 : 200_000,
      net_vnd: staff ? 2_000_000 : 1_800_000,
    },
  ];
}

// --- Admin fixtures -------------------------------------------------------

// Statements are built on the 1st for the month before, which is the month
// the admin Statements tab opens on.
function lastMonth(): string {
  const now = new Date();
  const year = now.getMonth() === 0 ? now.getFullYear() - 1 : now.getFullYear();
  const month = now.getMonth() === 0 ? 12 : now.getMonth();
  return `${year}-${String(month).padStart(2, "0")}-01`;
}

const REFERRER_A = "3f2a9c1e-7b4d-4e8a-9c21-5d6e7f8a9b01";
const REFERRER_B = "8b7c6d5e-1a2b-4c3d-8e9f-0a1b2c3d4e5f";
export const STUB_REFERRED_CUSTOMER = "c41d2e3f-5a6b-4c7d-9e8f-1a2b3c4d5e6f";
const CUSTOMER = STUB_REFERRED_CUSTOMER;

function entry(id: string, kind: string, amount: number, held = false) {
  return {
    id,
    referrer_user_id: REFERRER_A,
    customer_user_id: CUSTOMER,
    side: "SME",
    kind,
    reason: kind === "EARN" ? null : "NOT_RECEIVED",
    tranche_id: "00000000-0000-0000-0000-0000000000d1",
    window_id: null,
    reverses_entry_id: null,
    attribution_version: 1,
    activated_at: "2026-12-03T03:00:00Z",
    amount_vnd: amount,
    basis_vnd: 280_000_000,
    rate_version_id: "rate-1",
    sme_is_repeat: false,
    sme_bps: 50,
    outstanding_before_vnd: null,
    peak_before_vnd: null,
    new_money_vnd: null,
    new_money_bps: null,
    reinvested_vnd: null,
    reinvested_bps: null,
    idempotency_key: `earn:${id}`,
    created_at: "2026-12-03T03:00:00Z",
    statement_id: "stmt-a",
    held,
  };
}

function adminStatements(ctx: ReferralStubContext) {
  const decided = statementState.get(ctx.scope("statements")) ?? new Map();
  const base = [
    {
      id: "stmt-a",
      referrer: {
        user_id: REFERRER_A,
        full_name: "Nguyễn Văn An",
        is_staff: false,
        kind: null,
        left_at: null,
      },
      opening_balance_vnd: 0,
      earned_vnd: 1_400_000,
      deducted_vnd: -150_000,
      held_vnd: 200_000,
      closing_balance_vnd: 1_250_000,
      channel: "BANK",
      payment_account_id: "pa-1",
      payable: true,
      blocker: null,
      lines: [
        entry("e1", "EARN", 1_400_000),
        entry("e2", "REVERSAL", -150_000),
        entry("e3", "EARN", 200_000, true),
      ],
    },
    {
      id: "stmt-b",
      referrer: {
        user_id: REFERRER_B,
        full_name: "Trần Thị Bình",
        is_staff: true,
        kind: "BD",
        left_at: null,
      },
      opening_balance_vnd: 0,
      earned_vnd: 900_000,
      deducted_vnd: 0,
      held_vnd: 0,
      closing_balance_vnd: 900_000,
      channel: "PAYROLL",
      payment_account_id: null,
      payable: false,
      blocker: "NO_ACCOUNT",
      lines: [],
    },
  ];
  return base.map((row) => {
    const status = decided.get(row.id) ?? "DRAFT";
    const carried = status.startsWith("CARRIED:");
    return {
      ...row,
      period_month: lastMonth(),
      status: carried ? "CARRIED" : status,
      carry_reason: carried ? status.slice("CARRIED:".length) : null,
      approved_by: status === "DRAFT" || carried ? null : "stub-admin",
      approved_at:
        status === "DRAFT" || carried ? null : "2027-01-02T03:00:00Z",
      created_at: "2027-01-01T18:00:00Z",
      updated_at: "2027-01-01T18:00:00Z",
      payable:
        status === "DRAFT" || status === "APPROVED" ? row.payable : false,
      blocker: status === "DRAFT" || status === "APPROVED" ? row.blocker : null,
    };
  });
}

function decide(ctx: ReferralStubContext, id: string, status: string) {
  const key = ctx.scope("statements");
  if (!statementState.has(key)) statementState.set(key, new Map());
  statementState.get(key)!.set(id, status);
}

function staffFor(ctx: ReferralStubContext) {
  const key = ctx.scope("staff");
  if (!staffState.has(key)) {
    staffState.set(key, [
      {
        id: "staff-1",
        user_id: REFERRER_B,
        full_name: "Trần Thị Bình",
        kind: "BD",
        admin_user_id: null,
        payroll_ref: "NV-014",
        left_at: null,
        created_by: "stub-admin",
        created_at: "2026-12-01T03:00:00Z",
      },
    ]);
  }
  return staffState.get(key)!;
}

function settingsFor(ctx: ReferralStubContext) {
  const key = ctx.scope("settings");
  if (!settingsState.has(key)) {
    settingsState.set(key, {
      customer_codes_enabled: false,
      paused_from: null,
      pause_reason: null,
      min_notice_days: 14,
      updated_by: null,
      updated_at: "2026-12-18T03:00:00Z",
    });
  }
  return settingsState.get(key)!;
}

function ratesFor(ctx: ReferralStubContext) {
  const key = ctx.scope("rates");
  if (!rateState.has(key)) {
    rateState.set(key, [
      {
        id: "rate-1",
        effective_from: "2026-12-01",
        sme_first_bps: 50,
        sme_repeat_bps: 25,
        inv_new_bps: 25,
        inv_reinvest_bps: 10,
        inv_reinvest_months: 12,
        created_by: null,
        created_at: "2026-12-01T03:00:00Z",
        in_force: true,
      },
    ]);
  }
  return rateState.get(key)!;
}

/** Answers a referral request; false when the path is not a referral one. */
export async function handleReferrals(
  ctx: ReferralStubContext,
): Promise<boolean> {
  const { path, method, json, res, user } = ctx;

  // --- Customer -------------------------------------------------------------
  if (path === "/referrals/me" && method === "GET") {
    json(res, 200, meFor(ctx));
    return true;
  }
  if (path === "/referrals/me/statements" && method === "GET") {
    json(res, 200, myStatements(ctx));
    return true;
  }
  if (path === "/referrals/agreement" && method === "GET") {
    const language =
      ctx.url.searchParams.get("language") === "vi" ? "vi" : "en";
    const version =
      referralMode(ctx) === "placeholder" ? PLACEHOLDER_VERSION : FINAL_VERSION;
    json(res, 200, {
      agreement_version: version,
      language,
      text: AGREEMENT_TEXT[language],
      text_sha256: `stub-sha-${version}-${language}`,
    });
    return true;
  }
  if (path === "/referrals/me/agreement" && method === "POST") {
    const body = await ctx.readBody(ctx.req);
    const version =
      referralMode(ctx) === "placeholder" ? PLACEHOLDER_VERSION : FINAL_VERSION;
    if (body.agreement_version !== version) {
      return errorCode(
        ctx,
        409,
        "AGREEMENT_VERSION_NOT_CURRENT",
        "Not current",
      );
    }
    if (body.text_sha256 !== `stub-sha-${version}-${body.language}`) {
      return errorCode(ctx, 409, "AGREEMENT_TEXT_MISMATCH", "Text changed");
    }
    accepted.add(ctx.scope(user.id));
    json(res, 201, {
      agreement_version: version,
      accepted_at: new Date().toISOString(),
    });
    return true;
  }
  if (path === "/referrals/me/referrer") {
    const key = ctx.scope(user.id);
    const locked = ctx.readCookie(ctx.req, "stub_referrer") === "locked";
    if (method === "GET") {
      const current = referrers.get(key);
      json(res, 200, {
        status: locked ? "LOCKED" : current ? "OPEN" : "NONE",
        referrer_masked_name: locked ? "Lê *** C" : (current?.masked ?? null),
        source: locked ? "LINK" : (current?.source ?? null),
        locked_at: locked ? "2026-12-10T03:00:00Z" : null,
      });
      return true;
    }
    if (method === "PUT") {
      const body = await ctx.readBody(ctx.req);
      const code = String(body.code ?? "")
        .trim()
        .toUpperCase();
      if (locked) {
        return errorCode(ctx, 409, "ATTRIBUTION_LOCKED", "Locked");
      }
      if (code === OWN_CODE && meFor(ctx).code) {
        return errorCode(ctx, 422, "SELF_REFERRAL", "Own code");
      }
      if (!/^[A-Z0-9]{6,12}$/.test(code) || code.startsWith("BAD")) {
        return errorCode(ctx, 422, "CODE_INVALID", "No such code");
      }
      const current = referrers.get(key);
      if (current && current.code !== code && body.confirm_switch !== true) {
        return errorCode(ctx, 409, "CODE_ALREADY_SET", "Confirm the switch");
      }
      const masked = code.startsWith("N") ? "Nguyễn *** A" : "Phạm *** D";
      referrers.set(key, { masked, code, source: String(body.source) });
      json(res, 200, {
        status: "OPEN",
        referrer_masked_name: masked,
        source: body.source,
        locked_at: null,
      });
      return true;
    }
  }

  // --- Admin ----------------------------------------------------------------
  if (!path.startsWith("/admin/referrals/")) return false;
  const isAdmin = user.role === "ADMIN" || user.role === "SYSTEM_ADMIN";
  const isSystem = user.role === "SYSTEM_ADMIN";
  if (!isAdmin) {
    json(res, 403, { detail: "Not enough permissions" });
    return true;
  }
  const writeGuard = () => {
    if (isSystem) return false;
    json(res, 403, { detail: "Not enough permissions" });
    return true;
  };

  if (path === "/admin/referrals/statements" && method === "GET") {
    const status = ctx.url.searchParams.get("status");
    const period = ctx.url.searchParams.get("period");
    const rows = adminStatements(ctx).filter(
      (row) =>
        (!status || row.status === status) &&
        (!period || row.period_month.startsWith(period)),
    );
    json(res, 200, rows);
    return true;
  }
  const approve = path.match(
    /^\/admin\/referrals\/statements\/([^/]+)\/approve$/,
  );
  if (approve && method === "POST") {
    if (writeGuard()) return true;
    const row = adminStatements(ctx).find((s) => s.id === approve[1]);
    if (!row) return errorCode(ctx, 404, "NOT_FOUND", "No statement");
    if (row.status !== "DRAFT") {
      return errorCode(ctx, 409, "INVALID_STATE", "Not a draft");
    }
    if (!row.payable) return errorCode(ctx, 409, "NOT_PAYABLE", "Blocked");
    decide(ctx, row.id, "APPROVED");
    json(
      res,
      200,
      adminStatements(ctx).find((s) => s.id === row.id),
    );
    return true;
  }
  const carry = path.match(/^\/admin\/referrals\/statements\/([^/]+)\/carry$/);
  if (carry && method === "POST") {
    if (writeGuard()) return true;
    const body = await ctx.readBody(ctx.req);
    decide(ctx, carry[1], `CARRIED:${String(body.reason)}`);
    json(
      res,
      200,
      adminStatements(ctx).find((s) => s.id === carry[1]),
    );
    return true;
  }
  if (path === "/admin/referrals/evidence" && method === "POST") {
    if (writeGuard()) return true;
    // Multipart: drain it; the stub keeps no file.
    for await (const chunk of ctx.req) void chunk;
    json(res, 201, {
      id: "evidence-1",
      purpose: "REFERRAL_PAYOUT",
      content_type: "image/png",
      size_bytes: 1024,
      original_filename: "transfer.png",
      created_at: new Date().toISOString(),
    });
    return true;
  }
  const payout = path.match(
    /^\/admin\/referrals\/statements\/([^/]+)\/payout$/,
  );
  if (payout && method === "POST") {
    if (writeGuard()) return true;
    const body = await ctx.readBody(ctx.req);
    const row = adminStatements(ctx).find((s) => s.id === payout[1]);
    if (!row || row.status !== "APPROVED") {
      return errorCode(ctx, 409, "INVALID_STATE", "Not approved");
    }
    if (!ctx.req.headers["idempotency-key"]) {
      json(res, 422, { detail: "Idempotency-Key required" });
      return true;
    }
    decide(ctx, row.id, "PAID");
    const pit =
      row.channel === "PAYROLL" ? 0 : Math.floor(row.closing_balance_vnd / 10);
    json(res, 201, {
      id: "payout-1",
      statement_id: row.id,
      channel: row.channel,
      payment_account_id: "pa-1",
      gross_vnd: row.closing_balance_vnd,
      pit_withheld_vnd: pit,
      net_vnd: row.closing_balance_vnd - pit,
      evidence_file_id: body.evidence_file_id,
      paid_at: body.paid_at,
      paid_by: user.id,
      idempotency_key: String(ctx.req.headers["idempotency-key"]),
      created_at: new Date().toISOString(),
    });
    return true;
  }

  const attribution = path.match(/^\/admin\/referrals\/attributions\/([^/]+)$/);
  if (attribution && method === "GET") {
    if (attribution[1] !== CUSTOMER) {
      return errorCode(ctx, 404, "NOT_FOUND", "No customer");
    }
    json(res, 200, {
      customer_user_id: CUSTOMER,
      status: "LOCKED",
      side: "SME",
      version: 2,
      source: "ACCOUNT",
      locked_at: "2026-12-03T03:00:00Z",
      locked_by_tranche_id: "00000000-0000-0000-0000-0000000000d1",
      referrer: {
        user_id: REFERRER_A,
        full_name: "Nguyễn Văn An",
        is_staff: false,
      },
      changes: [
        {
          id: "ch-2",
          from_referrer: REFERRER_B,
          to_referrer: REFERRER_A,
          source: "ACCOUNT",
          attribution_version: 2,
          actor_id: null,
          reason: null,
          customer_requested: true,
          evidence_file_id: null,
          idempotency_key: null,
          created_at: "2026-11-20T03:00:00Z",
        },
        {
          id: "ch-1",
          from_referrer: null,
          to_referrer: REFERRER_B,
          source: "LINK",
          attribution_version: 1,
          actor_id: null,
          reason: null,
          customer_requested: false,
          evidence_file_id: null,
          idempotency_key: null,
          created_at: "2026-11-02T03:00:00Z",
        },
      ],
      entries: [
        entry("e1", "EARN", 1_400_000),
        entry("e2", "REVERSAL", -150_000),
      ],
    });
    return true;
  }

  if (path === "/admin/referrals/staff") {
    if (!isSystem) {
      json(res, 403, { detail: "Not enough permissions" });
      return true;
    }
    if (method === "GET") {
      json(res, 200, staffFor(ctx));
      return true;
    }
    if (method === "POST") {
      const body = await ctx.readBody(ctx.req);
      const list = staffFor(ctx);
      if (list.some((s) => s.user_id === body.user_id)) {
        return errorCode(ctx, 409, "ALREADY_STAFF", "Already staff");
      }
      const row = {
        id: `staff-${list.length + 1}`,
        user_id: body.user_id,
        full_name: null,
        kind: body.kind,
        admin_user_id: body.admin_user_id ?? null,
        payroll_ref: body.payroll_ref ?? null,
        left_at: null,
        created_by: user.id,
        created_at: new Date().toISOString(),
      };
      list.push(row);
      json(res, 201, row);
      return true;
    }
  }
  const staffEntry = path.match(/^\/admin\/referrals\/staff\/([^/]+)$/);
  if (staffEntry && method === "PATCH") {
    if (writeGuard()) return true;
    const body = await ctx.readBody(ctx.req);
    const row = staffFor(ctx).find((s) => s.id === staffEntry[1]);
    if (!row) return errorCode(ctx, 404, "NOT_FOUND", "No staff entry");
    Object.assign(row, body);
    json(res, 200, row);
    return true;
  }

  if (path === "/admin/referrals/settings") {
    if (method === "GET") {
      json(res, 200, settingsFor(ctx));
      return true;
    }
    if (method === "PUT") {
      if (writeGuard()) return true;
      const body = await ctx.readBody(ctx.req);
      const current = settingsFor(ctx);
      if (body.customer_codes_enabled && !current.customer_codes_enabled) {
        return errorCode(ctx, 409, "AGREEMENT_NOT_FINAL", "Placeholder text");
      }
      if (body.paused_from && !String(body.pause_reason ?? "").trim()) {
        return errorCode(ctx, 422, "PAUSE_REASON_REQUIRED", "Reason");
      }
      Object.assign(current, {
        customer_codes_enabled: body.customer_codes_enabled,
        paused_from: body.paused_from ?? null,
        pause_reason: body.paused_from ? body.pause_reason : null,
        updated_by: user.id,
        updated_at: new Date().toISOString(),
      });
      json(res, 200, current);
      return true;
    }
  }

  if (path === "/admin/referrals/rate-versions") {
    if (method === "GET") {
      json(res, 200, ratesFor(ctx));
      return true;
    }
    if (method === "POST") {
      if (writeGuard()) return true;
      const body = await ctx.readBody(ctx.req);
      const list = ratesFor(ctx);
      if (
        String(body.effective_from) <= new Date().toISOString().slice(0, 10)
      ) {
        return errorCode(ctx, 422, "EFFECTIVE_FROM_NOT_FUTURE", "Past");
      }
      const row = {
        id: `rate-${list.length + 1}`,
        ...body,
        created_by: user.id,
        created_at: new Date().toISOString(),
        in_force: false,
      };
      list.unshift(row);
      json(res, 201, row);
      return true;
    }
  }

  if (path === "/admin/referrals/report" && method === "GET") {
    json(res, 200, {
      period: ctx.url.searchParams.get("period"),
      disbursed_vnd: 2_400_000_000,
      commission_earned_vnd: 9_600_000,
      commission_bps: 40,
      loans_formed: 10,
      loans_with_entry: 9,
      share_with_entry_bps: 9000,
      guardrail_bps: 8100,
      above_guardrail: true,
    });
    return true;
  }
  if (path === "/admin/referrals/payroll-export" && method === "GET") {
    if (!isSystem) {
      json(res, 403, { detail: "Not enough permissions" });
      return true;
    }
    json(res, 200, {
      period: ctx.url.searchParams.get("period"),
      lines: [
        {
          statement_id: "stmt-a",
          user_id: REFERRER_A,
          full_name: "Nguyễn Văn An",
          payroll_ref: null,
          kind: null,
          gross_vnd: 1_250_000,
          pit_withheld_vnd: 125_000,
          net_vnd: 1_125_000,
          bank_name: "Vietcombank",
          bank_bin: "970436",
          account_number: "0011001234567",
          account_name: "NGUYEN VAN AN",
          id_number: "079200001234",
          id_card_url: null,
          id_card_url_expires_at: null,
        },
      ],
    });
    return true;
  }

  return false;
}
