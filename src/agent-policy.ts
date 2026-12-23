export type AgentTaskStatus = "pending_approval" | "approved" | "rejected" | "completed";
export type AgentActionRisk = "internal" | "external" | "irreversible";
export interface AgentTask { id: string; title: string; description: string; agent: string; dependsOn: string[]; status: AgentTaskStatus; risk: AgentActionRisk; }

// Planning is autonomous; execution is not. Any external or irreversible action
// requires a fresh explicit approval and is never approved by this policy alone.
export function initialTaskStatus(): AgentTaskStatus { return "pending_approval"; }

export function decideTask(status: AgentTaskStatus, approved: boolean): AgentTaskStatus {
  if (status !== "pending_approval") throw new Error("Task has already been reviewed.");
  return approved ? "approved" : "rejected";
}

export function canExecuteTask(task: Pick<AgentTask, "status" | "risk">, explicitApproval: boolean): boolean {
  if (task.status !== "approved" || !explicitApproval) return false;
  return task.risk === "internal";
}

export function canMarkTaskCompleted(status: AgentTaskStatus): boolean {
  return status === "approved";
}

export function validateTaskDependencies(taskIds: string[], dependencies: string[][]): void {
  if (taskIds.length !== dependencies.length) throw new Error("Task dependency data is inconsistent.");
  const known = new Set(taskIds);
  for (let i = 0; i < dependencies.length; i++) {
    for (const dependency of dependencies[i]!) {
      if (!known.has(dependency) || dependency === taskIds[i]) throw new Error("Invalid task dependency.");
    }
  }
}
