import { db, newId, nowIso } from "./database.js";

export function ensureDefaultProject(userId: string): string {
  const existing = db.prepare("SELECT id FROM projects WHERE user_id=? ORDER BY created_at ASC LIMIT 1").get(userId) as {id:string} | undefined;
  if (existing) return existing.id;
  const id = newId();
  db.prepare("INSERT INTO projects(id,user_id,name,created_at) VALUES(?,?,?,?)").run(id,userId,"Mi primer proyecto",nowIso());
  return id;
}
