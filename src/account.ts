import { db, newId, nowIso } from "./database.js";
import { decryptSecret, encryptSecret, hashPassword, verifyPassword } from "./security.js";
import type { ProviderName } from "./providers.js";

export interface User { id: string; email: string; }
const providers = new Set<ProviderName>(["openai", "anthropic", "google"]);

export function createUser(emailInput: string, password: string): User {
  const email = emailInput.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) throw new Error("Enter a valid email address");
  const id = newId();
  db.prepare("INSERT INTO users(id,email,password_hash,created_at) VALUES(?,?,?,?)")
    .run(id, email, hashPassword(password), nowIso());
  return { id, email };
}

export function authenticateUser(emailInput: string, password: string): User | null {
  const row = db.prepare("SELECT id,email,password_hash FROM users WHERE email=?").get(emailInput.trim().toLowerCase()) as
    { id: string; email: string; password_hash: string } | undefined;
  if (!row || !verifyPassword(password, row.password_hash)) return null;
  return { id: row.id, email: row.email };
}

export function findUser(id: string): User | null {
  return (db.prepare("SELECT id,email FROM users WHERE id=?").get(id) as User | undefined) ?? null;
}

export function saveCredential(userId: string, provider: ProviderName, apiKey: string): void {
  if (!providers.has(provider)) throw new Error("Unsupported provider");
  const value = apiKey.trim();
  if (value.length < 12 || value.length > 500) throw new Error("Credential format is invalid");
  db.prepare(`INSERT INTO credentials(user_id,provider,encrypted_value,updated_at) VALUES(?,?,?,?)
    ON CONFLICT(user_id,provider) DO UPDATE SET encrypted_value=excluded.encrypted_value,updated_at=excluded.updated_at`)
    .run(userId, provider, encryptSecret(value), nowIso());
}

export function deleteCredential(userId: string, provider: ProviderName): void {
  db.prepare("DELETE FROM credentials WHERE user_id=? AND provider=?").run(userId, provider);
}

export function getCredentials(userId: string): Partial<Record<ProviderName, string>> {
  const rows = db.prepare("SELECT provider,encrypted_value FROM credentials WHERE user_id=?").all(userId) as
    Array<{ provider: ProviderName; encrypted_value: string }>;
  const result: Partial<Record<ProviderName, string>> = {};
  for (const row of rows) result[row.provider] = decryptSecret(row.encrypted_value);
  return result;
}

export function credentialStatus(userId: string): Array<{ id: ProviderName; connected: boolean }> {
  const rows = db.prepare("SELECT provider FROM credentials WHERE user_id=?").all(userId) as Array<{ provider: ProviderName }>;
  const connected = new Set(rows.map(row => row.provider));
  return (["openai", "anthropic", "google"] as ProviderName[]).map(id => ({ id, connected: connected.has(id) }));
}

export function createProject(userId: string, nameInput: string) {
  const name = nameInput.trim();
  if (!name || name.length > 80) throw new Error("Project name must contain 1–80 characters");
  const id = newId(), createdAt = nowIso();
  db.prepare("INSERT INTO projects(id,user_id,name,created_at) VALUES(?,?,?,?)").run(id,userId,name,createdAt);
  return { id, name, createdAt };
}

export function listProjects(userId: string) {
  return db.prepare("SELECT id,name,created_at AS createdAt FROM projects WHERE user_id=? ORDER BY created_at DESC")
    .all(userId) as Array<{id:string;name:string;createdAt:string}>;
}

export function getProject(userId: string, projectId: string) {
  return db.prepare("SELECT id,name FROM projects WHERE id=? AND user_id=?").get(projectId,userId) as
    {id:string;name:string} | undefined;
}

export function getProjectMemory(userId: string, projectId: string, limit = 16) {
  return db.prepare("SELECT role,content,created_at AS createdAt FROM memories WHERE user_id=? AND project_id=? ORDER BY created_at DESC, rowid DESC LIMIT ?")
    .all(userId,projectId,Math.min(30,Math.max(1,limit))).reverse() as Array<{role:string;content:string;createdAt:string}>;
}

export function saveDebate(userId: string, projectId: string, prompt: string, transcript: unknown) {
  const id = newId(), createdAt = nowIso();
  const serialized = JSON.stringify(transcript);
  db.exec("BEGIN");
  try {
    db.prepare("INSERT INTO debates(id,user_id,project_id,prompt,transcript_json,created_at) VALUES(?,?,?,?,?,?)")
      .run(id,userId,projectId,prompt,serialized,createdAt);
    db.prepare("INSERT INTO memories(id,user_id,project_id,role,content,created_at) VALUES(?,?,?,?,?,?)")
      .run(newId(),userId,projectId,"user",prompt,createdAt);
    const replies = (transcript as {transcript?:Array<{phase:string;replies:Array<{provider:string;text:string}>}>}).transcript ?? [];
    for (const round of replies) for (const reply of round.replies) {
      db.prepare("INSERT INTO memories(id,user_id,project_id,role,content,created_at) VALUES(?,?,?,?,?,?)")
        .run(newId(),userId,projectId,reply.provider,reply.text,createdAt);
    }
    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
  return { id, createdAt };
}

export function listDebates(userId: string, projectId: string) {
  return db.prepare("SELECT id,prompt,transcript_json AS transcriptJson,created_at AS createdAt FROM debates WHERE user_id=? AND project_id=? ORDER BY created_at DESC LIMIT 30")
    .all(userId,projectId).map((row:any) => ({...row, transcript: JSON.parse(row.transcriptJson), transcriptJson: undefined}));
}
