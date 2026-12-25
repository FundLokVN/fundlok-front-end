import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { accountReference } from "@/lib/admin-assistant";
import { testTranslator } from "@/lib/i18n/test-translator";
import type {
  AssistantEvent,
  AssistantMessageRequest,
  AssistantStatus,
} from "@/services/admin-assistant.service";
import { AdminAssistant } from "./AdminAssistant";
import { AskAboutAccountButton } from "./AskAboutAccountButton";
import { AssistantProvider } from "./AssistantContext";

const mocks = vi.hoisted(() => ({
  status: vi.fn(),
  sendMessage: vi.fn(),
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
  usePathname: () => "/admin/users",
  useRouter: () => ({ push: vi.fn() }),
}));
vi.mock("@/hooks/use-authentication", () => ({
  useCurrentUser: () => ({ data: { id: "admin-1" } }),
}));
vi.mock("@/services/admin-assistant.service", () => ({
  ASSISTANT_MESSAGE_MAX: 2000,
  adminAssistantService: {
    status: mocks.status,
    sendMessage: mocks.sendMessage,
  },
}));

const t = testTranslator("en");
const NAME = "Trần Thị Bưởi";
const ID = "6d348015-7d50-419b-9fd3-1dea72b65f37";
const EMAIL = "buoi.tran@example.com";
const investor = { id: ID, name: NAME, email: EMAIL, role: "INVESTOR" };
const askLabel = t("admin.assistant.account.ask");
const canInvest = t("admin.assistant.account.questions.invest");

const status: AssistantStatus = {
  enabled: true,
  suggestions: ["A question about this page"],
  models: [],
  budget: null,
  account_questions: true,
};

const answer = (text: string) =>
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
      budget: null,
    },
  }) as unknown as AssistantEvent;

const sent = () =>
  mocks.sendMessage.mock.calls.map(
    ([payload]) => payload as AssistantMessageRequest,
  );

function open(account: Parameters<typeof AskAboutAccountButton>[0]["account"]) {
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <AssistantProvider>
        <AdminAssistant />
        <AskAboutAccountButton account={account} />
      </AssistantProvider>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.status.mockResolvedValue(status);
  mocks.sendMessage.mockImplementation(
    async (
      _payload: AssistantMessageRequest,
      onEvent: (event: AssistantEvent) => void,
    ) => onEvent(answer("The ID check is waiting for review.")),
  );
});

describe("asking about one account", () => {
  it("sends the account's id and never its name, until the chip is removed", async () => {
    const user = userEvent.setup();
    open(investor);
    await user.click(await screen.findByRole("button", { name: askLabel }));

    // The chip names the person here, and says what Claude sees instead.
    expect(screen.getByText(NAME)).toBeVisible();
    expect(screen.getByText(accountReference(ID))).toBeVisible();
    // Questions about this person replace the page's.
    expect(screen.queryByText("A question about this page")).toBeNull();
    await user.click(screen.getByRole("button", { name: canInvest }));
    await screen.findByText("The ID check is waiting for review.");

    // A follow-up is still about them.
    const box = screen.getByRole("textbox");
    await user.type(box, "And their bank account?{Enter}");
    await waitFor(() => expect(sent()).toHaveLength(2));

    await user.click(
      screen.getByRole("button", {
        name: t("admin.assistant.account.remove", { name: NAME }),
      }),
    );
    await user.type(box, "How many investors are there?{Enter}");
    await waitFor(() => expect(sent()).toHaveLength(3));

    expect(sent().map((payload) => payload.account_id)).toEqual([
      ID,
      ID,
      undefined,
    ]);
    expect(sent()[2]).not.toHaveProperty("account_id");
    expect(JSON.stringify(sent())).not.toContain(NAME);
    expect(JSON.stringify(sent())).not.toContain(EMAIL);
    // Both questions still show who they were about.
    expect(screen.getAllByText(NAME)).toHaveLength(2);
  });

  it("starts a new conversation without the account", async () => {
    const user = userEvent.setup();
    open(investor);
    await user.click(await screen.findByRole("button", { name: askLabel }));
    await user.click(screen.getByRole("button", { name: canInvest }));
    await screen.findByText("The ID check is waiting for review.");
    await user.click(
      screen.getByRole("button", { name: t("admin.assistant.newChat") }),
    );
    expect(screen.queryByText(NAME)).toBeNull();
    expect(screen.getByText("A question about this page")).toBeVisible();
  });

  it("asks a business about its application, and anyone else only what is missing", async () => {
    const user = userEvent.setup();
    const { unmount } = open({ ...investor, role: "SME" });
    await user.click(await screen.findByRole("button", { name: askLabel }));
    expect(
      screen.getByText(t("admin.assistant.account.questions.apply")),
    ).toBeVisible();
    expect(screen.queryByText(canInvest)).toBeNull();
    unmount();

    open({ ...investor, role: null });
    await user.click(await screen.findByRole("button", { name: askLabel }));
    expect(
      screen.getByText(t("admin.assistant.account.questions.missing")),
    ).toBeVisible();
    expect(
      screen.queryByText(t("admin.assistant.account.questions.apply")),
    ).toBeNull();
  });

  it("gives focus back to the button that opened it", async () => {
    const user = userEvent.setup();
    open(investor);
    const ask = await screen.findByRole("button", { name: askLabel });
    await user.click(ask);
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await waitFor(() => expect(ask).toHaveFocus());
  });

  it("is not offered by an older backend, which would refuse the id", async () => {
    mocks.status.mockResolvedValue({ ...status, account_questions: undefined });
    open(investor);
    await screen.findByRole("button", { name: t("admin.assistant.open") });
    expect(screen.queryByRole("button", { name: askLabel })).toBeNull();
  });

  it("is not offered to an admin the assistant is off for", async () => {
    mocks.status.mockResolvedValue({ ...status, enabled: false });
    open(investor);
    await act(async () => {
      await mocks.status.mock.results[0]?.value;
    });
    expect(screen.queryByRole("button")).toBeNull();
  });
});
