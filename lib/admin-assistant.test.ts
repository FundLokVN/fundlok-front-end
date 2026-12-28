import { afterEach, describe, expect, it } from "vitest";
import {
  accountReference,
  assistantPageFor,
  audienceIsFiltered,
  cardsToOffer,
  createSseParser,
  EMAIL_HANDOFF_KEY,
  historyFor,
  isAdminHref,
  openPostId,
  parseInline,
  parseMarkdown,
  pickModel,
  storeEmailHandoff,
  takeEmailHandoff,
} from "./admin-assistant";
import type {
  AssistantEvent,
  EmailProposalBody,
} from "@/services/admin-assistant.service";

describe("createSseParser", () => {
  it("parses events split across chunks and skips keep-alives", () => {
    const events: AssistantEvent[] = [];
    const parser = createSseParser((e) => events.push(e));
    parser.push(
      'event: status\ndata: {"phase":"thinking","tool":null,"text":"T"}\n\n: keep-alive\n\nevent: te',
    );
    parser.push('xt\ndata: {"delta":"Xin chào"}\n');
    parser.push("\n");
    parser.flush();
    expect(events).toEqual([
      { event: "status", data: { phase: "thinking", tool: null, text: "T" } },
      { event: "text", data: { delta: "Xin chào" } },
    ]);
  });

  it("drops unknown events and malformed data", () => {
    const events: AssistantEvent[] = [];
    const parser = createSseParser((e) => events.push(e));
    parser.push("event: other\ndata: {}\n\nevent: final\ndata: {not json\n\n");
    parser.push(
      'event: error\r\ndata: {"code":"ADMIN_ASSIST_BUSY","detail":"x"}',
    );
    parser.flush();
    expect(events).toEqual([
      { event: "error", data: { code: "ADMIN_ASSIST_BUSY", detail: "x" } },
    ]);
  });

  it("keeps an event whole when a CRLF is split across two chunks", () => {
    const events: AssistantEvent[] = [];
    const parser = createSseParser((e) => events.push(e));
    parser.push('event: text\r\ndata: {"delta":"Một"}\r');
    parser.push("\n\r");
    parser.push('\nevent: text\r\ndata: {"delta":"Hai"}\r');
    parser.flush();
    expect(events).toEqual([
      { event: "text", data: { delta: "Một" } },
      { event: "text", data: { delta: "Hai" } },
    ]);
  });
});

describe("assistantPageFor", () => {
  it.each([
    ["/admin", "overview"],
    ["/admin/", "overview"],
    ["/admin/bd?tab=outreach", "bd"],
    ["/admin/bd?tab=calls", "bd"],
    ["/admin/blog/3f2a", "blog"],
    ["/admin/kyc-reviews", "kyc"],
    ["/admin/rate-inquiries", "rates"],
    ["/admin/transactions?tab=fees", "transactions"],
    ["/admin/users?name_check=ANY", "users"],
    ["/admin/referrals", "referrals"],
    ["/admin/security", "security"],
    ["/admin/lok-bot-chats", "lok-bot-chats"],
    ["/admin/unknown", "overview"],
    [null, "overview"],
  ])("%s → %s", (path, page) => {
    expect(assistantPageFor(path)).toBe(page);
  });
});

describe("openPostId", () => {
  const id = "0b0f6f3e-6c1c-4c55-8d3f-6c0f1a2b3c4d";
  it.each([
    [`/admin/blog/${id}`, id],
    [`/admin/blog/${id}/`, id],
    ["/admin/blog", null],
    ["/admin/blog/new", null],
    [`/admin/users/${id}`, null],
    [`/admin/blog/${id}0`, null],
    [null, null],
  ])("%s → %s", (path, post) => {
    expect(openPostId(path)).toBe(post);
  });
});

describe("cardsToOffer", () => {
  it("keeps what this build can show, and asks an older backend for nothing", () => {
    expect(cardsToOffer(["blog_publish", "newer"])).toEqual(["blog_publish"]);
    expect(cardsToOffer([])).toEqual([]);
    expect(cardsToOffer(undefined)).toBeUndefined();
  });
});

describe("isAdminHref", () => {
  it("follows only this app's admin screens", () => {
    expect(isAdminHref("/admin")).toBe(true);
    expect(isAdminHref("/admin/transactions?tab=repayments")).toBe(true);
    expect(isAdminHref("/admin/users?role=INVESTOR&name_check=ANY")).toBe(true);
    expect(isAdminHref("/administrator")).toBe(false);
    expect(isAdminHref("https://evil.example/admin")).toBe(false);
    expect(isAdminHref("//evil.example/admin")).toBe(false);
    expect(isAdminHref("/admin//evil.example")).toBe(false);
    expect(isAdminHref("javascript:alert(1)")).toBe(false);
  });
});

