"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { usePathname } from "next/navigation";
import {
  useAssistantConversation,
  useAssistantStatus,
  type AttachedAccount,
} from "@/hooks/use-admin-assistant";
import {
  assistantPageFor,
  cardsToOffer,
  MODEL_STORAGE_KEY,
  openPostId,
  pickModel,
} from "@/lib/admin-assistant";
import { useTranslations } from "@/lib/i18n";
import type {
  AssistantLanguage,
  AssistantPage,
  AssistantStatus,
} from "@/services/admin-assistant.service";

/** How a card ended. Only "used" means its action was done from this screen. */
export type ProposalState =
  "used" | "alreadyUsed" | "expired" | "changed" | "refused" | "dismissed";

interface AssistantContextValue {
  open: boolean;
  setOpen: (open: boolean) => void;
  page: AssistantPage;
  language: AssistantLanguage;
  status: AssistantStatus | undefined;
  statusLoading: boolean;
  model: string | null;
  setModel: (model: string) => void;
  conversation: ReturnType<typeof useAssistantConversation>;
  proposalState: Record<string, ProposalState>;
  markProposal: (id: string, state: ProposalState) => void;
  /** The account questions are about, until the admin removes it. */
  account: AttachedAccount | null;
  /** The action cards the backend offers and this build can show. */
  cards: string[] | undefined;
  removeAccount: () => void;
  /** Gives focus back to the button that opened the panel, if it is still there. */
  returnFocus: () => boolean;
}

const AssistantContext = createContext<AssistantContextValue | null>(null);

type AskAboutAccount = (account: AttachedAccount, opener: HTMLElement) => void;

// Apart from the context above, whose value changes with every word of an
// answer: a user panel needs only this function, which never does.
const AskAboutAccountContext = createContext<AskAboutAccount | null>(null);

/**
 * Opens Ask FundLok with one account attached. Null when that is not on offer:
 * the assistant is off for this admin, or the backend is too old for it.
 */
export function useAskAboutAccount() {
  return useContext(AskAboutAccountContext);
}

export function useAssistantContext() {
  const value = useContext(AssistantContext);
  if (!value) {
    throw new Error(
      "useAssistantContext must be used within AssistantProvider",
    );
  }
  return value;
}

// The chosen model lives in localStorage, read through an external store so
// the server render and the first client render agree (no model) and the
// browser's value follows without a set-state-in-effect.
const modelListeners = new Set<() => void>();
function subscribeModel(listener: () => void) {
  modelListeners.add(listener);
  return () => modelListeners.delete(listener);
}
function readModel(): string | null {
  try {
    return window.localStorage.getItem(MODEL_STORAGE_KEY);
  } catch {
    return null;
  }
}
function writeModel(model: string) {
  try {
    window.localStorage.setItem(MODEL_STORAGE_KEY, model);
  } catch {
    // Private mode: the choice lasts until the page reloads.
  }
  modelListeners.forEach((listener) => listener());
}

/**
 * Wraps the admin layout, so the conversation survives moving between screens
 * and a panel on any of them can ask about the account it shows.
 */
export function AssistantProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { locale } = useTranslations();
  const page = assistantPageFor(pathname);
  const language: AssistantLanguage = locale === "en" ? "en" : "vi";
  const [open, setOpen] = useState(false);
  const { data: status, isLoading: statusLoading } = useAssistantStatus(
    page,
    language,
  );
  const remembered = useSyncExternalStore(
    subscribeModel,
    readModel,
    () => null,
  );
  const model = pickModel(status?.models ?? [], remembered);
  const offered = status?.action_cards;
  const cards = useMemo(() => cardsToOffer(offered), [offered]);
  const conversation = useAssistantConversation({
    page,
    language,
    postId: openPostId(pathname),
    cards,
  });
  const [proposalState, setProposalState] = useState<
    Record<string, ProposalState>
  >({});

  const [attached, setAttached] = useState<AttachedAccount | null>(null);
  const opener = useRef<HTMLElement | null>(null);
  const takesAccounts =
    status?.enabled === true && status.account_questions === true;

  const askAboutAccount = useCallback<AskAboutAccount>((account, from) => {
    opener.current = from;
    setAttached(account);
    setOpen(true);
  }, []);
  const removeAccount = useCallback(() => setAttached(null), []);
  const returnFocus = useCallback(() => {
    const from = opener.current;
    opener.current = null;
    if (!from?.isConnected) return false;
    from.focus();
    return true;
  }, []);

  const markProposal = useCallback(
    (id: string, state: ProposalState) =>
      setProposalState((all) => ({ ...all, [id]: state })),
    [],
  );

  return (
    <AssistantContext.Provider
      value={{
        open,
        setOpen,
        page,
        language,
        status,
        statusLoading,
        model,
        setModel: writeModel,
        conversation,
        proposalState,
        markProposal,
        account: takesAccounts ? attached : null,
        cards,
        removeAccount,
        returnFocus,
      }}
    >
      <AskAboutAccountContext.Provider
        value={takesAccounts ? askAboutAccount : null}
      >
        {children}
      </AskAboutAccountContext.Provider>
    </AssistantContext.Provider>
  );
}
