export interface ApiResponse<T = unknown> {
  data: T;
  message?: string;
  status: number;
}

export interface PageResponse<T> {
  content: T[];
  currentPage: number;
  pageSize: number;
  totalElements: number;
  totalPages: number;
}

export interface ApiError {
  message: string;
  details?: Record<string, unknown>;
  status?: number;
  timedOut?: boolean;
  /**
   * A stable, translatable identifier for the failure, from the response's
   * `X-Error-Code` header. `message` is the server's English prose: fine in a
   * log, useless to a visitor on a page that defaults to Vietnamese. Endpoints
   * that can fail in ways a visitor is expected to act on send this so the UI
   * can show its own copy; everything else leaves it undefined and the UI falls
   * back to `message`.
   */
  code?: string;
  /**
   * Seconds to wait before trying again, from the response's `Retry-After`
   * header (a 429, e.g. QR_TOO_SOON). Absent when the response has none.
   */
  retryAfterSeconds?: number;
  /**
   * Lok Bot only: the chat a failed message was still kept in, from the
   * response's `X-Conversation-Id` header, so a retry joins the same chat.
   */
  conversationId?: string;
}