describe("the attached account", () => {
  it("is named as the backend names it to Claude", () => {
    expect(accountReference("6D348015-7d50-419b-9fd3-1dea72b65f37")).toBe(
      "#6d3480",
    );
  });
});

describe("historyFor", () => {
  it("keeps the last eight non-empty turns, each cut to 4000 characters", () => {
    const turns = Array.from({ length: 10 }, (_, i) => ({
      role: (i % 2 ? "assistant" : "user") as "user" | "assistant",
      text: i === 9 ? "x".repeat(5000) : `turn ${i}`,
    }));
    const history = historyFor([...turns, { role: "user", text: "  " }]);
    expect(history).toHaveLength(8);
    expect(history[0].text).toBe("turn 2");
    expect(history[7].text).toHaveLength(4000);
  });
});

describe("pickModel", () => {
  const models = [
    { id: "claude-opus-5-5", default: true },
    { id: "claude-haiku-5-5", default: false },
  ];
  it("keeps a remembered model still on offer, else the default", () => {
    expect(pickModel(models, "claude-haiku-5-5")).toBe("claude-haiku-5-5");
    expect(pickModel(models, "claude-retired")).toBe("claude-opus-5-5");
    expect(pickModel(models, null)).toBe("claude-opus-5-5");
    expect(pickModel([], null)).toBeNull();
  });
});

describe("email hand-off", () => {
  const body: EmailProposalBody = {
    template: "general",
    button_label: null,
    draft: {
      subject: "Chào mừng",
      heading: "",
      body_html: "<div>Xin chào</div>",
      body_text: "Xin chào",
      placeholders: [],
      unverified_numbers: [],
    },
    audience: {
      role: "INVESTOR",
      fundlok_only: false,
      created_from: null,
      created_to: null,
    },
  };

  afterEach(() => window.sessionStorage.clear());

  it("is read once", () => {
    storeEmailHandoff(body, 1_000);
    expect(takeEmailHandoff(2_000)).toEqual(body);
    expect(takeEmailHandoff(2_000)).toBeNull();
    expect(window.sessionStorage.getItem(EMAIL_HANDOFF_KEY)).toBeNull();
  });

  it("expires after ten minutes and ignores junk", () => {
    storeEmailHandoff(body, 0);
    expect(takeEmailHandoff(10 * 60 * 1000 + 1)).toBeNull();
    window.sessionStorage.setItem(EMAIL_HANDOFF_KEY, "{");
    expect(takeEmailHandoff()).toBeNull();
    window.sessionStorage.setItem(
      EMAIL_HANDOFF_KEY,
      JSON.stringify({ stored_at: Date.now(), body: {} }),
    );
    expect(takeEmailHandoff()).toBeNull();
  });

  it("knows an audience of everyone from a filtered one", () => {
    expect(audienceIsFiltered(body.audience)).toBe(true);
    expect(
      audienceIsFiltered({
        role: null,
        fundlok_only: false,
        created_from: null,
        created_to: null,
      }),
    ).toBe(false);
    expect(
      audienceIsFiltered({
        role: null,
        fundlok_only: false,
        created_from: null,
        created_to: null,
        name_check: "ANY",
      }),
    ).toBe(true);
  });
});

describe("parseMarkdown", () => {
  it("reads headings, paragraphs, lists and tables", () => {
    const blocks = parseMarkdown(
      [
        "### Tóm tắt",
        "Có **3** khoản trả chậm,",
        "tổng `1.250.000 ₫`.",
        "",
        "- Một",
        "- Hai",
        "1. Đầu",
        "2. Sau",
        "",
        "| Tháng | Số tiền |",
        "|---|---:|",
        "| 11 | 10 |",
        "| 12 | 20 |",
      ].join("\n"),
    );
    expect(blocks.map((b) => b.type)).toEqual([
      "heading",
      "paragraph",
      "list",
      "list",
      "table",
    ]);
    expect(blocks[1]).toEqual({
      type: "paragraph",
      inline: [
        { type: "text", text: "Có " },
        { type: "strong", text: "3" },
        { type: "text", text: " khoản trả chậm, tổng " },
        { type: "code", text: "1.250.000 ₫" },
        { type: "text", text: "." },
      ],
    });
    const table = blocks[4];
    expect(table.type === "table" && table.rows.length).toBe(2);
  });

  it("keeps HTML as text and reads links for the renderer to vet", () => {
    expect(parseInline("<img src=x onerror=alert(1)>")).toEqual([
      { type: "text", text: "<img src=x onerror=alert(1)>" },
    ]);
    expect(parseInline("[Mở](/admin/transactions)")).toEqual([
      { type: "link", text: "Mở", href: "/admin/transactions" },
    ]);
  });
});
