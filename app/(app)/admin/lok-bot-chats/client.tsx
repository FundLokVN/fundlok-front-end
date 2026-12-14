"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { LoaderCircle, MessagesSquare, Search } from "lucide-react";
import { AssistantAnswer } from "@/components/assistant-answer";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useRequireAuth } from "@/hooks/use-authentication";
import { useChatUsers, useUserChats } from "@/hooks/use-admin-client-chats";
import { enumLabel } from "@/lib/enum-labels";
import { formatDateTime } from "@/lib/format-date";
import { useTranslations } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import {
  CHAT_USERS_PAGE_SIZE,
  type ChatConversation,
  type ChatUser,
} from "@/services/admin-client-chats.service";
import { AdminPageLoader } from "../_components/AdminPageLoader";
import { TablePager } from "../_components/TablePager";

// Admin > Lok Bot chats: what SMEs and investors asked Lok Bot and what it
// answered, read-only. SYSTEM_ADMIN only (proxy.ts and the backend enforce it;
// this page only mirrors it). Every fetch is audited by the backend.
export default function AdminLokBotChatsClient() {
  const { user, isLoading } = useRequireAuth();
  const router = useRouter();
  const { t } = useTranslations();
  const isSystemAdmin = !isLoading && user?.role === "SYSTEM_ADMIN";

  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const users = useChatUsers(page, search, isSystemAdmin);

  useEffect(() => {
    if (!isLoading && user && user.role !== "SYSTEM_ADMIN") {
      router.replace("/admin");
    }
  }, [isLoading, user, router]);

  if (!isSystemAdmin || !user) return <AdminPageLoader />;

  function onSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSearch(searchInput.trim());
    setPage(1);
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center gap-3">
        <MessagesSquare aria-hidden className="h-6 w-6 text-primary" />
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            {t("admin.lokBotChats.title")}
          </h1>
          <p className="text-sm text-muted-foreground">
            {t("admin.lokBotChats.subtitle")}
          </p>
        </div>
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
        <section
          aria-label={t("admin.lokBotChats.users")}
          className="flex min-w-0 flex-col rounded-lg border bg-card"
        >
          <form
            role="search"
            onSubmit={onSearch}
            className="flex gap-2 border-b p-3"
          >
            <div className="relative flex-1">
              <Search
                aria-hidden
                className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground"
              />
              <Input
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
                aria-label={t("admin.lokBotChats.search")}
                placeholder={t("admin.lokBotChats.search")}
                maxLength={200}
                className="pl-9"
              />
            </div>
            <Button type="submit" variant="outline">
              {t("admin.lokBotChats.searchButton")}
            </Button>
          </form>

          {users.isLoading ? (
            <Loading />
          ) : users.isError ? (
            <p role="alert" className="p-4 text-sm text-destructive">
              {t("admin.lokBotChats.loadFailed")}
            </p>
          ) : users.data?.items.length ? (
            <ul className="divide-y">
              {users.data.items.map((row) => (
                <li key={row.user_id}>
                  <UserRow
                    row={row}
                    selected={row.user_id === selectedId}
                    onSelect={() => setSelectedId(row.user_id)}
                  />
                </li>
              ))}
            </ul>
          ) : (
            <p className="p-4 text-sm text-muted-foreground">
              {search
                ? t("admin.lokBotChats.noMatches")
                : t("admin.lokBotChats.empty")}
            </p>
          )}

          <TablePager
            page={page}
            pageSize={CHAT_USERS_PAGE_SIZE}
            total={users.data?.total ?? 0}
            unit={t("admin.lokBotChats.usersUnit")}
            isFetching={users.isFetching}
            onPageChange={setPage}
          />
        </section>

        {selectedId ? (
          <ChatHistory
            key={`${user.id}:${selectedId}`}
            reviewerId={user.id}
            userId={selectedId}
          />
        ) : (
          <section
            aria-label={t("admin.lokBotChats.conversations")}
            className="min-w-0 rounded-lg border bg-card"
          >
            <p className="p-6 text-sm text-muted-foreground">
              {t("admin.lokBotChats.pickUser")}
            </p>
          </section>
        )}
      </div>
    </div>
  );
}

