import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { testTranslator } from "@/lib/i18n/test-translator";
import type {
  AssistantEvent,
  AssistantMessageRequest,
  AssistantProposal,
  AssistantStatus,
} from "@/services/admin-assistant.service";
import { AdminAssistant } from "./AdminAssistant";
import { AskAboutAccountButton } from "./AskAboutAccountButton";
import { AssistantProvider } from "./AssistantContext";

// Ask FundLok's cards that act on something, through the real panel: only the
// services and the public blog's cache are stand-ins.
const mocks = vi.hoisted(() => ({
  confirmBd: vi.fn(),
  leads: vi.fn(),
  detail: vi.fn(),
  status: vi.fn(),
  sendMessage: vi.fn(),
  logUserCall: vi.fn(),
  setUserStatus: vi.fn(),
  getPost: vi.fn(),
  publish: vi.fn(),
  unpublish: vi.fn(),
  submitSitemap: vi.fn(),
  refreshPublicBlog: vi.fn(),
  toast: vi.fn(),
  pathname: "/admin/users",
}));

vi.mock("@/services/bd.service", () => ({
  bdService: {
    staff: async () => [
      { id: "a", full_name: "Team A", email: "a@example.invalid" },
      { id: "b", full_name: "Team B", email: "b@example.invalid" },
      { id: "c", full_name: "Team C", email: "c@example.invalid" },
    ],
    leads: mocks.leads,
    detail: mocks.detail,
  },
}));
vi.mock("@/lib/i18n", async () => {
  const { testTranslator: translator } =
    await import("@/lib/i18n/test-translator");
  return {
    useTranslations: () => ({
      locale: "en",
      setLocale: vi.fn(),
      t: translator("en"),
    }),
  };
});
vi.mock("next/navigation", () => ({
  usePathname: () => mocks.pathname,
  useRouter: () => ({ push: vi.fn() }),
}));
vi.mock("@/hooks/use-authentication", () => ({
  useCurrentUser: () => ({ data: { id: "admin-1" } }),
}));
vi.mock("@/hooks/use-toast", () => ({
  useToast: () => ({ toast: mocks.toast }),
}));
vi.mock("../../blog/actions", () => ({
  refreshPublicBlog: mocks.refreshPublicBlog,
}));
vi.mock("@/services/admin-assistant.service", () => ({
  ASSISTANT_MESSAGE_MAX: 2000,
  adminAssistantService: {
    confirmBd: mocks.confirmBd,
    status: mocks.status,
    sendMessage: mocks.sendMessage,
  },
}));
vi.mock("@/services/admin.service", async (original) => {
  const actual = await original<typeof import("@/services/admin.service")>();
  return {
    ...actual,
    adminService: {
      ...actual.adminService,
      logUserCall: mocks.logUserCall,
      setUserStatus: mocks.setUserStatus,
    },
  };
});
vi.mock("@/services/admin-blog.service", async (original) => {
  const actual =
    await original<typeof import("@/services/admin-blog.service")>();
  return {
    ...actual,
    adminBlogService: {
      ...actual.adminBlogService,
      get: mocks.getPost,
      publish: mocks.publish,
      unpublish: mocks.unpublish,
      submitSitemap: mocks.submitSitemap,
    },
  };
});

const t = testTranslator("en");
const p = (key: string, values?: Record<string, string | number>) =>
  t(`admin.assistant.proposal.${key}`, values);

const account = {
  id: "6d348015-7d50-419b-9fd3-1dea72b65f37",
  name: "Trần Thị Bưởi",
  email: "buoi.tran@example.com",
  role: "INVESTOR",
};
const REFERENCE = "#6d3480";
const POST_ID = "0b0f6f3e-6c1c-4c55-8d3f-6c0f1a2b3c4d";
const inHalfAnHour = () => new Date(Date.now() + 30 * 60_000).toISOString();

const status: AssistantStatus = {
  enabled: true,
  suggestions: ["Ask about this page"],
  models: [],
  budget: null,
  account_questions: true,
  action_cards: [
    "call_log",
    "email_name_check",
    "blog_publish",
    "blog_unpublish",
  ],
};

