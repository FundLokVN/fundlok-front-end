// @vitest-environment node

import { afterEach, expect, it, vi } from "vitest";
import { clientAssistantService } from "./client-assistant.service";

const message = {
  account_id: "client-1",
  message: "Where do I start?",
  language: "en",
  include_dashboard: false,
  history: [],
} as const;

function mockStream() {
  const stream = new TransformStream<Uint8Array, Uint8Array>();
  const writer = stream.writable.getWriter();
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue(
      new Response(stream.readable, {
        headers: { "Content-Type": "text/event-stream" },
      }),
    ),
  );
  return {
    write: (chunk: string) => writer.write(new TextEncoder().encode(chunk)),
    close: () => writer.close(),
  };
}

afterEach(() => vi.unstubAllGlobals());

it("uses the final reply even when text and final frames arrive together", async () => {
  const stream = mockStream();
  const reply = clientAssistantService.send({ ...message, history: [] });
  const final = {
    answer: "Mở bảng điều khiển.",
    conversation_id: "chat-1",
    remaining_messages: 99,
    resets_at: "2026-12-15T00:00:00+07:00",
    show_projects: false,
  };
  await stream.write(
    'event: text\r\ndata: {"delta":"Earlier text."}\r\n\r\nevent: fi',
  );
  await stream.write(`nal\r\ndata: ${JSON.stringify(final)}\r\n\r\n`);
  await stream.close();
  await expect(reply).resolves.toEqual(final);
});

it("preserves the accepted conversation if the stream ends early", async () => {
  const stream = mockStream();
  const reply = clientAssistantService.send({ ...message, history: [] });
  const assertion = expect(reply).rejects.toMatchObject({
    conversationId: "chat-1",
  });
  await stream.write('event: accepted\ndata: {"conversation_id":"chat-1"}\n\n');
  await stream.write('event: text\ndata: {"delta":"No final reply"}\n\n');
  await stream.close();
  await assertion;
});
