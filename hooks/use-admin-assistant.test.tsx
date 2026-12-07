import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import type {
  AssistantEvent,
  AssistantMessageRequest,
  ClaudeBudget,
} from "@/services/admin-assistant.service";
import {
  adminAssistantKeys,
  useAssistantConversation,
} from "./use-admin-assistant";

const mocks = vi.hoisted(() => ({ sendMessage: vi.fn() }));

vi.mock("@/services/admin-assistant.service", () => ({
  adminAssistantService: { sendMessage: mocks.sendMessage },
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

  it("sends earlier answers back as history, never failed ones", async () => {
    const { hook } = setup();
    streams(final("Một."));
    await act(() => hook.result.current.send("Câu 1", null));
    mocks.sendMessage.mockRejectedValueOnce({
      message: "x",
      status: 503,
      code: "ADMIN_ASSIST_BUSY",
    });
    await act(() => hook.result.current.send("Câu 2", null));
    streams(final("Ba."));
    await act(() => hook.result.current.send("Câu 3", null));

    expect(mocks.sendMessage.mock.calls[2][0].history).toEqual([
      { role: "user", text: "Câu 1" },
      { role: "assistant", text: "Một." },
      { role: "user", text: "Câu 2" },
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
    let pending: Promise<void> = Promise.resolve();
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
