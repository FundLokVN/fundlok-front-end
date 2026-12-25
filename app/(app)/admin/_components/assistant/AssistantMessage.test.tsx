import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";

import type { AssistantItem } from "@/hooks/use-admin-assistant";
import { testTranslator } from "@/lib/i18n/test-translator";
import type {
  AssistantFinal,
  BlogProposal,
  EmailProposal,
} from "@/services/admin-assistant.service";
import { AssistantMessage } from "./AssistantMessage";

const mocks = vi.hoisted(() => ({
  push: vi.fn(),
  setOpen: vi.fn(),
  markProposal: vi.fn(),
  confirmBlog: vi.fn(),
  toast: vi.fn(),
  proposalState: {} as Record<string, "used" | "dismissed">,
}));

vi.mock("@/lib/i18n", async () => {
  const { testTranslator: translator } =
    await import("@/lib/i18n/test-translator");
  return {
    useTranslations: () => ({
      locale: "vi",
      setLocale: vi.fn(),
      t: translator("vi"),
    }),
  };
});
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: mocks.push }) }));
vi.mock("@/hooks/use-toast", () => ({
  useToast: () => ({ toast: mocks.toast }),
}));
vi.mock("@/hooks/use-admin-assistant", () => ({
  BlogOutlineNotSaved: class BlogOutlineNotSaved extends Error {
    constructor(
      readonly post: { id: string },
      readonly cause: unknown,
    ) {
      super("outline not saved");
    }
  },
  useConfirmBlogProposal: () => ({
    mutateAsync: mocks.confirmBlog,
    isPending: false,
  }),
}));
vi.mock("./AssistantContext", () => ({
  useAssistantContext: () => ({
    setOpen: mocks.setOpen,
    markProposal: mocks.markProposal,
    proposalState: mocks.proposalState,
  }),
}));

globalThis.ResizeObserver = class ResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
};

const t = testTranslator("vi");
const inAnHour = () => new Date(Date.now() + 60 * 60 * 1000).toISOString();

const budget = {
  month: "2026-12",
  budget_usd: 100,
  spent_usd: 12.5,
  remaining_usd: 87.5,
  percent_used: 12.5,
  state: "ok" as const,
  resets_at: "2027-01-01T00:00:00Z",
  as_of: "2026-12-07T09:00:00Z",
};

function emailProposal(expiresAt = inAnHour()): EmailProposal {
  return {
    id: "p-email",
    kind: "email_draft",
    title: "Email draft: Chào mừng",
    summary: "",
    expires_at: expiresAt,
    preview: {
      audience: "investors",
      audience_count: 62,
      audience_over_limit: true,
      composer_limit: 50,
      language: "vi",
      template: "general",
      subject: "Chào mừng bạn đến với FundLok",
      heading: "",
      body_text: "Kính gửi Quý khách,",
      button_label: null,
      placeholders: ["[hạn chót]"],
      unverified_numbers: [],
    },
    confirm: {
      method: "NAVIGATE",
      path: "/admin/email",
      body: {
        template: "general",
        button_label: null,
        draft: {
          subject: "Chào mừng bạn đến với FundLok",
          heading: "",
          body_html: "<div>Kính gửi Quý khách,</div>",
          body_text: "Kính gửi Quý khách,",
          placeholders: ["[hạn chót]"],
          unverified_numbers: [],
        },
        audience: {
          role: "INVESTOR",
          fundlok_only: false,
          created_from: null,
          created_to: null,
        },
      },
    },
  };
}

const blogProposal: BlogProposal = {
  id: "p-blog",
  kind: "blog_post_draft",
  title: "Create draft post",
  summary: "",
  expires_at: inAnHour(),
  preview: {
    locale: "vi",
    title: "Vốn lưu động cho doanh nghiệp nhỏ",
    seo_title: null,
    excerpt: "Những điều cần biết.",
    focus_keyword: "vốn lưu động",
    secondary_keywords: [],
    angle: "",
    sections: [
      { heading: "Vốn lưu động là gì", notes: "" },
      { heading: "Khi nào nên vay", notes: "" },
    ],
    posts_already_targeting_keyword: [],
  },
  confirm: {
    method: "POST",
    path: "/admin/blog/posts",
    body: { title: "Vốn lưu động cho doanh nghiệp nhỏ" },
    follow_up: {
      method: "PUT",
      path: "/admin/blog/posts/{id}",
      body: {
        title: "Vốn lưu động cho doanh nghiệp nhỏ",
        seo_title: null,
        excerpt: "Những điều cần biết.",
        content: { type: "doc", content: [] },
        cover_image_url: null,
        cover_alt: null,
        focus_keyword: "vốn lưu động",
        secondary_keywords: [],
      },
    },
    open: "/admin/blog/{id}",
  },
};

