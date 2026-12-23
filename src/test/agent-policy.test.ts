import test from "node:test";
import assert from "node:assert/strict";
import { canExecuteTask, canMarkTaskCompleted, decideTask, initialTaskStatus, validateTaskDependencies } from "../agent-policy.js";

test("new agent tasks always wait for explicit approval", () => {
  assert.equal(initialTaskStatus(), "pending_approval");
  assert.equal(canExecuteTask({ status: initialTaskStatus(), risk: "internal" }, true), false);
});

test("approval is a one-time state transition", () => {
  assert.equal(decideTask("pending_approval", true), "approved");
  assert.equal(decideTask("pending_approval", false), "rejected");
  assert.throws(() => decideTask("approved", true), /already been reviewed/);
});

test("external and irreversible actions are never executable in this MVP", () => {
  assert.equal(canExecuteTask({ status: "approved", risk: "external" }, true), false);
  assert.equal(canExecuteTask({ status: "approved", risk: "irreversible" }, true), false);
  assert.equal(canExecuteTask({ status: "approved", risk: "internal" }, false), false);
});

test("only approved tasks can be marked completed", () => {
  assert.equal(canMarkTaskCompleted("approved"), true);
  assert.equal(canMarkTaskCompleted("pending_approval"), false);
  assert.equal(canMarkTaskCompleted("rejected"), false);
});

test("dependencies must refer to another known task", () => {
  assert.doesNotThrow(() => validateTaskDependencies(["a", "b"], [[], ["a"]]));
  assert.throws(() => validateTaskDependencies(["a"], [["missing"]]), /Invalid task dependency/);
  assert.throws(() => validateTaskDependencies(["a"], [["a"]]), /Invalid task dependency/);
});
