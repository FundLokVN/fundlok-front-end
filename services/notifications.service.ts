import { apiClient } from "@/lib/api-client";
import { NOTIFICATION_ENDPOINTS } from "@/lib/endpoints";

/**
 * The events the backend can send (app/notifications/models.py).
 *
 * A union rather than `string` so a new backend event cannot silently render
 * as a blank row: adding one here is what forces the copy and the icon to be
 * added with it. Unknown values are still handled at the render site, because
 * a deployed backend can be ahead of a cached client.
 */
export type NotificationEvent =
  | "APPLICATION_APPROVED"
  | "APPLICATION_REJECTED"
  /** `data.check` is "KYC" (investor) or "KYB" (SME). */
  | "VERIFICATION_REQUIRED"
  /**
   * To the business: an investor uploaded their transfer receipt for an
   * investment in its round. `data` has `amount_vnd`, `memo`, `project` and
   * the masked `investor`.
   */
  | "INVESTMENT_RECEIPT_SUBMITTED"
  /**
   * To the business: staff approved an investor's transfer to its account.
   * `data.status` is ACTIVE (received, repaying from the next working day),
   * CONFIRMED (received) or ATTESTED (older: two working days to dispute);
   * `data` also has `amount_vnd`, `memo`, `project` and the masked `investor`.
   */
  | "INVESTMENT_TRANSFER_APPROVED"
  /**
   * To the business: staff denied the receipt it uploaded for a repayment, so
   * those days are due again. `data` has `tranche_id` (the investment, whose
   * page it pays from), `memo`, the masked `investor`, `amount_vnd` and the
   * note staff gave (`reason`).
   */
  | "REPAYMENT_RECEIPT_REJECTED"
  /**
   * To the investor: the business uploaded the receipt for a repayment to them,
   * so they check their bank account and confirm it arrived. `data` has
   * `tranche_id`, `receipt_id`, `memo`, `project` and `amount_vnd`.
   */
  | "REPAYMENT_RECEIPT_SUBMITTED"
  /**
   * To the business: the investor confirmed a repayment reached them. `data`
   * has `tranche_id`, `memo`, the masked `investor` and `amount_vnd`.
   */
  | "REPAYMENT_RECEIPT_CONFIRMED"
  /**
   * To the investor, on disbursement day (Day-14 transfer rule): sign and pay
   * by 14:45. `data` has `tranche_id`, `listing_title`, `amount_vnd` and
   * `pay_deadline_at` (and `project_id`, for the link).
   */
  | "TRANSFER_DUE_TODAY"
  /**
   * To the investor at 15:00 on disbursement day: they did not pay on time and
   * are locked. `data` has `window_id`, `listing_title` and `reason`
   * (NO_SHOW or LATE_MONEY).
   */
  | "LENDER_LOCKED"
  /**
   * To the investor: their late money was kept as their top-up. `data` has
   * `pledge_id`, `window_id`, `listing_title` and `amount_vnd`.
   */
  | "TOP_UP_PLEDGE_RECORDED"
  /**
   * To the investor: a repayment day had no payment proof by 18:00 on its due
   * date, so it is overdue. `data` has `tranche_id`, `repayment_day_id`,
   * `due_date`, `net_vnd` and `memo`.
   */
  | "REPAYMENT_DAY_LATE"
  /**
   * To the business, once per run: repayment days now overdue. `data` has
   * `days`, `net_vnd` and `oldest_due_date`.
   */
  | "REPAYMENT_DAY_OVERDUE_SME"
  | "ACCEPTANCE_DUE_1D"
  | "ACCEPTANCE_DUE_3D"
  | "ACCEPTANCE_DUE_TODAY"
  | "COMMITMENT_RECEIVED"
  | "CONTRACT_SIGNING_OPEN"
  | "EXTENSION_APPLIED"
  | "LATE_MONEY_APPROVED"
  | "LOAN_FORMED"
  | "TRANCHE_CONFIRMED"
  | "WINDOW_ACCEPTED"
  | "WINDOW_DECLINED"
  // Referral programme (docs/specs/referrals/). None carries a per-customer
  // amount or a customer's name (commission.md rule 15).
  /** To the referrer: a customer they referred had a first disbursement. */
  | "REFERRAL_REFERRER_LOCKED"
  /** To the referrer: commission was earned. No amount (rule 15). */
  | "REFERRAL_COMMISSION_EARNED"
  /** To every SYSTEM_ADMIN: a self-referral was found at the lock. `data` has `customer_user_id`. */
  | "REFERRAL_SELF_REFERRAL_AT_LOCK"
  /** To the referrer: a deduction. `data.reason` is NOT_RECEIVED, CORRECTION or CLAWBACK; no amount. */
  | "REFERRAL_DEDUCTION"
  /** To the referrer who lost a customer to another code, never naming the new one. */
  | "REFERRAL_CUSTOMER_SWITCHED_AWAY"
  /** To the customer and both referrers. `data.role` is CUSTOMER, OLD_REFERRER or NEW_REFERRER. */
  | "REFERRAL_CORRECTED"
  /** To every user with a code. `data.paused_from` is a date, or null when a pause was lifted. */
  | "REFERRAL_PAUSE_SCHEDULED"
  /** To the referrer: their statement was paid. `data` has `period_month` and `net_vnd` (their own total). */
  | "REFERRAL_STATEMENT_PAID";

export interface AppNotification {
  id: string;
  event: NotificationEvent;
  entity_type: string | null;
  entity_id: string | null;
  /** Placeholders for the copy — the backend stores no rendered text. */
  data: Record<string, unknown>;
  /** Null = unread. */
  read_at: string | null;
  created_at: string | null;
}

export interface NotificationList {
  items: AppNotification[];
  /** Counted over every notification, not just the page returned. */
  unread: number;
}

export interface RealtimeToken {
  token: string;
  /** Seconds. Short on purpose: it only has to survive the handshake. */
  expires_in: number;
}

export const notificationsService = {
  list(limit?: number) {
    return apiClient.get<NotificationList>(NOTIFICATION_ENDPOINTS.list, {
      params: limit ? { limit } : undefined,
    });
  },

  markRead(id: string) {
    return apiClient.patch<AppNotification>(
      NOTIFICATION_ENDPOINTS.markRead(id),
    );
  },

  markAllRead() {
    return apiClient.post<{ updated: number }>(
      NOTIFICATION_ENDPOINTS.markAllRead,
    );
  },

  /** 404 when the backend has realtime switched off — callers stay on polling. */
  realtimeToken() {
    return apiClient.post<RealtimeToken>(NOTIFICATION_ENDPOINTS.realtimeToken);
  },
};