function answer(final: Partial<AssistantFinal>): AssistantItem {
  const full: AssistantFinal = {
    answer_markdown: "Có **1** khoản trả chậm.",
    highlights: [],
    chart: null,
    proposals: [],
    links: [],
    sources: [],
    unverified_numbers: [],
    partial: false,
    model: "claude-opus-5-5",
    cost_usd: 0.042,
    budget,
    ...final,
  };
  return {
    id: "a1",
    role: "assistant",
    state: "done",
    phase: null,
    text: full.answer_markdown,
    final: full,
    error: null,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.proposalState = {};
  window.sessionStorage.clear();
});

describe("AssistantMessage", () => {
  it("renders the answer, its figures and only admin links", () => {
    render(
      <AssistantMessage
        item={answer({
          answer_markdown:
            "Có **1** khoản trả chậm. Xem [màn hình](/admin/transactions?tab=repayments) hoặc [đây](https://evil.example).",
          highlights: [{ label: "Khoản trả chậm", value: 1, unit: "count" }],
          links: [
            { label: "Mở trả nợ", href: "/admin/transactions?tab=repayments" },
            { label: "Ngoài", href: "https://evil.example" },
          ],
          unverified_numbers: ["77"],
          partial: true,
          sources: [
            {
              tool: "get_overdue_repayments",
              args: {},
              as_of: "2026-12-07T09:00:00Z",
            },
          ],
        })}
      />,
    );

    expect(screen.getByText("Khoản trả chậm")).toBeTruthy();
    expect(
      screen.getByRole("link", { name: "màn hình" }).getAttribute("href"),
    ).toBe("/admin/transactions?tab=repayments");
    expect(screen.queryByRole("link", { name: "đây" })).toBeNull();
    expect(screen.queryByRole("link", { name: "Ngoài" })).toBeNull();
    expect(screen.getByRole("link", { name: "Mở trả nợ" })).toBeTruthy();
    expect(
      screen.getByText(t("admin.assistant.answer.unverified", { list: "77" })),
    ).toBeTruthy();
    expect(screen.getByText(t("admin.assistant.answer.partial"))).toBeTruthy();
    expect(screen.getByText(/Khoản trả chậm · tính đến/)).toBeTruthy();
    expect(screen.getByText("claude-opus-5-5 · US$0.042")).toBeTruthy();
  });

  it("says which tool it is reading while it works", () => {
    render(
      <AssistantMessage
        item={{
          ...answer({}),
          state: "streaming",
          text: "",
          final: null,
          phase: {
            phase: "tool",
            tool: "get_overdue_repayments",
            text: "Checking late repayments",
          },
        }}
      />,
    );
    expect(screen.getByRole("status").textContent).toBe(
      "Đang xem: Khoản trả chậm…",
    );
  });

  it("explains a refusal in the admin's language", () => {
    render(
      <AssistantMessage
        item={{
          ...answer({}),
          state: "error",
          final: null,
          error: {
            code: "ADMIN_ASSIST_PERSONAL_DATA",
            message: "Take out ID…",
            status: 422,
          },
        }}
      />,
    );
    expect(
      screen.getByText(t("admin.assistant.errors.PERSONAL_DATA")),
    ).toBeTruthy();
  });
});

