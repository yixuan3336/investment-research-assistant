export function extractAnswer(result) {
  let answer = "";
  const citations = [];
  const parts = (result?.output || [])
    .filter(item => item.type === "message")
    .flatMap(item => item.content || [])
    .filter(part => part.type === "output_text" && typeof part.text === "string");

  for (const part of parts) {
    const separator = answer ? "\n" : "";
    const offset = answer.length + separator.length;
    answer += separator + part.text;
    for (const annotation of part.annotations || []) {
      const citation = annotation.url_citation || annotation;
      if (annotation.type !== "url_citation" || typeof citation.url !== "string") continue;
      let url;
      try { url = new URL(citation.url); } catch { continue; }
      if (url.protocol !== "https:") continue;

      citations.push({
        title: typeof citation.title === "string" ? citation.title.slice(0, 240) : url.hostname,
        url: url.href,
        start_index: Number.isInteger(citation.start_index) ? offset + citation.start_index : null,
        end_index: Number.isInteger(citation.end_index) ? offset + citation.end_index : null,
      });
    }
  }

  return { answer, citations };
}

export function buildCitationSegments(answer, citations = []) {
  const ordered = citations
    .filter(citation => {
      try {
        return new URL(citation.url).protocol === "https:"
          && Number.isInteger(citation.start_index)
          && Number.isInteger(citation.end_index)
          && citation.start_index >= 0
          && citation.end_index > citation.start_index
          && citation.end_index <= answer.length;
      } catch { return false; }
    })
    .sort((a, b) => a.start_index - b.start_index || a.end_index - b.end_index);

  const segments = [];
  let cursor = 0;
  for (const citation of ordered) {
    if (citation.start_index < cursor) continue;
    if (citation.start_index > cursor) segments.push({ type: "text", text: answer.slice(cursor, citation.start_index) });
    segments.push({
      type: "citation",
      text: answer.slice(citation.start_index, citation.end_index),
      title: citation.title || "查看來源",
      url: citation.url,
    });
    cursor = citation.end_index;
  }
  if (cursor < answer.length) segments.push({ type: "text", text: answer.slice(cursor) });
  return segments.length ? segments : [{ type: "text", text: answer }];
}