const callCard = (change: object = {}): AssistantProposal => ({
  id: "0c5e0b52-8b0e-4e55-9c3e-0d9a2f1c7b11",
  kind: "call_log",
  title: `Log a call with ${REFERENCE}: CALL_BACK`,
  summary: "",
  expires_at: inHalfAnHour(),
  target: { type: "USER", id: account.id, ref: REFERENCE },
  preview: {
    last_call: { outcome: "NO_ANSWER", called_at: "2026-12-20T03:00:00Z" },
    calls: 3,
    outcome: "CALL_BACK",
    reversible: false,
  },
  confirm: {
    method: "POST",
    path: `/admin/users/${account.id}/calls`,
    body: { outcome: "CALL_BACK" },
  },
  ...change,
});

const postPreview = {
  title: "Working capital for small businesses",
  slug: "working-capital",
  locale: "en" as const,
  url: "https://www.example.com/blog/working-capital",
  reversible: true,
};
const publishCard = (): AssistantProposal => ({
  id: "3d1f1a52-4f0e-4b55-8c3e-1d9a2f1c7b22",
  kind: "blog_publish",
  title: "Publish",
  summary: "",
  expires_at: inHalfAnHour(),
  target: { type: "BLOG_POST", id: POST_ID, ref: null },
  preview: { ...postPreview, published_before: false },
  confirm: {
    method: "POST",
    path: `/admin/blog/posts/${POST_ID}/publish`,
    body: { version: 4 },
  },
});
const unpublishCard = (searched: string | null): AssistantProposal => ({
  id: "4e1f1a52-4f0e-4b55-8c3e-1d9a2f1c7b33",
  kind: "blog_unpublish",
  title: "Unpublish",
  summary: "",
  expires_at: inHalfAnHour(),
  target: { type: "BLOG_POST", id: POST_ID, ref: null },
  preview: {
    ...postPreview,
    views: 1234,
    clicks: 56,
    impressions: 7890,
    window_days: 28,
    search_data_through: searched,
  },
  confirm: {
    method: "POST",
    path: `/admin/blog/posts/${POST_ID}/unpublish`,
    body: { version: 5 },
  },
});

const savedPost = {
  id: POST_ID,
  slug: "working-capital",
  title: postPreview.title,
  status: "draft",
  excerpt: "What it is and when it helps.",
  cover_image_url: null as string | null,
  cover_alt: null,
  locale: "en",
  seo_title: null,
  content: {
    type: "doc",
    content: [
      { type: "paragraph", content: [{ type: "text", text: "An opening." }] },
    ],
  },
  version: 4,
  published_at: null,
  focus_keyword: "working capital",
  secondary_keywords: [],
};

const answers = (...proposals: AssistantProposal[]) =>
  mocks.sendMessage.mockImplementation(
    async (
      _payload: AssistantMessageRequest,
      onEvent: (event: AssistantEvent) => void,
    ) =>
      onEvent({
        event: "final",
        data: {
          answer_markdown: "Here is the card.",
          highlights: [],
          chart: null,
          proposals,
          links: [],
          sources: [],
          unverified_numbers: [],
          partial: false,
          model: "claude-opus-5-5",
          cost_usd: 0.01,
          budget: null,
        },
      } as unknown as AssistantEvent),
  );

const sent = () =>
  mocks.sendMessage.mock.calls.map(
    ([payload]) => payload as AssistantMessageRequest,
  );

const user = userEvent.setup();

/** Opens the panel, about the account or not, and asks one question. */
async function ask(about: typeof account | null = account) {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <AssistantProvider>
        <AdminAssistant />
        <AskAboutAccountButton account={account} />
      </AssistantProvider>
    </QueryClientProvider>,
  );
  await user.click(
    await screen.findByRole("button", {
      name: t(about ? "admin.assistant.account.ask" : "admin.assistant.open"),
    }),
  );
  const panel = await screen.findByRole("dialog");
  await user.type(
    within(panel).getByPlaceholderText(t("admin.assistant.placeholder")),
    "Do it{Enter}",
  );
  await within(panel).findByText("Here is the card.");
  return within(panel);
}

const refusal = (code?: string) => ({ message: "Refused", status: 409, code });

