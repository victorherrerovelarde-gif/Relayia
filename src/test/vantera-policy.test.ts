import test from "node:test";
import assert from "node:assert/strict";
import { buildSecretarySystemPrompt, createTask, decideApproval, formatBriefing, requestApproval, requiresApproval } from "../vantera/policy.js";

test("external actions are approval-gated", () => {
  assert.equal(requiresApproval("Deploy the website"), true);
  assert.equal(requiresApproval("Research competitor pricing"), false);
});

test("tasks start pending execution and require owner approval", () => {
  const task = createTask({ id: "t1", title: "Deploy preview", assigneeId: "agent-1", departmentId: "engineering", createdAt: "2026-12-24T00:00:00Z" });
  assert.equal(task.status, "requested");
  assert.equal(task.requiresOwnerApproval, true);
});

test("only owner can approve reviewed external work", () => {
  const task = createTask({ id: "t2", title: "Publish release", assigneeId: "agent-1", departmentId: "engineering", createdAt: "2026-12-24T00:00:00Z" });
  const pending = requestApproval({ ...task, status: "review" });
  assert.equal(pending.status, "pending_approval");
  assert.throws(() => decideApproval(pending, "approved", "agent"), /Only the owner/);
  assert.equal(decideApproval(pending, "approved", "owner").status, "approved");
});

test("secretary prompt enforces evidence and manual reports", () => {
  const prompt = buildSecretarySystemPrompt();
  assert.match(prompt, /Amara Voss/);
  assert.match(prompt, /manual only/);
  assert.match(prompt, /Never invent/);
});

test("briefings label evidence confidence", () => {
  assert.match(formatBriefing([{ statement: "PR is open", confidence: "verified", source: "GitHub" }]), /VERIFIED/);
});
