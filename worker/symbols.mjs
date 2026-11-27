const aliases = {
  "台積電": "2330.TW", "台灣積體電路": "2330.TW", "2330": "2330.TW",
  "鴻海": "2317.TW", "2317": "2317.TW", "富士康": "2317.TW",
  "聯發科": "2454.TW", "2454": "2454.TW", "台達電": "2308.TW", "2308": "2308.TW",
  "0050": "0050.TW", "006208": "006208.TW", "長榮": "2603.TW", "2603": "2603.TW",
  "廣達": "2382.TW", "2382": "2382.TW", "國泰金": "2882.TW", "2882": "2882.TW",
  "中華電": "2412.TW", "2412": "2412.TW", "元大金": "2885.TW", "2885": "2885.TW",
  "AAPL": "AAPL", "APPLE": "AAPL", "NVDA": "NVDA", "NVIDIA": "NVDA",
  "TSLA": "TSLA", "MSFT": "MSFT", "GOOGL": "GOOGL", "GOOG": "GOOGL",
  "AMZN": "AMZN", "META": "META", "TSM": "TSM", "AMD": "AMD", "INTC": "INTC",
  "ORCL": "ORCL", "NFLX": "NFLX", "COST": "COST", "JPM": "JPM", "AVGO": "AVGO",
};

const aliasNames = Object.keys(aliases).sort((a, b) => b.length - a.length);
const explicitTicker = /\$([A-Z][A-Z0-9]*(?:\.[A-Z])?)/g;
const numericTicker = /(?<![A-Z0-9])\d{4,6}(?:\.(?:TW|TWO))?(?![A-Z0-9])/g;

export function detectSymbols(text) {
  if (typeof text !== "string" || !text.trim()) return [];

  const upper = text.toUpperCase();
  const found = [];
  const add = (index, symbol) => found.push({ index, symbol });
  for (const name of aliasNames) {
    const isAscii = /^[A-Z0-9]+$/.test(name);
    const pattern = isAscii
      ? new RegExp(`(^|[^A-Z0-9])${name}([^A-Z0-9]|$)`, "i")
      : null;
    const match = pattern?.exec(text);
    const index = match ? match.index + match[0].indexOf(name) : pattern ? -1 : text.indexOf(name);
    if (index >= 0) add(index, aliases[name]);
  }

  for (const match of upper.matchAll(explicitTicker)) add(match.index, match[1]);
  for (const match of upper.matchAll(numericTicker)) {
    const ticker = match[0];
    if (/^(19|20)\d{2}$/.test(ticker)) continue;
    add(match.index, ticker.includes(".") ? ticker : `${ticker}.TW`);
  }

  return [...new Set(found.sort((a, b) => a.index - b.index).map(item => item.symbol))].slice(0, 4);
}

export function detectSymbolsFromMessages(messages) {
  if (!Array.isArray(messages)) return [];
  const userText = messages
    .filter(message => message?.role === "user" && typeof message.content === "string")
    .map(message => message.content)
    .join(" ");
  return detectSymbols(userText);
}