beforeEach(() => {
  vi.clearAllMocks();
  mocks.pathname = "/admin/users";
  mocks.status.mockResolvedValue(status);
  mocks.logUserCall.mockResolvedValue({ id: "call-1" });
  mocks.getPost.mockResolvedValue(savedPost);
  mocks.publish.mockResolvedValue({ ...savedPost, version: 5 });
  mocks.unpublish.mockResolvedValue({ ...savedPost, version: 6 });
  mocks.submitSitemap.mockResolvedValue({ submitted: true });
  mocks.refreshPublicBlog.mockResolvedValue({ ok: true });
});

describe("the call card", () => {
  const confirmLabel = p("call.confirm");

  it("shows who, what was and what will be logged, then logs it with the admin's note", async () => {
    answers(callCard());
    const panel = await ask();

    expect(panel.getByText(account.email)).toBeVisible();
    expect(
      panel.getByText(
        p("call.lastValue", {
          outcome: t("admin.bdCall.outcomes.NO_ANSWER"),
          date: "12/20/2026",
          count: 3,
        }),
      ),
    ).toBeVisible();
    expect(panel.getByText(t("admin.bdCall.outcomes.CALL_BACK"))).toBeVisible();
    expect(panel.getByText(p("call.effect"))).toBeVisible();
    expect(mocks.logUserCall).not.toHaveBeenCalled();

    await user.type(
      panel.getByLabelText(t("admin.bdCall.noteLabel")),
      "  Ring after Tết ",
    );
    await user.click(panel.getByRole("button", { name: confirmLabel }));

    expect(await panel.findByText(p("call.done"))).toBeVisible();
    expect(mocks.logUserCall).toHaveBeenCalledExactlyOnceWith(
      account.id,
      { outcome: "CALL_BACK", note: "Ring after Tết" },
      callCard().id,
    );
    expect(panel.queryByRole("button", { name: confirmLabel })).toBeNull();
    // Neither who it is nor the note went to the assistant.
    const said = JSON.stringify(sent());
    for (const secret of [account.name, account.email, "Tết"])
      expect(said).not.toContain(secret);
  });

  it("names the account the question was asked with, not the one attached since", async () => {
    answers(callCard());
    const panel = await ask();
    await user.click(
      panel.getByRole("button", {
        name: t("admin.assistant.account.remove", { name: account.name }),
      }),
    );
    expect(panel.getByText(account.email)).toBeVisible();
    await user.click(panel.getByRole("button", { name: confirmLabel }));
    expect(mocks.logUserCall.mock.calls[0][0]).toBe(account.id);
  });

  it("cannot be confirmed when it is about someone else", async () => {
    answers(
      callCard({
        target: { type: "USER", id: POST_ID, ref: "#0b0f6f" },
      }),
    );
    const panel = await ask();
    expect(
      panel.getByText(p("otherAccount", { reference: "#0b0f6f" })),
    ).toBeVisible();
    expect(panel.queryByText(account.email)).toBeNull();
    expect(panel.queryByRole("button", { name: confirmLabel })).toBeNull();
  });

  it("warns before logging a call with someone who asked not to be called", async () => {
    const card = callCard() as Extract<AssistantProposal, { kind: "call_log" }>;
    answers({
      ...card,
      preview: {
        ...card.preview,
        last_call: {
          outcome: "DO_NOT_CALL",
          called_at: "2026-12-20T03:00:00Z",
        },
      },
    });
    const panel = await ask();
    expect(panel.getByText(t("admin.bdCall.doNotCallWarning"))).toBeVisible();
  });

  it.each([
    ["ADMIN_ASSIST_CARD_CHANGED", "changed"],
    ["ADMIN_ASSIST_CARD_EXPIRED", "expired"],
    ["ADMIN_ASSIST_CARD_UNKNOWN", "refused"],
    ["ADMIN_ASSIST_CARD_USED", "alreadyUsed"],
  ])("ends on %s and says so", async (code, state) => {
    mocks.logUserCall.mockRejectedValue(refusal(code));
    answers(callCard());
    const panel = await ask();
    await user.click(panel.getByRole("button", { name: confirmLabel }));
    expect(await panel.findByText(p(state))).toBeVisible();
    expect(panel.queryByText(p("call.done"))).toBeNull();
    expect(panel.queryByRole("button", { name: confirmLabel })).toBeNull();
  });

  it("stays open after a lost connection, and a retry finds it was done", async () => {
    mocks.logUserCall
      .mockRejectedValueOnce({ message: "timeout", status: 0 })
      .mockRejectedValueOnce(refusal("ADMIN_ASSIST_CARD_USED"));
    answers(callCard());
    const panel = await ask();
    const note = panel.getByLabelText(t("admin.bdCall.noteLabel"));
    await user.type(note, "Busy");
    await user.click(panel.getByRole("button", { name: confirmLabel }));
    expect(await panel.findByRole("alert")).toHaveTextContent(p("failed"));
    expect(note).toHaveValue("Busy");

    await user.click(panel.getByRole("button", { name: confirmLabel }));
    expect(await panel.findByText(p("alreadyUsed"))).toBeVisible();
    expect(panel.queryByRole("alert")).toBeNull();
  });

  it("sends nothing once its 30 minutes are over", async () => {
    answers(callCard({ expires_at: new Date(Date.now() - 1).toISOString() }));
    const panel = await ask();
    await user.click(panel.getByRole("button", { name: confirmLabel }));
    expect(await panel.findByText(p("expired"))).toBeVisible();
    expect(mocks.logUserCall).not.toHaveBeenCalled();
  });

  it("does nothing when dismissed", async () => {
    answers(callCard());
    const panel = await ask();
    await user.click(panel.getByRole("button", { name: p("dismiss") }));
    expect(panel.getByText(p("dismissed"))).toBeVisible();
    expect(mocks.logUserCall).not.toHaveBeenCalled();
  });
});

