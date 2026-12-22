import test from "node:test";
import assert from "node:assert/strict";
import { configuredProviders } from "../providers.js";
import { runDebate } from "../orchestrator.js";

test("configuredProviders reports only providers with server-side keys", () => {
  const names = ["OPENAI_API_KEY", "ANTHROPIC_API_KEY", "GEMINI_API_KEY"] as const;
  const previous = names.map(name => process.env[name]);
  try {
    for (const name of names) delete process.env[name];
    assert.deepEqual(configuredProviders(), []);
    process.env.OPENAI_API_KEY = "test-key";
    process.env.GEMINI_API_KEY = "test-key";
    assert.deepEqual(configuredProviders(), ["openai", "google"]);
  } finally {
    names.forEach((name, index) => {
      const value = previous[index];
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    });
  }
});

test("debate rejects an empty prompt before making provider calls", async () => {
  await assert.rejects(() => runDebate("  ", ["openai"], 1), /prompt must contain/);
});

test("debate rejects an empty provider list", async () => {
  await assert.rejects(() => runDebate("A valid task", [], 1), /Select at least one/);
});

test("debate enforces the maximum prompt size", async () => {
  await assert.rejects(() => runDebate("x".repeat(4001), ["openai"], 1), /prompt must contain/);
});
