import test from "node:test";
import assert from "node:assert/strict";
import { buildCitationSegments, extractAnswer } from "./citations.mjs";

test("extracts source annotations and offsets citations across text parts", () => {
  const result = extractAnswer({ output: [{
    type: "message",
    content: [
      { type: "output_text", text: "第一段。" },
      { type: "output_text", text: "第二段引用來源。", annotations: [{
        type: "url_citation", start_index: 4, end_index: 8,
        url: "https://example.com/article", title: "新聞來源",
      }] },
    ],
  }] });
  assert.equal(result.answer, "第一段。\n第二段引用來源。");
  assert.deepEqual(result.citations, [{
    title: "新聞來源", url: "https://example.com/article", start_index: 9, end_index: 13,
  }]);
});

test("turns valid annotation ranges into clickable citation segments", () => {
  const text = "市場消息見來源，請核對。";
  const start = text.indexOf("來源");
  const segments = buildCitationSegments(text, [{
    title: "新聞標題", url: "https://example.com/news", start_index: start, end_index: start + 2,
  }]);
  assert.deepEqual(segments, [
    { type: "text", text: "市場消息見" },
    { type: "citation", text: "來源", title: "新聞標題", url: "https://example.com/news" },
    { type: "text", text: "，請核對。" },
  ]);
});

test("ignores unsafe URLs, invalid ranges, and overlapping annotations", () => {
  const text = "文字一二三四五";
  const segments = buildCitationSegments(text, [
    { url: "javascript:alert(1)", start_index: 0, end_index: 2 },
    { url: "https://example.com/a", start_index: 0, end_index: 3 },
    { url: "https://example.com/b", start_index: 2, end_index: 5 },
  ]);
  assert.deepEqual(segments, [
    { type: "citation", text: "文字一", title: "查看來源", url: "https://example.com/a" },
    { type: "text", text: "二三四五" },
  ]);
});
