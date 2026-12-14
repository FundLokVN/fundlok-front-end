import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ClientAssistant } from "./client-assistant";

const mocks = vi.hoisted(() => ({
  role: "SME",
  pathname: "/dashboard",
  reduceMotion: true,
  getStatus: vi.fn(),
  send: vi.fn(),
}));

vi.mock("next/navigation", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/navigation")>()),
  usePathname: () => mocks.pathname,
}));
vi.mock("@/hooks/use-authentication", () => ({
  useCurrentUser: () => ({ data: { id: "client-1", role: mocks.role } }),
}));
vi.mock("@/components/appearance-provider", () => ({
  useAppearance: () => ({ reduceMotion: mocks.reduceMotion }),
}));
vi.mock("@/services/client-assistant.service", () => ({
  clientAssistantService: { getStatus: mocks.getStatus, send: mocks.send },
}));
vi.mock("@/lib/i18n", async () => {
  const { testTranslator } = await import("@/lib/i18n/test-translator");
  return { useTranslations: () => ({ t: testTranslator("en"), locale: "en" }) };
});

const status = {
  enabled: true,
  remaining_messages: 100,
  resets_at: "2026-12-09T00:00:00+07:00",
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.role = "SME";
  mocks.pathname = "/dashboard";
  mocks.reduceMotion = true;
  mocks.getStatus.mockResolvedValue(status);
});

afterEach(() => vi.useRealTimers());

function renderChat() {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <ClientAssistant />
    </QueryClientProvider>,
  );
}

async function openChat() {
  renderChat();
  fireEvent.click(await screen.findByRole("button", { name: "Lok Bot" }));
  return within(screen.getByRole("dialog"));
}

it.each([
  ["/dashboard/security", "security"],
  ["/dashboard/projects/private-project-id", "project_details"],
])(
  "offers a walkthrough and sends only the page identifier for %s",
  async (path, page) => {
    mocks.pathname = path;
    mocks.getStatus.mockResolvedValue({ ...status, app_guidance: true });
    mocks.send.mockResolvedValue({
      ...status,
      answer: "1. Open the dashboard menu.",
      conversation_id: "conversation-1",
    });
    const dialog = await openChat();
    fireEvent.click(
      dialog.getByRole("button", { name: "Walk me through this page" }),
    );
    await act(async () => {
      fireEvent.click(dialog.getByRole("button", { name: "Send message" }));
    });
    expect(mocks.send).toHaveBeenLastCalledWith({
      account_id: "client-1",
      history: [],
      include_dashboard: false,
      language: "en",
      message: "Walk me through this page",
      page,
    });
  },
);

it("keeps the general prompt and omits page context on an older API", async () => {
  mocks.pathname = "/dashboard/security";
  mocks.send.mockResolvedValue({
    ...status,
    answer: "FundLok connects businesses and investors.",
  });
  const dialog = await openChat();
  expect(
    dialog.queryByRole("button", { name: "Walk me through this page" }),
  ).not.toBeInTheDocument();
  fireEvent.click(
    dialog.getByRole("button", { name: "How does FundLok work?" }),
  );
  await act(async () => {
    fireEvent.click(dialog.getByRole("button", { name: "Send message" }));
  });
  expect(mocks.send.mock.calls[0][0]).not.toHaveProperty("page");
});

