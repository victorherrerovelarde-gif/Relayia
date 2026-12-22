import { askProvider, type ProviderName, type ProviderReply } from "./providers.js";

export interface DebateResult {
  prompt: string;
  rounds: number;
  transcript: Array<{ round: number; phase: "initial" | "review"; replies: ProviderReply[]; errors: Array<{ provider: ProviderName; message: string }> }>;
  synthesis: string;
}

const MAX_PROVIDERS = 3;
const MAX_ROUNDS = 2;
const MAX_PROMPT_CHARS = 4000;

export async function runDebate(prompt: string, providers: ProviderName[], rounds: number): Promise<DebateResult> {
  const cleanPrompt = prompt.trim();
  if (!cleanPrompt || cleanPrompt.length > MAX_PROMPT_CHARS) {
    throw new Error(`prompt must contain between 1 and ${MAX_PROMPT_CHARS} characters`);
  }
  const uniqueProviders = [...new Set(providers)].slice(0, MAX_PROVIDERS);
  if (uniqueProviders.length === 0) throw new Error("Select at least one configured provider");
  const boundedRounds = Math.max(0, Math.min(MAX_ROUNDS, Math.floor(rounds)));
  const transcript: DebateResult["transcript"] = [];

  const executeRound = async (round: number, phase: "initial" | "review", task: (provider: ProviderName) => string) => {
    const settled = await Promise.all(uniqueProviders.map(async provider => {
      try { return { ok: true as const, reply: await askProvider(provider, task(provider)) }; }
      catch (error) { return { ok: false as const, provider, message: error instanceof Error ? error.message : "Unknown provider error" }; }
    }));
    const replies = settled.filter((item): item is { ok: true; reply: ProviderReply } => item.ok).map(item => item.reply);
    const errors = settled.filter((item): item is { ok: false; provider: ProviderName; message: string } => !item.ok)
      .map(item => ({ provider: item.provider, message: item.message }));
    transcript.push({ round, phase, replies, errors });
    return replies;
  };

  const initial = await executeRound(0, "initial", () =>
    `You are an independent expert on this task. Give your best answer, explain key assumptions, and identify risks.\n\nTASK:\n${cleanPrompt}`);
  let latest = initial;

  for (let round = 1; round <= boundedRounds && latest.length > 0; round++) {
    const shared = transcript.flatMap(entry => entry.replies.map(reply =>
      `[Model ${reply.provider}, round ${entry.round}, ${entry.phase}]\n${reply.text}`)).join("\n\n");
    latest = await executeRound(round, "review", () =>
      `You are part of a collaborative AI council. Critically review the shared answers. Identify errors, disagreements, missing assumptions and a better combined approach. Do not merely agree.\n\nORIGINAL TASK:\n${cleanPrompt}\n\nSHARED TRANSCRIPT:\n${shared}`);
  }

  const all = transcript.flatMap(entry => entry.replies);
  const synthesis = all.length
    ? "The debate transcript is ready. Compare the initial answers with the review round; this MVP does not claim that a model-generated consensus is objectively correct."
    : "No provider completed successfully. Check credentials, provider status and usage limits.";
  return { prompt: cleanPrompt, rounds: boundedRounds, transcript, synthesis };
}
