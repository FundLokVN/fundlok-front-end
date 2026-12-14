import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import AdminLokBotChatsClient from "./client";

const mocks = vi.hoisted(() => ({
  role: "SYSTEM_ADMIN",
  replace: vi.fn(),
  listUsers: vi.fn(),
  userChats: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: mocks.replace }),
}));
vi.mock("@/hooks/use-authentication", () => ({
  useRequireAuth: () => ({
    user: { id: "admin-1", role: mocks.role },
    isLoading: false,
  }),
}));
vi.mock("@/services/admin-client-chats.service", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("@/services/admin-client-chats.service")
  >()),
  adminClientChatsService: {
    listUsers: mocks.listUsers,
    userChats: mocks.userChats,
  },
}));
vi.mock("@/lib/i18n", async () => {
  const { testTranslator } = await import("@/lib/i18n/test-translator");
  return { useTranslations: () => ({ t: testTranslator("en"), locale: "en" }) };
});

const sme = {
  user_id: "user-1",
  full_name: "Lan Tran",
  email: "lan@example.com",
  role: "SME",
  conversation_count: 2,
  question_count: 3,
  last_message_at: "2026-12-10T03:00:00Z",
};
const page = <T,>(items: T[]) => ({
  items,
  total: items.length,
  page: 1,
  page_size: 20,
  total_pages: 1,
});

const investor = {
  ...sme,
  user_id: "user-2",
  full_name: "Minh Nguyen",
  email: "minh@example.com",
  role: "INVESTOR",
};

function conversation(id: string, content: string) {
  return {
    id,
    created_at: sme.last_message_at,
    last_message_at: sme.last_message_at,
    messages: [
      {
        id: `message-${id}`,
        reply_to: null,
        role: "user",
        content,
        include_dashboard: false,
        language: "en",
        model: null,
        created_at: sme.last_message_at,
      },
    ],
  };
}

function history(
  user: typeof sme,
  items: ReturnType<typeof conversation>[],
  current = 1,
  total = 1,
) {
  return {
    user,
    conversations: { ...page(items), page: current, total_pages: total },
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.role = "SYSTEM_ADMIN";
  mocks.listUsers.mockResolvedValue(page([sme]));
  mocks.userChats.mockResolvedValue({
    user: sme,
    conversations: page([
      {
        id: "c-2",
        created_at: "2026-12-10T02:59:00Z",
        last_message_at: "2026-12-10T03:00:00Z",
        messages: [
          {
            id: "m-1",
            reply_to: null,
            role: "user",
            content: "What is due today?",
            include_dashboard: true,
            language: "en",
            model: null,
            created_at: "2026-12-10T02:59:00Z",
          },
          {
            id: "m-2",
            reply_to: "m-1",
            role: "assistant",
            content: "Open your repayment details.",
            include_dashboard: true,
            language: "en",
            model: "claude-haiku-5-5",
            created_at: "2026-12-10T03:00:00Z",
          },
          {
            id: "m-3",
            reply_to: null,
            role: "user",
            content: "And tomorrow?",
            include_dashboard: false,
            language: "en",
            model: null,
            created_at: "2026-12-10T03:00:30Z",
          },
        ],
      },
    ]),
  });
});

afterEach(() => vi.unstubAllGlobals());

function renderPage() {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <AdminLokBotChatsClient />
    </QueryClientProvider>,
  );
}

it("lists users and shows a picked user's chat as bubbles with times", async () => {
  renderPage();
  const users = screen.getByRole("region", { name: "Users who have chatted" });
  const row = await within(users).findByRole("button", { name: /Lan Tran/ });
  expect(row).toHaveTextContent("2 chats · 3 questions");
  expect(mocks.userChats).not.toHaveBeenCalled();

  await act(async () => {
    fireEvent.click(row);
  });

  const chats = screen.getByRole("region", { name: "Conversations" });
  expect(await within(chats).findByText("What is due today?")).toBeVisible();
  expect(within(chats).getByText("Open your repayment details.")).toBeVisible();
  expect(within(chats).getByText(/12\/10\/2026 10:00 · claude-haiku-5-5/));
  expect(within(chats).getByText(/Dashboard data shared/)).toBeVisible();
  // The last question got no answer.
  expect(within(chats).getAllByText("No answer was delivered.")).toHaveLength(
    1,
  );
  expect(mocks.userChats).toHaveBeenCalledWith(
    "user-1",
    1,
    expect.any(AbortSignal),
  );
  expect(row).toHaveAttribute("aria-pressed", "true");
});