it("shows the sent question immediately and gradually reveals even a short final reply", async () => {
  mocks.reduceMotion = false;
  const reply = Promise.withResolvers<object>();
  mocks.send.mockReturnValue(reply.promise);
  const dialog = await openChat();
  vi.useFakeTimers();
  const composer = dialog.getByRole("textbox", { name: "Ask a question" });
  fireEvent.change(composer, { target: { value: "Where do I start?" } });
  fireEvent.keyDown(composer, { key: "Enter", shiftKey: true });
  expect(mocks.send).not.toHaveBeenCalled();

  await act(async () => {
    fireEvent.keyDown(composer, { key: "Enter" });
  });
  expect(composer).toHaveValue("");
  expect(dialog.getByText("Where do I start?")).toBeInTheDocument();
  expect(dialog.queryByText("Mở nhé.")).not.toBeInTheDocument();
  await act(async () => {
    reply.resolve({
      ...status,
      answer: "Mở nhé.",
      show_projects: false,
      conversation_id: "conversation-1",
    });
  });
  await act(async () => {
    await vi.advanceTimersByTimeAsync(32);
  });
  expect(dialog.getByText("M")).toBeInTheDocument();
  expect(dialog.queryByText("Mở nhé.")).not.toBeInTheDocument();
  await act(async () => {
    await vi.advanceTimersByTimeAsync(1_000);
  });
  expect(dialog.getAllByText("Where do I start?")).toHaveLength(1);
  expect(dialog.getAllByText("Mở nhé.")).toHaveLength(1);
});

it("follows the gradual reveal only while the reader is near the bottom", async () => {
  mocks.reduceMotion = false;
  const reply = Promise.withResolvers<object>();
  mocks.send.mockReturnValue(reply.promise);
  const dialog = await openChat();
  vi.useFakeTimers();
  const log = dialog.getByRole("log");
  let height = 800;
  Object.defineProperties(log, {
    clientHeight: { value: 200 },
    scrollHeight: { get: () => height },
  });
  fireEvent.change(dialog.getByRole("textbox"), {
    target: { value: "Where do I start?" },
  });
  await act(async () => {
    fireEvent.click(dialog.getByRole("button", { name: "Send message" }));
  });
  expect(log.scrollTop).toBe(800);

  log.scrollTop = 150;
  fireEvent.scroll(log);
  height = 900;
  await act(async () => {
    reply.resolve({
      ...status,
      answer: "Open your dashboard. Then select Projects.",
      show_projects: false,
      conversation_id: "conversation-1",
    });
    await vi.advanceTimersByTimeAsync(32);
  });
  expect(log.scrollTop).toBe(150);

  log.scrollTop = 695;
  fireEvent.scroll(log);
  height = 1_000;
  await act(async () => {
    await vi.advanceTimersByTimeAsync(64);
  });
  expect(log.scrollTop).toBe(1_000);

  log.scrollTop = 180;
  fireEvent.scroll(log);
  await act(async () => {
    await vi.advanceTimersByTimeAsync(1_000);
  });
  expect(log.scrollTop).toBe(180);
});

it("shows the validated reply immediately when reduced motion is enabled", async () => {
  const reply = Promise.withResolvers<object>();
  mocks.send.mockReturnValue(reply.promise);
  const dialog = await openChat();
  vi.useFakeTimers();
  fireEvent.change(dialog.getByRole("textbox"), {
    target: { value: "Where do I start?" },
  });
  await act(async () => {
    fireEvent.click(dialog.getByRole("button", { name: "Send message" }));
  });
  await act(async () => {
    reply.resolve({
      ...status,
      answer: "Open your dashboard.",
      show_projects: false,
      conversation_id: "conversation-1",
    });
  });
  expect(dialog.getByText("Open your dashboard.")).toBeInTheDocument();
});

it("sends the complete validated history when a follow-up interrupts the reveal", async () => {
  mocks.reduceMotion = false;
  const answer = "Open your dashboard. Then select Projects.";
  const firstReply = Promise.withResolvers<object>();
  mocks.send
    .mockReturnValueOnce(firstReply.promise)
    .mockResolvedValueOnce({ ...status, answer: "Select Projects." });
  const dialog = await openChat();
  vi.useFakeTimers();
  const composer = dialog.getByRole("textbox");
  fireEvent.change(composer, { target: { value: "Where do I start?" } });
  await act(async () => {
    fireEvent.click(dialog.getByRole("button", { name: "Send message" }));
  });
  await act(async () => {
    firstReply.resolve({
      ...status,
      answer,
      show_projects: false,
      conversation_id: "conversation-1",
    });
  });
  await act(async () => {
    await vi.advanceTimersByTimeAsync(32);
  });
  expect(dialog.queryByText(answer)).not.toBeInTheDocument();

  fireEvent.change(composer, { target: { value: "What next?" } });
  await act(async () => {
    fireEvent.click(dialog.getByRole("button", { name: "Send message" }));
  });
  expect(mocks.send).toHaveBeenLastCalledWith(
    expect.objectContaining({
      message: "What next?",
      history: [{ question: "Where do I start?", answer }],
      conversation_id: "conversation-1",
    }),
  );
  expect(dialog.getByText(answer)).toBeInTheDocument();
});

