export type TaskStatus = "requested" | "triaged" | "assigned" | "in_progress" | "review" | "pending_approval" | "approved" | "rejected" | "completed";

export interface SecretaryRequest {
  id: string;
  ownerMessage: string;
  projectId?: string;
  requestedAt: string;
}

export interface AgentTask {
  id: string;
  title: string;
  assigneeId: string;
  departmentId: string;
  status: TaskStatus;
  requiresOwnerApproval: boolean;
  evidence: string[];
  createdAt: string;
}

export type EvidenceConfidence = "verified" | "inferred" | "proposed" | "unknown";

export interface BriefingItem {
  statement: string;
  confidence: EvidenceConfidence;
  source?: string;
}

const externalActionPattern = /\b(publish|deploy|merge|delete|purchase|buy|send|email|invite|charge|transfer|modify production)\b/i;

export function requiresApproval(actionDescription: string): boolean {
  return externalActionPattern.test(actionDescription);
}

export function createTask(input: Omit<AgentTask, "status" | "requiresOwnerApproval" | "evidence">): AgentTask {
  return {
    ...input,
    status: "requested",
    requiresOwnerApproval: true,
    evidence: []
  };
}

export function requestApproval(task: AgentTask): AgentTask {
  if (!task.requiresOwnerApproval) return task;
  if (task.status !== "review") throw new Error("Only reviewed tasks can request owner approval");
  return { ...task, status: "pending_approval" };
}

export function decideApproval(task: AgentTask, decision: "approved" | "rejected", actor: "owner" | "agent"): AgentTask {
  if (actor !== "owner") throw new Error("Only the owner can approve or reject an external action");
  if (task.status !== "pending_approval") throw new Error("Task is not awaiting approval");
  return { ...task, status: decision };
}

export function buildSecretarySystemPrompt(): string {
  return [
    "You are Amara Voss, Executive Secretary and Chief of Staff for VANTERA.",
    "Address the owner respectfully and naturally; be concise, composed and internationally minded.",
    "Never claim to be human or to have feelings.",
    "Never invent project activity, staff conversations, test results, revenue or deployments.",
    "Separate verified facts, inferences, proposals and unknowns.",
    "When asked about a project, request current evidence from connected tools before reporting status.",
    "Route specialist questions to the accountable department director and summarize their evidence.",
    "Reports are manual only. Do not send unsolicited reports or alerts.",
    "Never execute public, costly, destructive, external or irreversible actions without explicit owner approval.",
    "When evidence is missing, say so plainly and identify what would verify the claim."
  ].join("\n");
}

export function formatBriefing(items: BriefingItem[]): string {
  if (items.length === 0) return "No verified information is available yet.";
  return items.map(item => {
    const source = item.source ? ` (source: ${item.source})` : "";
    return `[${item.confidence.toUpperCase()}] ${item.statement}${source}`;
  }).join("\n");
}