it("loads and appends older conversations once when the history reaches its end", async () => {
  let onIntersection!: IntersectionObserverCallback;
  const observer = { observe: vi.fn(), disconnect: vi.fn() };
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      constructor(callback: IntersectionObserverCallback) {
        onIntersection = callback;
        return observer;
      }
    },
  );
  const recent = conversation("recent", "Newest conversation");
  const older = Promise.withResolvers<ReturnType<typeof history>>();
  mocks.userChats
    .mockResolvedValueOnce(history(sme, [recent], 1, 2))
    .mockReturnValueOnce(older.promise);
  renderPage();
  fireEvent.click(await screen.findByRole("button", { name: /Lan Tran/ }));
  await screen.findByText("Newest conversation");
  expect(mocks.userChats).toHaveBeenCalledTimes(1);

  const button = screen.getByRole("button", { name: "Load older chats" });
  expect(observer.observe).toHaveBeenCalledWith(button);
  const intersection = { isIntersecting: true } as IntersectionObserverEntry;
  await act(async () => {
    onIntersection([intersection], observer as unknown as IntersectionObserver);
    onIntersection([intersection], observer as unknown as IntersectionObserver);
  });
  expect(mocks.userChats).toHaveBeenCalledTimes(2);
  expect(mocks.userChats).toHaveBeenLastCalledWith(
    "user-1",
    2,
    expect.any(AbortSignal),
  );
  expect(screen.getByText("Newest conversation")).toBeVisible();

  older.resolve(
    history(sme, [recent, conversation("older", "Older conversation")], 2, 2),
  );
  expect(await screen.findByText("Older conversation")).toBeVisible();
  expect(screen.getAllByText("Newest conversation")).toHaveLength(1);
  expect(
    screen.queryByRole("button", { name: "Load older chats" }),
  ).not.toBeInTheDocument();
});

it("keeps loaded chats and retries manually when loading an older page fails", async () => {
  vi.stubGlobal("IntersectionObserver", undefined);
  mocks.userChats
    .mockResolvedValueOnce(
      history(sme, [conversation("recent", "Newest conversation")], 1, 2),
    )
    .mockRejectedValueOnce(new Error("Network error"))
    .mockResolvedValueOnce(
      history(sme, [conversation("older", "Older conversation")], 2, 2),
    );
  renderPage();
  fireEvent.click(await screen.findByRole("button", { name: /Lan Tran/ }));
  fireEvent.click(
    await screen.findByRole("button", { name: "Load older chats" }),
  );
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Couldn’t load older chats",
  );
  expect(screen.getByText("Newest conversation")).toBeVisible();
  expect(mocks.userChats).toHaveBeenCalledTimes(2);

  fireEvent.click(screen.getByRole("button", { name: "Load older chats" }));
  expect(await screen.findByText("Older conversation")).toBeVisible();
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});

it("cancels an older-page request when switching to another user", async () => {
  vi.stubGlobal("IntersectionObserver", undefined);
  mocks.listUsers.mockResolvedValue(page([sme, investor]));
  const older = Promise.withResolvers<ReturnType<typeof history>>();
  mocks.userChats
    .mockResolvedValueOnce(
      history(sme, [conversation("recent", "Newest conversation")], 1, 2),
    )
    .mockReturnValueOnce(older.promise)
    .mockResolvedValueOnce(
      history(investor, [conversation("other", "Other user’s conversation")]),
    );
  renderPage();
  fireEvent.click(await screen.findByRole("button", { name: /Lan Tran/ }));
  fireEvent.click(
    await screen.findByRole("button", { name: "Load older chats" }),
  );
  const signal = mocks.userChats.mock.calls[1][2] as AbortSignal;

  fireEvent.click(screen.getByRole("button", { name: /Minh Nguyen/ }));
  expect(await screen.findByText("Other user’s conversation")).toBeVisible();
  expect(signal.aborted).toBe(true);
  await act(async () => {
    older.resolve(
      history(sme, [conversation("older", "Older conversation")], 2, 2),
    );
  });
  expect(screen.queryByText("Newest conversation")).not.toBeInTheDocument();
  expect(screen.queryByText("Older conversation")).not.toBeInTheDocument();
});

it("searches only when submitted", async () => {
  renderPage();
  await screen.findByRole("button", { name: /Lan Tran/ });
  fireEvent.change(
    screen.getByRole("textbox", { name: "Search by name or email" }),
    {
      target: { value: " lan " },
    },
  );
  expect(mocks.listUsers).toHaveBeenCalledTimes(1);
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Search" }));
  });
  expect(mocks.listUsers).toHaveBeenLastCalledWith({ page: 1, search: "lan" });
});

it("sends a regular admin back to the admin overview", () => {
  mocks.role = "ADMIN";
  renderPage();
  expect(mocks.replace).toHaveBeenCalledWith("/admin");
  expect(mocks.listUsers).not.toHaveBeenCalled();
});
