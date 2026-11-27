import test from "node:test";
import assert from "node:assert/strict";
import { detectSymbols, detectSymbolsFromMessages } from "./symbols.mjs";

test("recognizes Taiwanese company names, ticker aliases, and lowercase US tickers", () => {
  assert.deepEqual(detectSymbols("分析台積電和 0050，再看看 nvda"), ["2330.TW", "0050.TW", "NVDA"]);
});

test("recognizes exchange suffixes and explicit unknown dollar tickers", () => {
  assert.deepEqual(detectSymbols("2330.TW、8105.TWO 和 $XYZ"), ["2330.TW", "8105.TWO", "XYZ"]);
});

test("does not treat ordinary English words or years as symbols", () => {
  assert.deepEqual(detectSymbols("What are the risks of a long term investment in 2026?"), []);
});

test("uses only user turns to retain the ticker in a follow-up question", () => {
  assert.deepEqual(detectSymbolsFromMessages([
    { role: "user", content: "NVDA 最近趨勢如何？" },
    { role: "assistant", content: "AAPL 也值得追蹤。" },
    { role: "user", content: "那風險呢？" },
  ]), ["NVDA"]);
});

test("ignores malformed message collections and caps market lookups at four symbols", () => {
  assert.deepEqual(detectSymbolsFromMessages(null), []);
  assert.deepEqual(detectSymbols("AAPL NVDA TSLA MSFT AMZN"), ["AAPL", "NVDA", "TSLA", "MSFT"]);
});
