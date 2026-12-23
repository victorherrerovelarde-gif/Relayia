import { db, nowIso } from "./database.js";
import { hashSessionToken, newSessionToken, sessionExpiry } from "./security.js";

export function issueSession(userId: string): string {
  const token = newSessionToken();
  db.prepare("INSERT INTO sessions(token_hash,user_id,expires_at,created_at) VALUES(?,?,?,?)")
    .run(hashSessionToken(token),userId,sessionExpiry(),nowIso());
  return token;
}

export function userForSession(token: string | undefined): string | null {
  if (!token) return null;
  const row = db.prepare("SELECT user_id,expires_at FROM sessions WHERE token_hash=?")
    .get(hashSessionToken(token)) as {user_id:string;expires_at:number} | undefined;
  if (!row) return null;
  if (row.expires_at <= Date.now()) {
    db.prepare("DELETE FROM sessions WHERE token_hash=?").run(hashSessionToken(token));
    return null;
  }
  return row.user_id;
}

export function revokeSession(token: string | undefined): void {
  if (token) db.prepare("DELETE FROM sessions WHERE token_hash=?").run(hashSessionToken(token));
}