describe("the publish and unpublish cards", () => {
  const publishLabel = p("publish.confirm");

  it("publishes the version the card is about, then refreshes the blog", async () => {
    mocks.pathname = `/admin/blog/${POST_ID}`;
    answers(publishCard());
    const panel = await ask(null);

    // The editor's own checks, on the saved post.
    expect(
      await panel.findByText(t("admin.blog.checklist.intro.fail")),
    ).toBeVisible();
    // The address has the keyword, so it is not among the failures.
    expect(panel.queryByText(t("admin.blog.checklist.slug.fail"))).toBeNull();
    expect(panel.getByText(p("publish.effect"))).toBeVisible();

    await user.click(panel.getByRole("button", { name: publishLabel }));
    expect(
      await panel.findByText(
        t("admin.blog.toast.published", { slug: "working-capital" }),
      ),
    ).toBeVisible();
    expect(mocks.publish).toHaveBeenCalledExactlyOnceWith(
      POST_ID,
      4,
      publishCard().id,
    );
    expect(mocks.refreshPublicBlog).toHaveBeenCalledOnce();
    await waitFor(() => expect(mocks.submitSitemap).toHaveBeenCalledOnce());
    // The assistant was told which post is open.
    expect(sent()[0].post_id).toBe(POST_ID);
  });

  it("asks for the cover's description first, as the editor does", async () => {
    mocks.getPost.mockResolvedValue({
      ...savedPost,
      cover_image_url: "https://media.example.com/cover.webp",
    });
    answers(publishCard());
    const panel = await ask(null);
    expect(
      await panel.findByText(
        t("admin.blog.toast.publishMissing", {
          fields: t("admin.blog.missing.coverAlt"),
        }),
      ),
    ).toBeVisible();
    expect(panel.getByRole("button", { name: publishLabel })).toBeDisabled();
  });

  it("shows no SEO results for a version that is not the card's", async () => {
    mocks.getPost.mockResolvedValue({ ...savedPost, version: 9 });
    mocks.publish.mockRejectedValue(refusal("ADMIN_ASSIST_CARD_CHANGED"));
    answers(publishCard());
    const panel = await ask(null);
    expect(panel.queryByText(t("admin.blog.checklist.intro.fail"))).toBeNull();
    await user.click(panel.getByRole("button", { name: publishLabel }));
    expect(await panel.findByText(p("changed"))).toBeVisible();
    expect(mocks.refreshPublicBlog).not.toHaveBeenCalled();
  });

  it("shows the traffic a post would lose before taking it down", async () => {
    answers(unpublishCard("2026-12-22"));
    const panel = await ask(null);
    expect(panel.getByText("1,234")).toBeVisible();
    expect(
      panel.getByText(
        p("unpublish.googleValue", {
          clicks: "56",
          impressions: "7,890",
          days: 28,
          date: "12/22/2026",
        }),
      ),
    ).toBeVisible();
    await user.click(
      panel.getByRole("button", { name: p("unpublish.confirm") }),
    );
    expect(
      await panel.findByText(t("admin.blog.toast.unpublished")),
    ).toBeVisible();
    expect(mocks.unpublish).toHaveBeenCalledExactlyOnceWith(
      POST_ID,
      5,
      unpublishCard(null).id,
    );
    expect(mocks.submitSitemap).not.toHaveBeenCalled();
  });

  it("says when the public page is not refreshed yet", async () => {
    mocks.refreshPublicBlog.mockRejectedValue(new Error("offline"));
    answers(unpublishCard(null));
    const panel = await ask(null);
    expect(panel.getByText(p("unpublish.googleNone"))).toBeVisible();
    await user.click(
      panel.getByRole("button", { name: p("unpublish.confirm") }),
    );
    await waitFor(() =>
      expect(mocks.toast).toHaveBeenCalledWith({
        title: t("admin.blog.toast.cacheNotRefreshed"),
      }),
    );
  });
});