it.each([
  ["SME", "What repayments are due for my business?"],
  ["INVESTOR", "What repayments have I received?"],
])(
  "shows the %s repayment prompt and sends follow-up context",
  async (role, question) => {
    mocks.role = role;
    const answer = "Open your repayment details to see what is due.";
    mocks.send.mockImplementation(async () => {
      mocks.getStatus.mockResolvedValue({ ...status, remaining_messages: 99 });
      return { ...status, answer, remaining_messages: 99 };
    });
    const dialog = await openChat();
    fireEvent.click(
      dialog.getByRole("checkbox", {
        name: "Share dashboard data with Claude",
      }),
    );
    fireEvent.click(dialog.getByRole("button", { name: question }));
    await act(async () => {
      fireEvent.click(dialog.getByRole("button", { name: "Send message" }));
    });
    await dialog.findByText(answer);
    expect(dialog.getByText(/99 messages left today/)).toBeInTheDocument();

    const followUp = "Where can I see that?";
    fireEvent.change(dialog.getByRole("textbox", { name: "Ask a question" }), {
      target: { value: followUp },
    });
    await act(async () => {
      fireEvent.click(dialog.getByRole("button", { name: "Send message" }));
    });
    expect(mocks.send).toHaveBeenLastCalledWith({
      account_id: "client-1",
      include_dashboard: true,
      message: followUp,
      language: "en",
      history: [{ question, answer }],
    });
  },
);

it("blocks the composer when the account has used its allowance", async () => {
  mocks.getStatus.mockResolvedValue({ ...status, remaining_messages: 0 });
  const dialog = await openChat();
  fireEvent.change(dialog.getByRole("textbox", { name: "Ask a question" }), {
    target: { value: "Hello" },
  });
  expect(dialog.getByRole("button", { name: "Send message" })).toBeDisabled();
  expect(dialog.getByRole("alert")).toHaveTextContent(/reached 100 messages/);
  expect(mocks.send).not.toHaveBeenCalled();
});

it("keeps the chat under the conversation id the first reply issues", async () => {
  mocks.send
    .mockResolvedValueOnce({
      ...status,
      answer: "First answer.",
      conversation_id: "conversation-1",
    })
    .mockResolvedValueOnce({
      ...status,
      answer: "Second answer.",
      conversation_id: "conversation-1",
    });
  const dialog = await openChat();
  expect(
    dialog.getByText(/Chats are saved and may be reviewed by FundLok staff/),
  ).toBeInTheDocument();

  for (const message of ["First question", "Second question"]) {
    fireEvent.change(dialog.getByRole("textbox", { name: "Ask a question" }), {
      target: { value: message },
    });
    await act(async () => {
      fireEvent.click(dialog.getByRole("button", { name: "Send message" }));
    });
  }

  await dialog.findByText("Second answer.");
  expect(mocks.send.mock.calls[0][0]).not.toHaveProperty("conversation_id");
  expect(mocks.send.mock.calls[1][0]).toMatchObject({
    conversation_id: "conversation-1",
    message: "Second question",
  });
});

