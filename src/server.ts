import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { readFile } from "node:fs/promises";
import { configuredProviders, type ProviderName } from "./providers.js";
import { runDebate } from "./orchestrator.js";

const allowed = new Set<ProviderName>(["openai", "anthropic", "google"]);
const host = process.env.HOST || "127.0.0.1";
const port = Math.max(1, Math.min(65535, Number(process.env.PORT) || 8787));
if (!["127.0.0.1", "localhost", "::1"].includes(host)) {
  throw new Error("This MVP is local-only. Public binding is disabled until authentication and tenant isolation are implemented.");
}
const indexHtml = readFile(new URL("../public/index.html", import.meta.url), "utf8");

function send(res: ServerResponse, status: number, data: unknown): void {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
  res.end(JSON.stringify(data));
}

async function readBody(req: IncomingMessage): Promise<any> {
  let raw = "";
  for await (const chunk of req) {
    raw += chunk.toString();
    if (raw.length > 16_384) throw new Error("Request body exceeds 16 KB");
  }
  return JSON.parse(raw || "{}");
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url || "/", `http://${host}:${port}`);
  if (req.method === "GET" && url.pathname === "/") {
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" });
    res.end(await indexHtml);
    return;
  }
  if (req.method === "GET" && url.pathname === "/health") {
    return send(res, 200, { ok: true, service: "relayai", version: "2.0.0" });
  }
  if (req.method === "GET" && url.pathname === "/v1/providers") {
    const ready = configuredProviders();
    return send(res, 200, {
      providers: [
        { id: "openai", ready: ready.includes("openai"), model: process.env.OPENAI_MODEL || "gpt-4.1-mini" },
        { id: "anthropic", ready: ready.includes("anthropic"), model: process.env.ANTHROPIC_MODEL || "claude-3-7-sonnet-latest" },
        { id: "google", ready: ready.includes("google"), model: process.env.GEMINI_MODEL || "gemini-2.5-flash" }
      ]
    });
  }
  if (req.method === "POST" && url.pathname === "/v1/debates") {
    try {
      const body = await readBody(req);
      const prompt = typeof body.prompt === "string" ? body.prompt : "";
      const requested = Array.isArray(body.providers) ? body.providers : configuredProviders();
      const providers = requested.filter((p: unknown): p is ProviderName => typeof p === "string" && allowed.has(p as ProviderName));
      const ready = new Set(configuredProviders());
      const usable = providers.filter(p => ready.has(p));
      if (!usable.length) return send(res, 400, { error: "No selected provider is configured on the server." });
      const rounds = Number.isInteger(body.rounds) ? body.rounds : 1;
      const result = await runDebate(prompt, usable, rounds);
      return send(res, 200, result);
    } catch (error) {
      return send(res, 400, { error: error instanceof Error ? error.message : "Invalid request" });
    }
  }
  return send(res, 404, { error: "Not found" });
});

server.listen(port, host, () => {
  console.log(`RELAYAI listening on http://${host}:${port}`);
});

function shutdown() {
  server.close(() => process.exit(0));
}
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