describe("the suspend card", () => {
  const suspendCard: AssistantProposal = {
    id: "5f2f1a52-4f0e-4b55-8c3e-1d9a2f1c7b44",
    kind: "account_suspend",
    title: `Suspend ${REFERENCE}`,
    summary: "",
    expires_at: inHalfAnHour(),
    target: { type: "USER", id: account.id, ref: REFERENCE },
    preview: {
      status_now: "ACTIVE",
      status_after: "SUSPENDED",
      reversible: true,
    },
    confirm: {
      method: "PATCH",
      path: `/admin/users/${account.id}/status`,
      body: { status: "SUSPENDED" },
    },
  };
  const suspendLabel = p("suspend.confirm");

  it("asks twice, then suspends with the admin's reason", async () => {
    mocks.setUserStatus.mockResolvedValue({ id: account.id });
    answers(suspendCard);
    const panel = await ask();
    expect(
      panel.getByText(
        p("fromTo", {
          from: t("enums.userStatus.ACTIVE"),
          to: t("enums.userStatus.SUSPENDED"),
        }),
      ),
    ).toBeInTheDocument();
    await user.type(
      panel.getByLabelText(p("suspend.reason")),
      "Posing as a bank",
    );
    await user.click(panel.getByRole("button", { name: suspendLabel }));

    const sure = await screen.findByRole("alertdialog");
    expect(sure).toHaveTextContent(`${account.name} (${account.email})`);
    expect(mocks.setUserStatus).not.toHaveBeenCalled();
    await user.click(
      within(sure).getByRole("button", {
        name: t("admin.userPreview.confirmSuspendAction"),
      }),
    );

    expect(await panel.findByText(p("suspend.done"))).toBeVisible();
    expect(mocks.setUserStatus).toHaveBeenCalledExactlyOnceWith(
      account.id,
      { status: "SUSPENDED", note: "Posing as a bank" },
      suspendCard.id,
    );
    expect(JSON.stringify(sent())).not.toContain("Posing");
  });

  it("changes nothing when the second question is cancelled", async () => {
    answers(suspendCard);
    const panel = await ask();
    await user.click(panel.getByRole("button", { name: suspendLabel }));
    await user.click(
      within(await screen.findByRole("alertdialog")).getByRole("button", {
        name: t("common.cancel"),
      }),
    );
    expect(mocks.setUserStatus).not.toHaveBeenCalled();
    expect(
      await panel.findByRole("button", { name: suspendLabel }),
    ).toBeVisible();
  });

  it("cannot be confirmed for an account that was not asked about", async () => {
    answers({
      ...suspendCard,
      target: { type: "USER", id: POST_ID, ref: "#0b0f6f" },
    } as AssistantProposal);
    const panel = await ask();
    expect(panel.queryByRole("button", { name: suspendLabel })).toBeNull();
  });
});

