import { beforeEach, describe, expect, it, vi } from "vitest";

import { adminBlogService } from "@/services/admin-blog.service";
import { adminEmailService } from "@/services/admin-email.service";
import { adminService } from "@/services/admin.service";

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), patch: vi.fn() }));
vi.mock("@/lib/api-client", () => ({ apiClient: api }));

const CARD = "0c5e0b52-8b0e-4e55-9c3e-0d9a2f1c7b11";
const naming = { headers: { "X-Assistant-Proposal": CARD } };

beforeEach(() => vi.clearAllMocks());

describe("the requests an Ask FundLok card confirms", () => {
  it.each([
    [
      "log a call",
      (card?: string) =>
        adminService.logUserCall(
          "u-1",
          { outcome: "CALL_BACK", note: null },
          card,
        ),
      { outcome: "CALL_BACK", note: null },
    ],
    [
      "publish",
      (card?: string) => adminBlogService.publish("p-1", 4, card),
      { version: 4 },
    ],
    [
      "unpublish",
      (card?: string) => adminBlogService.unpublish("p-1", 4, card),
      { version: 4 },
    ],
  ])("%s: name the card in a header, and never otherwise", (_, send, body) => {
    void send(CARD);
    void send();
    const url = expect.stringContaining("-1/");
    expect(api.post.mock.calls).toEqual([
      [url, body, naming],
      [url, body, undefined],
    ]);
  });
});

it("filters recipients by names to check, only when asked to", () => {
  void adminEmailService.listRecipients({ nameCheck: "ANY" });
  void adminEmailService.listRecipients({ role: "SME" });
  const [checked, plain] = api.get.mock.calls.map(([, config]) => config);
  expect(checked.params.name_check).toBe("ANY");
  expect(plain.params.name_check).toBeUndefined();
});
