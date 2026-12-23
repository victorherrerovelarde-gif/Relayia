import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { readFile } from "node:fs/promises";
import {
  authenticateUser, createUser, credentialStatus, deleteCredential, findUser, getCredentials,
  getProject, getProjectMemory, listDebates, listProjects, saveCredential, saveDebate, createProject
} from "./account.js";
import { ensureDefaultProject } from "./projects.js";
import { issueSession, revokeSession, userForSession } from "./sessions.js";
import { clearSessionCookie, SESSION_COOKIE, sessionCookie } from "./security.js";
import { runDebate } from "./orchestrator.js";
import type { ProviderName } from "./providers.js";

const allowed = new Set<ProviderName>(["openai", "anthropic", "google"]);
const host = process.env.HOST || "127.0.0.1";
const port = Math.max(1, Math.min(65535, Number(process.env.PORT) || 8787));
if (!["127.0.0.1", "localhost", "::1"].includes(host)) {
  throw new Error("This MVP is local-only. Public binding is disabled until a production security review.");
}
const indexHtml = readFile(new URL("../public/index.html", import.meta.url), "utf8");
const attempts = new Map<string, number[]>();
const MAX_BODY = 24_000;

function send(res: ServerResponse, status: number, data: unknown): void {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" });
  res.end(JSON.stringify(data));
}

async function readBody(req: IncomingMessage): Promise<any> {
  let raw = "";
  for await (const chunk of req) {
    raw += chunk.toString();
    if (raw.length > MAX_BODY) throw new Error("Request body exceeds 24 KB");
  }
  return JSON.parse(raw || "{}");
}

function cookieValue(req: IncomingMessage, name: string): string | undefined {
  const header = req.headers.cookie || "";
  const part = header.split(";").map(value => value.trim()).find(value => value.startsWith(name + "="));
  return part ? decodeURIComponent(part.slice(name.length + 1)) : undefined;
}

function currentUserId(req: IncomingMessage): string | null {
  return userForSession(cookieValue(req, SESSION_COOKIE));
}

function sameOrigin(req: IncomingMessage): boolean {
  const origin = req.headers.origin;
  if (!origin) return false;
  try {
    const parsed = new URL(origin);
    return parsed.host === req.headers.host && (parsed.protocol === "http:" || parsed.protocol === "https:");
  } catch { return false; }
}

function rateLimit(req: IncomingMessage): boolean {
  const ip = req.socket.remoteAddress || "unknown";
  const now = Date.now();
  const recent = (attempts.get(ip) || []).filter(time => now - time < 15 * 60 * 1000);
  if (recent.length >= 10) return false;
  recent.push(now);
  attempts.set(ip, recent);
  return true;
}

