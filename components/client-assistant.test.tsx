import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import { ClientAssistant } from "./client-assistant";

const mocks = vi.hoisted(() => ({
  role: "SME",
  getStatus: vi.fn(),
  send: vi.fn(),
}));

vi.mock("@/hooks/use-authentication", () => ({
  useCurrentUser: () => ({ data: { id: "client-1", role: mocks.role } }),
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
  mocks.getStatus.mockResolvedValue(status);
});

function renderChat() {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <ClientAssistant />
    </QueryClientProvider>,
  );
}

async function openChat() {
  renderChat();
  fireEvent.click(await screen.findByRole("button", { name: "Ask FundLok" }));
  return within(screen.getByRole("dialog"));
}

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
