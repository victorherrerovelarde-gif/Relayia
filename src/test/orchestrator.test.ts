import test from "node:test";
import assert from "node:assert/strict";
import { providerConfig } from "../providers.js";
import { runDebate } from "../orchestrator.js";

test("provider config accepts a per-user key without exposing it in model metadata", () => {
  const config = providerConfig("openai", "test-provider-key-12345");
  assert.equal(config.apiKey, "test-provider-key-12345");
  assert.equal(config.model, process.env.OPENAI_MODEL || "gpt-6.3-astra");
  assert.equal(config.maxOutputTokens <= 4000, true);
});

test("provider config refuses missing credentials", () => {
  const previous = process.env.OPENAI_API_KEY;
  delete process.env.OPENAI_API_KEY;
  try {
    assert.throws(() => providerConfig("openai"), /Connect an API key/);
  } finally {
    if (previous !== undefined) process.env.OPENAI_API_KEY = previous;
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