function setSession(res: ServerResponse, userId: string): void {
  res.setHeader("Set-Cookie", sessionCookie(issueSession(userId)));
}

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url || "/", `http://${host}:${port}`);
    if (req.method === "GET" && url.pathname === "/") {
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "Content-Security-Policy": "default-src 'self'; connect-src 'self'; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'" });
      res.end(await indexHtml);
      return;
    }
    if (req.method === "GET" && url.pathname === "/health") {
      send(res, 200, { ok: true, service: "relayai", version: "2.1.0" }); return;
    }

    if (["POST", "PUT", "DELETE"].includes(req.method || "") && !sameOrigin(req)) {
      send(res, 403, { error: "Origin check failed" }); return;
    }

    if (req.method === "POST" && (url.pathname === "/api/auth/register" || url.pathname === "/api/auth/login")) {
      if (!rateLimit(req)) { send(res, 429, { error: "Too many attempts. Try again later." }); return; }
      const body = await readBody(req);
      const email = typeof body.email === "string" ? body.email : "";
      const password = typeof body.password === "string" ? body.password : "";
      if (url.pathname.endsWith("register")) {
        try {
          const user = createUser(email, password);
          ensureDefaultProject(user.id);
          setSession(res, user.id);
          send(res, 201, { user }); return;
        } catch (error) {
          const message = error instanceof Error ? error.message : "Could not create account";
          send(res, 400, { error: message.includes("UNIQUE") ? "An account with this email already exists." : message }); return;
        }
      }
      const user = authenticateUser(email, password);
      if (!user) { send(res, 401, { error: "Email or password is incorrect." }); return; }
      setSession(res, user.id);
      send(res, 200, { user }); return;
    }

    if (req.method === "POST" && url.pathname === "/api/auth/logout") {
      revokeSession(cookieValue(req, SESSION_COOKIE));
      res.setHeader("Set-Cookie", clearSessionCookie());
      send(res, 200, { ok: true }); return;
    }

    if (req.method === "GET" && url.pathname === "/api/me") {
      const userId = currentUserId(req);
      const user = userId ? findUser(userId) : null;
      send(res, 200, { user }); return;
    }

    const userId = currentUserId(req);
    if (!userId) { send(res, 401, { error: "Sign in to use your RELAYAI workspace." }); return; }

    if (req.method === "GET" && url.pathname === "/api/providers") {
      send(res, 200, { providers: credentialStatus(userId) }); return;
    }

    if (req.method === "POST" && url.pathname === "/api/providers") {
      const body = await readBody(req);
      const provider = body.provider as ProviderName;
      if (!allowed.has(provider) || typeof body.apiKey !== "string") { send(res, 400, { error: "Invalid provider or API key." }); return; }
      saveCredential(userId, provider, body.apiKey);
      send(res, 200, { providers: credentialStatus(userId) }); return;
    }

    const providerDelete = url.pathname.match(/^\/api\/providers\/(openai|anthropic|google)$/);
    if (req.method === "DELETE" && providerDelete) {
      deleteCredential(userId, providerDelete[1] as ProviderName);
      send(res, 200, { providers: credentialStatus(userId) }); return;
    }

    if (req.method === "GET" && url.pathname === "/api/projects") {
      send(res, 200, { projects: listProjects(userId) }); return;
    }

    if (req.method === "POST" && url.pathname === "/api/projects") {
      const body = await readBody(req);
      const project = createProject(userId, typeof body.name === "string" ? body.name : "");
      send(res, 201, { project }); return;
    }

    const historyMatch = url.pathname.match(/^\/api\/projects\/([0-9a-f-]+)\/history$/i);
    if (req.method === "GET" && historyMatch) {
      const projectId = historyMatch[1];
      if (!projectId || !getProject(userId, projectId)) { send(res, 404, { error: "Project not found" }); return; }
      send(res, 200, { debates: listDebates(userId, projectId) }); return;
    }

    if (req.method === "POST" && url.pathname === "/api/debates") {
      const body = await readBody(req);
      const prompt = typeof body.prompt === "string" ? body.prompt : "";
      const projectId = typeof body.projectId === "string" ? body.projectId : ensureDefaultProject(userId);
      if (!getProject(userId, projectId)) { send(res, 404, { error: "Project not found" }); return; }
      const requested = Array.isArray(body.providers) ? body.providers : [];
      const selectedProviders: ProviderName[] = requested.filter((p: unknown): p is ProviderName => typeof p === "string" && allowed.has(p as ProviderName));
      const providers: ProviderName[] = [...new Set(selectedProviders)].slice(0, 3);
      if (!providers.length) { send(res, 400, { error: "Connect and select at least one provider." }); return; }
      const credentials = getCredentials(userId);
      const usable = providers.filter(provider => Boolean(credentials[provider]));
      if (!usable.length) { send(res, 400, { error: "The selected providers are not connected to this account." }); return; }
      const memory = getProjectMemory(userId, projectId, 16);
      const result = await runDebate(prompt, usable, Number.isInteger(body.rounds) ? body.rounds : 1, credentials, memory);
      const saved = saveDebate(userId, projectId, prompt, result);
      send(res, 200, { ...result, debateId: saved.id, projectId, savedAt: saved.createdAt }); return;
    }

    send(res, 404, { error: "Not found" });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected server error";
    send(res, 400, { error: message });
  }
});

server.listen(port, host, () => {
  console.log(`RELAYAI 2.1 listening on http://${host}:${port}`);
});

function shutdown() {
  server.close(() => process.exit(0));
}
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
