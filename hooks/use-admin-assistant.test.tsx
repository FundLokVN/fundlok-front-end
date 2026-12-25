import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import type {
  AssistantEvent,
  AssistantMessageRequest,
  ClaudeBudget,
} from "@/services/admin-assistant.service";
import type { BlogProposal } from "@/services/admin-assistant.service";
import {
  adminAssistantKeys,
  BlogOutlineNotSaved,
  useAssistantConversation,
  useConfirmBlogProposal,
  useSetLokBotModel,
} from "./use-admin-assistant";

const mocks = vi.hoisted(() => ({
  sendMessage: vi.fn(),
  setLokBotModel: vi.fn(),
  createPost: vi.fn(),
  updatePost: vi.fn(),
}));

vi.mock("@/services/admin-assistant.service", () => ({
  adminAssistantService: {
    sendMessage: mocks.sendMessage,
    setLokBotModel: mocks.setLokBotModel,
  },
}));
vi.mock("@/services/admin-blog.service", () => ({
  adminBlogService: { create: mocks.createPost, update: mocks.updatePost },
}));
vi.mock("@/hooks/use-authentication", () => ({
  useCurrentUser: () => ({ data: { id: "admin-1" } }),
}));

const budget: ClaudeBudget = {
  month: "2026-12",
  budget_usd: 100,
  spent_usd: 40,
  remaining_usd: 60,
  percent_used: 40,
  state: "ok",
  resets_at: "2027-01-01T00:00:00Z",
  as_of: "2026-12-07T09:00:00Z",
};

function setup() {
  const queryClient = new QueryClient();
  const wrapper = ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  const hook = renderHook(
    () => useAssistantConversation({ page: "overview", language: "vi" }),
    { wrapper },
  );
  return { queryClient, hook };
}

function streams(...events: AssistantEvent[]) {
  mocks.sendMessage.mockImplementationOnce(
    async (
      _payload: AssistantMessageRequest,
      onEvent: (e: AssistantEvent) => void,
    ) => {
      events.forEach(onEvent);
    },
  );
}

const final = (text: string) =>
  ({
    event: "final",
    data: {
      answer_markdown: text,
      highlights: [],
      chart: null,
      proposals: [],
      links: [],
      sources: [],
      unverified_numbers: [],
      partial: false,
      model: "claude-opus-5-5",
      cost_usd: 0.01,
      budget,
    },
  }) as AssistantEvent;

beforeEach(() => vi.clearAllMocks());

describe("useAssistantConversation", () => {
  it("streams an answer and moves the budget meters", async () => {
    const { queryClient, hook } = setup();
    streams(
      {
        event: "status",
        data: { phase: "thinking", tool: null, text: "Thinking…" },
      },
      { event: "text", data: { delta: "Xin chào." } },
      final("Xin chào."),
    );

    await act(() => hook.result.current.send("  Chào  ", "claude-haiku-5-5"));

    const [user, answer] = hook.result.current.items;
    expect(user).toMatchObject({ role: "user", text: "Chào" });
    expect(answer).toMatchObject({
      role: "assistant",
      state: "done",
      text: "Xin chào.",
    });
    expect(mocks.sendMessage.mock.calls[0][0]).toEqual({
      message: "Chào",
      model: "claude-haiku-5-5",
      language: "vi",
      page: "overview",
      history: [],
    });
    expect(queryClient.getQueryData(adminAssistantKeys.usage())).toEqual(
      budget,
    );
    expect(hook.result.current.busy).toBe(false);
  });

  it("sends an image, and sends it again with a follow-up", async () => {
    const { hook } = setup();
    const image = "data:image/jpeg;base64,QUJD";
    streams(final("Một."));
    await act(() => hook.result.current.send("Ảnh gì?", null, [image]));
    streams(final("Hai."));
    await act(() => hook.result.current.send("Còn dòng hai?", null));

    expect(hook.result.current.items[0]).toMatchObject({ images: [image] });
    expect(hook.result.current.items[2]).toMatchObject({ images: [] });
    expect(mocks.sendMessage.mock.calls.map(([body]) => body.images)).toEqual([
      ["QUJD"],
      ["QUJD"],
    ]);

    // Once its question is no longer replayed, neither is the image.
    for (const n of [3, 4, 5, 6]) {
      streams(final("Được."));
      await act(() => hook.result.current.send(`Câu ${n}`, null));
    }
    expect(mocks.sendMessage.mock.calls.at(-1)?.[0]).not.toHaveProperty(
      "images",
    );
  });

  it("sends an attached account as its id only", async () => {
    const { hook } = setup();
    const account = {
      id: "user-1",
      name: "Trần Thị Bưởi",
      email: "buoi.tran@example.com",
      role: "INVESTOR",
    };
    streams(final("Chưa duyệt CCCD."));
    await act(() => hook.result.current.send("Vì sao?", null, [], account));
    streams(final("Có 5."));
    await act(() => hook.result.current.send("Có bao nhiêu SME?", null));

    expect(hook.result.current.items[0]).toMatchObject({ account });
    const [first, second] = mocks.sendMessage.mock.calls.map(([body]) => body);
    expect(first).toMatchObject({ account_id: "user-1" });
    // An older backend refuses the field, so it is left out, not sent empty.
    expect(second).not.toHaveProperty("account_id");
    expect(JSON.stringify([first, second])).not.toContain("Bưởi");
    expect(JSON.stringify([first, second])).not.toContain("example.com");
  });

  it("sends answered exchanges back as history, never a failed one", async () => {
    const { hook } = setup();
    streams(final("Một."));
    await act(() => hook.result.current.send("Câu 1", null));
    mocks.sendMessage.mockRejectedValueOnce({
      message: "x",
      status: 503,
      code: "ADMIN_ASSIST_BUSY",
    });
    await act(async () =>
      expect(await hook.result.current.send("Câu 2", null)).toBe(false),
    );
    streams(final("Ba."));
    await act(() => hook.result.current.send("Câu 3", null));

    // "Câu 2" failed, so it is not replayed: a refused message cannot block the chat.
    expect(mocks.sendMessage.mock.calls[2][0].history).toEqual([
      { role: "user", text: "Câu 1" },
      { role: "assistant", text: "Một." },
    ]);
    expect(hook.result.current.items[3]).toMatchObject({
      state: "error",
      error: { code: "ADMIN_ASSIST_BUSY" },
    });
  });

  it("marks an answer that never finished", async () => {
    const { hook } = setup();
    streams({ event: "text", data: { delta: "Đang" } });
    await act(() => hook.result.current.send("Hỏi", null));
    expect(hook.result.current.items[1]).toMatchObject({
      state: "error",
      error: { code: "NETWORK" },
    });
  });

  it("stops on request", async () => {
    const { hook } = setup();
    mocks.sendMessage.mockImplementationOnce(
      (_p: unknown, _e: unknown, signal: AbortSignal) =>
        new Promise((_, reject) =>
          signal.addEventListener("abort", () =>
            reject(new DOMException("aborted", "AbortError")),
          ),
        ),
    );
    let pending: Promise<unknown> = Promise.resolve();
    act(() => {
      pending = hook.result.current.send("Hỏi", null);
    });
    expect(hook.result.current.busy).toBe(true);
    await act(async () => {
      hook.result.current.stop();
      await pending;
    });
    expect(hook.result.current.items[1]).toMatchObject({
      state: "stopped",
      error: null,
    });
  });
});

