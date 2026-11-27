import test from "node:test";
import assert from "node:assert/strict";
import worker from "./index.js";

function env(limiter) {
  return {
    ALLOWED_ORIGIN: "https://research.example",
    OPENAI_API_KEY: "test-key",
    ANALYSIS_RATE_LIMITER: limiter,
  };
}

function chatRequest({ origin = "https://research.example", body = { messages: [{ role: "user", content: "分析 NVDA" }] } } = {}) {
  return new Request("https://worker.example/api/chat", {
    method: "POST",
    headers: { Origin: origin, "CF-Connecting-IP": "203.0.113.8", "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

test("runs a permitted chat through market data and returns linked source annotations", async t => {
  const originalFetch = globalThis.fetch;
  const calls = [];
  const days = Array.from({ length: 60 }, (_, index) => index * 86_400);
  const closes = Array.from({ length: 60 }, (_, index) => 100 + index);
  globalThis.fetch = async (url, options = {}) => {
    calls.push({ url: String(url), options });
    if (String(url).includes("query1.finance.yahoo.com")) {
      return Response.json({ chart: { result: [{
        timestamp: days,
        indicators: { quote: [{ close: closes }] },
      }] } });
    }
    if (String(url) === "https://api.openai.com/v1/responses") {
      const payload = JSON.parse(options.body);
      assert.equal(payload.max_output_tokens, 1200);
      assert.equal(payload.input.at(-1).content, "分析 NVDA");
      const text = "近期資訊見來源。";
      const start = text.indexOf("來源");
      return Response.json({ output: [{
        type: "message",
        content: [{ type: "output_text", text, annotations: [{
          type: "url_citation", start_index: start, end_index: start + 2,
          url: "https://example.com/news", title: "公司公告",
        }] }],
      }] });
    }
    throw new Error(`Unexpected upstream URL: ${url}`);
  };
  t.after(() => { globalThis.fetch = originalFetch; });

  const response = await worker.fetch(chatRequest(), env({ async limit(input) {
    assert.equal(input.key, "203.0.113.8");
    assert.equal(input.delta, 1);
    return { success: true };
  } }));

  assert.equal(response.status, 200);
  assert.equal(response.headers.get("Access-Control-Allow-Origin"), "https://research.example");
  const body = await response.json();
  assert.equal(body.answer, "近期資訊見來源。");
  assert.equal(body.quotes[0].symbol, "NVDA");
  assert.equal(body.quotes[0].close, 159);
  assert.equal(body.segments.find(segment => segment.type === "citation").url, "https://example.com/news");
  assert.equal(calls.length, 2);
});

test("rejects rate-limited requests before contacting upstream services", async t => {
  const originalFetch = globalThis.fetch;
  let fetchCalls = 0;
  globalThis.fetch = async () => { fetchCalls++; throw new Error("Upstream must not run"); };
  t.after(() => { globalThis.fetch = originalFetch; });

  const response = await worker.fetch(chatRequest(), env({ async limit() { return { success: false }; } }));
  assert.equal(response.status, 429);
  assert.equal(response.headers.get("Retry-After"), "60");
  assert.equal(fetchCalls, 0);
});

test("rejects disallowed origins before rate limiting or upstream calls", async () => {
  let limiterCalls = 0;
  const response = await worker.fetch(chatRequest({ origin: "https://attacker.example" }), env({ async limit() {
    limiterCalls++;
    return { success: true };
  } }));
  assert.equal(response.status, 403);
  assert.equal(limiterCalls, 0);
});