it("retries a failed first message in the same conversation", async () => {
  mocks.send
    .mockRejectedValueOnce({
      message: "The answer could not be used.",
      code: "CLIENT_ASSISTANT_FAILED",
      conversationId: "conversation-1",
    })
    .mockResolvedValueOnce({
      ...status,
      answer: "Answered.",
      conversation_id: "conversation-1",
    });
  const dialog = await openChat();

  for (const message of ["First try", "Second try"]) {
    fireEvent.change(dialog.getByRole("textbox", { name: "Ask a question" }), {
      target: { value: message },
    });
    await act(async () => {
      fireEvent.click(dialog.getByRole("button", { name: "Send message" }));
    });
  }

  await dialog.findByText("Answered.");
  expect(mocks.send.mock.calls[0][0]).not.toHaveProperty("conversation_id");
  expect(mocks.send.mock.calls[1][0]).toMatchObject({
    conversation_id: "conversation-1",
  });
});

it("starts a new conversation when the saved one is not found", async () => {
  mocks.send
    .mockResolvedValueOnce({
      ...status,
      answer: "First answer.",
      conversation_id: "conversation-1",
    })
    .mockRejectedValueOnce({
      message: "This chat was not found.",
      code: "CLIENT_ASSISTANT_CONVERSATION_NOT_FOUND",
    })
    .mockResolvedValueOnce({
      ...status,
      answer: "Fresh answer.",
      conversation_id: "conversation-2",
    });
  const dialog = await openChat();

  for (const message of ["One", "Two", "Three"]) {
    fireEvent.change(dialog.getByRole("textbox", { name: "Ask a question" }), {
      target: { value: message },
    });
    await act(async () => {
      fireEvent.click(dialog.getByRole("button", { name: "Send message" }));
    });
  }

  await dialog.findByText("Fresh answer.");
  expect(mocks.send.mock.calls[1][0]).toMatchObject({
    conversation_id: "conversation-1",
  });
  expect(mocks.send.mock.calls[2][0]).not.toHaveProperty("conversation_id");
  // The lost chat's turns are not sent as context for the new one.
  expect(mocks.send.mock.calls[2][0].history).toEqual([]);
  expect(dialog.queryByText("First answer.")).not.toBeInTheDocument();
});

it("shows listed projects as a list with a button to Projects", async () => {
  mocks.role = "INVESTOR";
  const answer =
    "The dashboard shows 2 open listings:\n- Test Coffee Co, target 80,000,000 VND\n- Test Ceramics Co, target 40,000,000 VND\nReview each listing before deciding.";
  mocks.send.mockResolvedValue({
    ...status,
    answer,
    show_projects: true,
    conversation_id: "chat-1",
  });
  const dialog = await openChat();
  fireEvent.change(dialog.getByRole("textbox", { name: "Ask a question" }), {
    target: { value: "Any new projects?" },
  });
  await act(async () => {
    fireEvent.click(dialog.getByRole("button", { name: "Send message" }));
  });

  const items = await dialog.findAllByRole("listitem");
  expect(items.map((item) => item.textContent)).toEqual([
    "Test Coffee Co, target 80,000,000 VND",
    "Test Ceramics Co, target 40,000,000 VND",
  ]);
  expect(
    dialog.getByText("Review each listing before deciding."),
  ).toBeInTheDocument();
  const link = dialog.getByRole("link", { name: "View investment projects" });
  expect(link).toHaveAttribute("href", "/dashboard/projects");
  fireEvent.click(link);
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});

it("shows no Projects button when the answer is not about listings", async () => {
  mocks.send.mockResolvedValue({
    ...status,
    answer: "Your project is under review.",
    show_projects: false,
    conversation_id: "chat-1",
  });
  const dialog = await openChat();
  fireEvent.change(dialog.getByRole("textbox", { name: "Ask a question" }), {
    target: { value: "Status?" },
  });
  await act(async () => {
    fireEvent.click(dialog.getByRole("button", { name: "Send message" }));
  });
  await dialog.findByText("Your project is under review.");
  expect(dialog.queryByRole("link")).not.toBeInTheDocument();
});