describe("useConfirmBlogProposal", () => {
  const proposal = {
    confirm: {
      body: { title: "Vốn lưu động" },
      follow_up: { body: { title: "Vốn lưu động", excerpt: "Ngắn." } },
    },
  } as unknown as BlogProposal;
  const draft = { id: "post-1", slug: "von-luu-dong", version: 1 };

  function confirmHook() {
    const queryClient = new QueryClient();
    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    );
    return renderHook(() => useConfirmBlogProposal(), { wrapper });
  }

  it("retries only the outline save into the draft it already created", async () => {
    mocks.createPost.mockResolvedValueOnce(draft);
    mocks.updatePost.mockRejectedValueOnce({ message: "x", status: 500 });
    const hook = confirmHook();

    let failure: unknown;
    await act(async () => {
      failure = await hook.result.current
        .mutateAsync({ proposal, created: null })
        .catch((e: unknown) => e);
    });
    expect(failure).toBeInstanceOf(BlogOutlineNotSaved);
    expect((failure as BlogOutlineNotSaved).post).toEqual(draft);

    mocks.updatePost.mockResolvedValueOnce({ ...draft, version: 2 });
    await act(async () => {
      await hook.result.current.mutateAsync({
        proposal,
        created: (failure as BlogOutlineNotSaved).post as never,
      });
    });
    expect(mocks.createPost).toHaveBeenCalledTimes(1);
    expect(mocks.updatePost).toHaveBeenCalledTimes(2);
    expect(mocks.updatePost).toHaveBeenLastCalledWith("post-1", {
      title: "Vốn lưu động",
      excerpt: "Ngắn.",
      slug: "von-luu-dong",
      version: 1,
    });
  });
});

describe("useSetLokBotModel", () => {
  it("seeds the Lok Bot model the server saved", async () => {
    const saved = {
      model: "claude-sonnet-5-5",
      options: [],
      updated_at: "2026-12-09T08:30:00Z",
      updated_by: "admin-1",
    };
    mocks.setLokBotModel.mockResolvedValueOnce(saved);
    const queryClient = new QueryClient();
    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    );
    const hook = renderHook(() => useSetLokBotModel(), { wrapper });

    await act(async () => {
      await hook.result.current.mutateAsync("claude-sonnet-5-5");
    });

    expect(mocks.setLokBotModel).toHaveBeenCalledWith("claude-sonnet-5-5");
    expect(queryClient.getQueryData(adminAssistantKeys.lokBotModel())).toEqual(
      saved,
    );
  });
});