function ChatHistory({
  reviewerId,
  userId,
}: {
  reviewerId: string;
  userId: string;
}) {
  const { t } = useTranslations();
  const chats = useUserChats(reviewerId, userId);
  const scrollRef = useRef<HTMLElement>(null);
  const moreRef = useRef<HTMLButtonElement>(null);
  const { fetchNextPage, hasNextPage, isFetching, isFetchNextPageError } =
    chats;

  useEffect(() => {
    const root = scrollRef.current;
    const button = moreRef.current;
    if (
      !root ||
      !button ||
      !hasNextPage ||
      isFetching ||
      isFetchNextPageError ||
      typeof IntersectionObserver === "undefined"
    )
      return;

    let active = true;
    const observer = new IntersectionObserver(
      (entries) => {
        if (active && entries.some((entry) => entry.isIntersecting)) {
          void fetchNextPage({ cancelRefetch: false });
        }
      },
      { root, rootMargin: "0px 0px 96px 0px" },
    );
    observer.observe(button);
    return () => {
      active = false;
      observer.disconnect();
    };
  }, [fetchNextPage, hasNextPage, isFetching, isFetchNextPageError]);

  const account = chats.data?.pages[0]?.user;
  const conversations = new Map<string, ChatConversation>();
  // Activity can move a conversation between pages while an admin is reading.
  for (const { conversations: page } of chats.data?.pages ?? []) {
    for (const conversation of page.items) {
      conversations.set(conversation.id, conversation);
    }
  }

  return (
    <section
      ref={scrollRef}
      aria-label={t("admin.lokBotChats.conversations")}
      tabIndex={account ? 0 : undefined}
      className="max-h-[75dvh] min-w-0 overflow-y-auto overscroll-contain rounded-lg border bg-card"
    >
      {chats.isPending ? (
        <Loading />
      ) : !account ? (
        <p role="alert" className="p-6 text-sm text-destructive">
          {t("admin.lokBotChats.loadFailed")}
        </p>
      ) : (
        <>
          <header className="border-b px-5 py-4">
            <h2 className="text-lg font-semibold">
              {account.full_name || account.email}
            </h2>
            <p className="text-sm text-muted-foreground">
              {account.email}
              {account.role && ` · ${enumLabel(t, "role", account.role)}`}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {t("admin.lokBotChats.redactedNote")}
            </p>
          </header>
          <div className="flex flex-col gap-6 px-5 py-4">
            {Array.from(conversations.values(), (conversation) => (
              <Conversation key={conversation.id} conversation={conversation} />
            ))}
          </div>
          {hasNextPage && (
            <div className="flex flex-col items-center gap-2 border-t p-4 [overflow-anchor:none]">
              {isFetchNextPageError && (
                <p role="alert" className="text-sm text-destructive">
                  {t("admin.lokBotChats.loadOlderFailed")}
                </p>
              )}
              <Button
                ref={moreRef}
                type="button"
                variant="outline"
                disabled={isFetching}
                onClick={() => void fetchNextPage({ cancelRefetch: false })}
              >
                {chats.isFetchingNextPage && (
                  <LoaderCircle aria-hidden className="size-4 animate-spin" />
                )}
                {t(
                  chats.isFetchingNextPage
                    ? "admin.lokBotChats.loadingOlder"
                    : "admin.lokBotChats.loadOlder",
                )}
              </Button>
            </div>
          )}
        </>
      )}
    </section>
  );
}

function Loading() {
  return (
    <div className="flex justify-center p-6">
      <LoaderCircle
        aria-hidden
        className="size-5 animate-spin text-muted-foreground"
      />
    </div>
  );
}

function UserRow({
  row,
  selected,
  onSelect,
}: {
  row: ChatUser;
  selected: boolean;
  onSelect: () => void;
}) {
  const { t, locale } = useTranslations();
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      className={cn(
        "flex w-full flex-col gap-1 px-4 py-3 text-left transition-colors hover:bg-muted/60",
        selected && "bg-primary/10",
      )}
    >
      <span className="flex items-center justify-between gap-2">
        <span className="truncate font-medium text-foreground">
          {row.full_name || row.email}
        </span>
        {row.role && (
          <Badge variant="outline" className="shrink-0">
            {enumLabel(t, "role", row.role)}
          </Badge>
        )}
      </span>
      {row.full_name && (
        <span className="truncate text-xs text-muted-foreground">
          {row.email}
        </span>
      )}
      <span className="text-xs text-muted-foreground">
        {t("admin.lokBotChats.counts")
          .replace("{chats}", String(row.conversation_count))
          .replace("{questions}", String(row.question_count))}{" "}
        · {formatDateTime(row.last_message_at, locale)}
      </span>
    </button>
  );
}

function Conversation({ conversation }: { conversation: ChatConversation }) {
  const { t, locale } = useTranslations();
  const messages = conversation.messages;
  // Answers name their question; anything not named got no answer.
  const answered = new Set(messages.map((message) => message.reply_to));
  return (
    <article
      aria-label={t("admin.lokBotChats.conversationStarted").replace(
        "{time}",
        formatDateTime(conversation.created_at, locale),
      )}
      className="flex flex-col gap-3"
    >
      <p className="text-center text-xs font-medium text-muted-foreground">
        {formatDateTime(conversation.created_at, locale)}
      </p>
      {messages.map((message) => {
        const fromUser = message.role === "user";
        const unanswered = fromUser && !answered.has(message.id);
        return (
          <div
            key={message.id}
            className={cn(
              "flex max-w-[85%] flex-col gap-1",
              fromUser ? "self-end items-end" : "self-start items-start",
            )}
          >
            <div
              className={cn(
                "break-words rounded-2xl px-3 py-2 text-sm",
                fromUser
                  ? "whitespace-pre-wrap bg-primary text-primary-foreground"
                  : "bg-muted text-foreground",
              )}
            >
              <span className="sr-only">
                {fromUser
                  ? t("admin.lokBotChats.user")
                  : t("clientAssistant.title")}{" "}
              </span>
              {fromUser ? (
                message.content
              ) : (
                <AssistantAnswer text={message.content} />
              )}
            </div>
            <p className="text-xs text-muted-foreground">
              {formatDateTime(message.created_at, locale)}
              {fromUser &&
                message.include_dashboard &&
                ` · ${t("admin.lokBotChats.dashboardShared")}`}
              {!fromUser && message.model && ` · ${message.model}`}
            </p>
            {unanswered && (
              <p className="text-xs text-destructive">
                {t("admin.lokBotChats.noAnswer")}
              </p>
            )}
          </div>
        );
      })}
    </article>
  );
}