describe("what is asked of the backend", () => {
  const callBack = t("admin.assistant.account.questions.callBack");

  it("asks an older backend for no cards, and does not suggest them", async () => {
    mocks.pathname = `/admin/blog/${POST_ID}`;
    mocks.status.mockResolvedValue({ ...status, action_cards: undefined });
    answers();
    await ask();
    expect(sent()[0]).not.toHaveProperty("cards");
    expect(sent()[0]).not.toHaveProperty("post_id");
    expect(screen.queryByText(callBack)).toBeNull();
  });

  it("asks only for the cards this build can show", async () => {
    mocks.status.mockResolvedValue({
      ...status,
      action_cards: ["call_log", "something_newer"],
    });
    answers();
    await ask();
    expect(sent()[0].cards).toEqual(["call_log"]);
    expect(sent()[0]).not.toHaveProperty("post_id");
  });

  it("suggests logging a call back about an attached account", async () => {
    answers(callCard());
    render(
      <QueryClientProvider client={new QueryClient()}>
        <AssistantProvider>
          <AdminAssistant />
          <AskAboutAccountButton account={account} />
        </AssistantProvider>
      </QueryClientProvider>,
    );
    await user.click(
      await screen.findByRole("button", {
        name: t("admin.assistant.account.ask"),
      }),
    );
    await user.click(screen.getByRole("button", { name: callBack }));
    expect(await screen.findByText(p("call.effect"))).toBeVisible();
  });

  it("tells an old tab to reload for a card it does not know", async () => {
    answers({
      ...callCard(),
      kind: "something_newer",
    } as unknown as AssistantProposal);
    const panel = await ask();
    expect(panel.getByText(p("newer.note"))).toBeVisible();
    expect(panel.queryByRole("button", { name: p("call.confirm") })).toBeNull();
  });
});

