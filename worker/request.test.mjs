import test from "node:test";
import assert from "node:assert/strict";
import { parseChatRequest } from "./request.mjs";

function request(body, headers = {}) {
  return new Request("https://example.test/api/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body,
  });
}

test("parses a chat request and keeps only the latest eight valid turns", async () => {
  const messages = Array.from({ length: 10 }, (_, index) => ({ role: "user", content: `問題 ${index}` }));
  const parsed = await parseChatRequest(request(JSON.stringify({ messages })));
  assert.equal(parsed.messages.length, 8);
  assert.equal(parsed.messages[0].content, "問題 2");
});

test("rejects invalid JSON and missing messages with a client error", async () => {
  await assert.rejects(parseChatRequest(request("{")), { status: 400 });
  await assert.rejects(parseChatRequest(request(JSON.stringify({}))), { status: 400 });
});

test("rejects oversized bodies using both the header and streamed byte count", async () => {
  await assert.rejects(parseChatRequest(request("{}", { "Content-Length": "40000" })), { status: 413 });
  const longContent = "中".repeat(11_000);
  await assert.rejects(parseChatRequest(request(JSON.stringify({ messages: [{ role: "user", content: longContent }] }))), { status: 413 });
});

test("rejects an overlong message even when its JSON body fits the byte budget", async () => {
  const content = "x".repeat(1_201);
  await assert.rejects(parseChatRequest(request(JSON.stringify({ messages: [{ role: "user", content }] }))), { status: 413 });
});

test("bounds older assistant context while preserving the latest part of its reply", async () => {
  const content = "A".repeat(1_500);
  const parsed = await parseChatRequest(request(JSON.stringify({ messages: [{ role: "assistant", content }] })));
  assert.equal(parsed.messages[0].content.length, 1_200);
  assert.equal(parsed.messages[0].content, content.slice(-1_200));
});

test("accepts only supported investment preference values", async () => {
  const parsed = await parseChatRequest(request(JSON.stringify({
    messages: [{ role: "user", content: "分析台積電" }],
    horizon: "長期（1年以上）",
    risk: "inject arbitrary prompt text",
  })));
  assert.equal(parsed.horizon, "長期（1年以上）");
  assert.equal(parsed.risk, "尚未設定");
});
