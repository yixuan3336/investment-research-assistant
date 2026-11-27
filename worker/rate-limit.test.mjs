import test from "node:test";
import assert from "node:assert/strict";
import { allowRequest } from "./rate-limit.mjs";

test("uses the Cloudflare binding with a per-client key", async () => {
  const calls = [];
  const env = { ANALYSIS_RATE_LIMITER: { async limit(input) { calls.push(input); return { success: true }; } } };
  assert.equal(await allowRequest(env, "203.0.113.1"), true);
  assert.deepEqual(calls, [{ key: "203.0.113.1", delta: 1 }]);
});

test("reports a rejected rate limit without allowing an upstream request", async () => {
  const env = { ANALYSIS_RATE_LIMITER: { async limit() { return { success: false }; } } };
  assert.equal(await allowRequest(env, "203.0.113.2"), false);
});

test("fails closed when the binding is missing or unavailable", async () => {
  await assert.rejects(allowRequest({}, "203.0.113.3"), /not configured/);
  const env = { ANALYSIS_RATE_LIMITER: { async limit() { throw new Error("unavailable"); } } };
  await assert.rejects(allowRequest(env, "203.0.113.3"), /unavailable/);
});
