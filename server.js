const http = require("node:http");
const fs = require("node:fs/promises");
const path = require("node:path");

const PORT = Number(process.env.PORT) || 8080;
const BNA_URL = "https://bna.com.ar/Cotizador/HistoricoPrincipales";
const EURO_ID = 12;
const CACHE_MS = 60 * 1000;
const MAX_LOOKBACK_DAYS = 10;

const STATIC = {
  "/": { path: "index.html", type: "text/html; charset=utf-8" },
  "/index.html": { path: "index.html", type: "text/html; charset=utf-8" },
  "/sw.js": { path: "sw.js", type: "text/javascript; charset=utf-8" },
  "/manifest.webmanifest": { path: "manifest.webmanifest", type: "application/manifest+json; charset=utf-8" },
  "/icons/icon-192.png": { path: "icons/icon-192.png", type: "image/png" },
  "/icons/icon-512.png": { path: "icons/icon-512.png", type: "image/png" },
  "/icons/icon-maskable-512.png": { path: "icons/icon-maskable-512.png", type: "image/png" },
  "/icons/apple-touch-icon.png": { path: "icons/apple-touch-icon.png", type: "image/png" },
  "/icons/favicon-32.png": { path: "icons/favicon-32.png", type: "image/png" }
};

let cache = { at: 0, data: null };

function arDate(offsetDays) {
  const d = new Date(Date.now() - offsetDays * 86400000);
  return new Intl.DateTimeFormat("es-AR", {
    timeZone: "America/Argentina/Buenos_Aires",
    day: "2-digit",
    month: "2-digit",
    year: "numeric"
  }).format(d);
}

function parseNumber(s) {
  return Number(s.replace(/\./g, "").replace(",", "."));
}

function parseTable(html) {
  const body = html.match(/<tbody>([\s\S]*?)<\/tbody>/i);
  if (!body) return null;
  const cells = [...body[1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map(m => m[1].replace(/<[^>]+>/g, "").trim());
  if (cells.length < 4 || !/euro/i.test(cells[0])) return null;
  const buy = parseNumber(cells[1]);
  const sell = parseNumber(cells[2]);
  if (!(buy > 0 && sell > 0)) return null;
  return { buy, sell, date: cells[3] };
}

async function fetchBna(id) {
  for (let i = 0; i < MAX_LOOKBACK_DAYS; i++) {
    const url = `${BNA_URL}?id=${id}&fecha=${encodeURIComponent(arDate(i))}&idMoneda=${EURO_ID}`;
    const res = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0" } });
    if (!res.ok) throw new Error(`BNA HTTP ${res.status}`);
    const row = parseTable(await res.text());
    if (row) return row;
  }
  throw new Error("BNA sin cotizaciones recientes");
}

async function bnaRates() {
  if (cache.data && Date.now() - cache.at < CACHE_MS) return cache.data;
  const billete = await fetchBna("billetes");
  cache = { at: Date.now(), data: { billete, fetchedAt: new Date().toISOString() } };
  return cache.data;
}

function send(res, status, type, body) {
  res.writeHead(status, { "Content-Type": type, "Cache-Control": "no-store" });
  res.end(body);
}

const server = http.createServer(async (req, res) => {
  const { pathname } = new URL(req.url, "http://localhost");
  try {
    if (pathname === "/api/bna") {
      return send(res, 200, "application/json; charset=utf-8", JSON.stringify(await bnaRates()));
    }
    const file = STATIC[pathname];
    if (file) {
      return send(res, 200, file.type, await fs.readFile(path.join(__dirname, file.path)));
    }
    send(res, 404, "text/plain; charset=utf-8", "Not found");
  } catch (e) {
    send(res, 502, "application/json; charset=utf-8", JSON.stringify({ error: e.message }));
  }
});

server.listen(PORT, () => console.log(`http://localhost:${PORT}`));