describe("ProposalCard", () => {
  it("parks an email draft for the composer and sends nothing", () => {
    render(
      <AssistantMessage item={answer({ proposals: [emailProposal()] })} />,
    );
    expect(
      screen.getByText(
        t("admin.assistant.proposal.email.overLimit", { limit: 50 }),
      ),
    ).toBeTruthy();

    fireEvent.click(
      screen.getByRole("button", {
        name: t("admin.assistant.proposal.email.confirm"),
      }),
    );

    const parked = JSON.parse(
      window.sessionStorage.getItem("fundlok.assistant.email-draft")!,
    );
    expect(parked.body.draft.subject).toBe("Chào mừng bạn đến với FundLok");
    expect(parked.body.audience.role).toBe("INVESTOR");
    expect(mocks.markProposal).toHaveBeenCalledWith("p-email", "used");
    expect(mocks.push).toHaveBeenCalledWith("/admin/email");
  });

  it("shows where the email's button goes, or that its link is still to add", () => {
    const withButton = (button_url: string | null): EmailProposal => {
      const proposal = emailProposal();
      proposal.preview = {
        ...proposal.preview,
        button_label: "Xem các dự án",
        button_url,
      };
      return proposal;
    };
    const url = "https://www.fundlok.com/dashboard/projects";
    const { unmount } = render(
      <AssistantMessage item={answer({ proposals: [withButton(url)] })} />,
    );
    expect(
      screen.getByText(
        t("admin.assistant.proposal.email.button", {
          label: "Xem các dự án",
          url,
        }),
      ),
    ).toBeTruthy();
    unmount();

    render(
      <AssistantMessage item={answer({ proposals: [withButton(null)] })} />,
    );
    expect(
      screen.getByText(
        t("admin.assistant.proposal.email.buttonNoLink", {
          label: "Xem các dự án",
        }),
      ),
    ).toBeTruthy();
  });

  it("refuses an expired card", () => {
    render(
      <AssistantMessage
        item={answer({
          proposals: [emailProposal(new Date(Date.now() - 1000).toISOString())],
        })}
      />,
    );
    fireEvent.click(
      screen.getByRole("button", {
        name: t("admin.assistant.proposal.email.confirm"),
      }),
    );
    expect(
      screen.getByText(t("admin.assistant.proposal.expired")),
    ).toBeTruthy();
    expect(mocks.push).not.toHaveBeenCalled();
    expect(
      window.sessionStorage.getItem("fundlok.assistant.email-draft"),
    ).toBeNull();
  });

  it("creates a blog draft only on confirm, then opens it", async () => {
    mocks.confirmBlog.mockResolvedValue({ id: "post-9" });
    render(<AssistantMessage item={answer({ proposals: [blogProposal] })} />);
    expect(mocks.confirmBlog).not.toHaveBeenCalled();

    fireEvent.click(
      screen.getByRole("button", {
        name: t("admin.assistant.proposal.blog.confirm"),
      }),
    );
    await vi.waitFor(() =>
      expect(mocks.push).toHaveBeenCalledWith("/admin/blog/post-9"),
    );
    expect(mocks.confirmBlog).toHaveBeenCalledWith({
      proposal: blogProposal,
      created: null,
    });
    expect(mocks.markProposal).toHaveBeenCalledWith("p-blog", "used");
  });

  it("after a failed outline save, retries into the same draft", async () => {
    const { BlogOutlineNotSaved } = await import("@/hooks/use-admin-assistant");
    const draft = { id: "post-9" };
    mocks.confirmBlog
      .mockRejectedValueOnce(
        new BlogOutlineNotSaved(draft as never, { message: "x", status: 500 }),
      )
      .mockResolvedValueOnce({ id: "post-9" });
    render(<AssistantMessage item={answer({ proposals: [blogProposal] })} />);

    fireEvent.click(
      screen.getByRole("button", {
        name: t("admin.assistant.proposal.blog.confirm"),
      }),
    );
    const retry = await screen.findByRole("button", {
      name: t("admin.assistant.proposal.blog.retry"),
    });
    expect(mocks.toast).toHaveBeenCalledWith(
      expect.objectContaining({
        title: t("admin.assistant.proposal.blog.outlineFailed"),
      }),
    );
    expect(mocks.markProposal).not.toHaveBeenCalled();

    fireEvent.click(retry);
    await vi.waitFor(() =>
      expect(mocks.push).toHaveBeenCalledWith("/admin/blog/post-9"),
    );
    expect(mocks.confirmBlog).toHaveBeenLastCalledWith({
      proposal: blogProposal,
      created: draft,
    });
  });

  it("shows a used card as done, without its buttons", () => {
    mocks.proposalState = { "p-blog": "used" };
    render(<AssistantMessage item={answer({ proposals: [blogProposal] })} />);
    expect(screen.getByText(t("admin.assistant.proposal.used"))).toBeTruthy();
    expect(
      screen.queryByRole("button", {
        name: t("admin.assistant.proposal.blog.confirm"),
      }),
    ).toBeNull();
  });
});
