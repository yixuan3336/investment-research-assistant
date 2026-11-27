export const MAX_REQUEST_BYTES = 32 * 1024;
export const MAX_MESSAGES = 8;
export const MAX_MESSAGE_CHARS = 1_200;
const horizons = new Set(["尚未設定", "短線（數日到數週）", "波段（數週到數月）", "長期（1年以上）"]);
const riskLevels = new Set(["尚未設定", "保守", "中等", "積極"]);

export async function parseChatRequest(request) {
  const contentLength = Number(request.headers.get("Content-Length"));
  if (Number.isFinite(contentLength) && contentLength > MAX_REQUEST_BYTES) {
    throw Object.assign(new Error("請求內容過大，請縮短訊息後重試。"), { status: 413 });
  }

  if (!request.body) throw Object.assign(new Error("請提供有效的 JSON 請求。"), { status: 400 });

  const reader = request.body.getReader();
  const chunks = [];
  let size = 0;
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_REQUEST_BYTES) {
      await reader.cancel();
      throw Object.assign(new Error("請求內容過大，請縮短訊息後重試。"), { status: 413 });
    }
    chunks.push(value);
  }

  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }

  let body;
  try {
    body = JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    throw Object.assign(new Error("請提供有效的 JSON 請求。"), { status: 400 });
  }

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw Object.assign(new Error("請提供有效的 JSON 請求。"), { status: 400 });
  }
  if (!Array.isArray(body.messages)) {
    throw Object.assign(new Error("請提供對話訊息。"), { status: 400 });
  }

  const messages = body.messages
    .filter(message => ["user", "assistant"].includes(message?.role) && typeof message.content === "string")
    .slice(-MAX_MESSAGES)
    .map(message => message.role === "assistant"
      ? { ...message, content: message.content.slice(-MAX_MESSAGE_CHARS) }
      : message);
  if (messages.some(message => message.role === "user" && message.content.length > MAX_MESSAGE_CHARS)) {
    throw Object.assign(new Error(`單則訊息請控制在 ${MAX_MESSAGE_CHARS} 字以內。`), { status: 413 });
  }
  return {
    ...body,
    messages,
    horizon: horizons.has(body.horizon) ? body.horizon : "尚未設定",
    risk: riskLevels.has(body.risk) ? body.risk : "尚未設定",
  };
}