describe("outreach actions", () => {
  beforeEach(() => {
    mocks.status.mockResolvedValue({ ...status, action_cards: ["bd_action"] });
    mocks.leads.mockResolvedValue({
      items: [
        { id: "lead-1", brand: "Example workshop", status: "NEW" },
        { id: "lead-2", brand: "Private workshop", status: "DO_NOT_CONTACT" },
      ],
      total: 2,
      page: 1,
      total_pages: 1,
    });
    mocks.detail.mockResolvedValue({
      id: "lead-1",
      brand: "Example workshop",
      status: "NEW",
    });
    mocks.confirmBd.mockResolvedValue({ total: 1 });
  });
  function bdCard(
    action: "assign" | "reassign" | "log_call" | "schedule",
  ): AssistantProposal {
    const batch = action === "assign" || action === "reassign";
    return {
      id: "card-bd",
      kind: "bd_action",
      title: "BD",
      summary: "",
      expires_at: inHalfAnHour(),
      preview: batch
        ? { total: 335, split: [168, 167] }
        : { previous_date: "2027-01-02" },
      confirm: {
        path: "/admin/assistant/bd/confirm",
        method: "POST",
        body: {
          action,
          lead_id: batch ? null : "lead-1",
          batch: batch
            ? {
                staff_ids: ["a", "b"],
                limit: 500,
                tier: null,
                plan_digest: "proof",
              }
            : null,
          from_owner: action === "reassign" ? "c" : null,
          version: batch ? null : "v1",
          outcome: action === "log_call" ? "NO_ANSWER" : null,
          follow_up_on: batch ? null : "2027-01-04",
        },
      },
    };
  }
  it("can reach a later eligible lead even with ten unavailable matches first", async () => {
    mocks.leads.mockImplementation(async ({ page }) => ({
      page,
      total: 11,
      total_pages: 2,
      items:
        page === 2
          ? [
              {
                id: "eleven",
                brand: "Match",
                source_ref: "BR11",
                status: "NEW",
              },
            ]
          : Array.from({ length: 10 }, (_, i) => ({
              id: String(i),
              brand: "Match",
              status: "DO_NOT_CONTACT",
            })),
    }));
    answers();
    const panel = await ask(null);
    await user.click(panel.getByRole("button", { name: "Choose a BD lead" }));
    await user.type(panel.getByRole("searchbox"), "Match{Enter}");
    await user.click(await panel.findByRole("button", { name: /Next ›/ }));
    await user.click(await panel.findByRole("button", { name: /BR11/ }));
    await user.type(
      panel.getByPlaceholderText(t("admin.assistant.placeholder")),
      "Schedule{Enter}",
    );
    expect(sent()[1].lead_id).toBe("eleven");
  });

  it("verifies the outgoing owner separately from active recipients", async () => {
    const proposal = bdCard("reassign");
    if (proposal.kind !== "bd_action") throw new Error();
    proposal.confirm.body.from_owner = "former";
    mocks.leads.mockResolvedValue({
      items: [
        {
          owner: {
            id: "former",
            full_name: "Former owner",
            email: "old@example.invalid",
          },
        },
      ],
    });
    answers(proposal);
    const panel = await ask(null);
    expect(await panel.findByText(/Former owner/)).toBeVisible();
    await user.click(
      panel.getByRole("button", { name: "Confirm reassignment" }),
    );
    expect(mocks.confirmBd).toHaveBeenCalledWith(proposal);
    expect(await panel.findByText("Reassigned 335 leads.")).toBeVisible();
    expect(mocks.leads).toHaveBeenCalledTimes(1);
    expect(panel.getByText(/Former owner/)).toBeVisible();
  });

  it("refuses to confirm a single lead without the matching attachment", async () => {
    answers(bdCard("schedule"));
    const panel = await ask(null);
    expect(await panel.findByText(t("admin.assistant.bd.stale"))).toBeVisible();
    expect(
      panel.getByRole("button", {
        name: t("admin.assistant.bd.confirm.schedule"),
      }),
    ).toBeDisabled();
  });

  it.each(["assign", "reassign"] as const)(
    "shows the exact split and confirms %s once",
    async (action) => {
      const proposal = bdCard(action);
      answers(proposal);
      const panel = await ask(null);
      expect(await panel.findByText(/Team A/)).toBeVisible();
      expect(panel.getByText("168")).toBeVisible();
      expect(panel.getByText("167")).toBeVisible();
      if (action === "reassign")
        expect(panel.getByText(/Team C/)).toBeVisible();
      expect(mocks.confirmBd).not.toHaveBeenCalled();
      const name = t("admin.assistant.bd.confirm." + action);
      await user.click(panel.getByRole("button", { name }));
      expect(mocks.confirmBd).toHaveBeenCalledWith(proposal);
      await waitFor(() =>
        expect(panel.queryByRole("button", { name })).toBeNull(),
      );
    },
  );
  it.each(["log_call", "schedule"] as const)(
    "chooses a lead locally and confirms %s",
    async (action) => {
      answers();
      const panel = await ask(null);
      await user.click(panel.getByRole("button", { name: "Choose a BD lead" }));
      await user.type(panel.getByRole("searchbox"), "workshop{Enter}");
      expect(
        await panel.findByRole("button", { name: /Private workshop/ }),
      ).toBeDisabled();
      await user.click(panel.getByRole("button", { name: /Example workshop/ }));
      const proposal = bdCard(action);
      answers(proposal);
      await user.type(
        panel.getByPlaceholderText(t("admin.assistant.placeholder")),
        "Do that{Enter}",
      );
      expect(sent()[1].lead_id).toBe("lead-1");
      expect(JSON.stringify(sent()[1])).not.toContain("workshop");
      await panel.findByText(/Example workshop ·/);
      if (action === "log_call")
        expect(panel.getByText("No answer")).toBeVisible();
      expect(panel.getByText(/\(ICT\)/)).toBeVisible();
      expect(mocks.confirmBd).not.toHaveBeenCalled();
      await user.click(
        panel.getByRole("button", {
          name: t(
            "admin.assistant.bd.confirm." +
              (action === "log_call" ? "callAndDate" : action),
          ),
        }),
      );
      expect(mocks.confirmBd).toHaveBeenCalledWith(proposal);
      expect(mocks.logUserCall).not.toHaveBeenCalled();
      expect(
        await panel.findByText(
          t(
            "admin.assistant.bd.done." +
              (action === "log_call" ? "callAndDate" : action),
          ),
        ),
      ).toBeVisible();
      expect(panel.getByText(/Example workshop ·/)).toBeVisible();
      expect(mocks.detail).not.toHaveBeenCalled();
    },
  );
  it("retires a stale batch rather than applying a replacement", async () => {
    answers(bdCard("assign"));
    mocks.confirmBd.mockRejectedValueOnce(refusal("BD_ALLOCATION_CHANGED"));
    const panel = await ask(null);
    await panel.findByText(/Team A/);
    await user.click(panel.getByRole("button", { name: "Confirm assignment" }));
    expect(await panel.findByText(p("changed"))).toBeVisible();
    expect(
      panel.queryByRole("button", { name: "Confirm assignment" }),
    ).toBeNull();
  });
});
