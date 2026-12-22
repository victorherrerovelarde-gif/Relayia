export type ProviderName = "openai" | "anthropic" | "google";

export interface ProviderReply {
  provider: ProviderName;
  model: string;
  text: string;
  durationMs: number;
}

export interface ProviderConfig {
  apiKey: string;
  model: string;
  timeoutMs: number;
  maxOutputTokens: number;
}

export class ProviderError extends Error {
  constructor(public readonly provider: ProviderName, message: string) {
    super(message);
    this.name = "ProviderError";
  }
}

function requiredConfig(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`Missing ${name}`);
  return value;
}

export function configuredProviders(): ProviderName[] {
  const result: ProviderName[] = [];
  if (process.env.OPENAI_API_KEY?.trim()) result.push("openai");
  if (process.env.ANTHROPIC_API_KEY?.trim()) result.push("anthropic");
  if (process.env.GEMINI_API_KEY?.trim()) result.push("google");
  return result;
}

export function providerConfig(provider: ProviderName): ProviderConfig {
  const common = {
    timeoutMs: Math.max(1000, Number(process.env.PROVIDER_TIMEOUT_MS) || 45000),
    maxOutputTokens: Math.min(4000, Math.max(128, Number(process.env.MAX_OUTPUT_TOKENS) || 1200))
  };
  switch (provider) {
    case "openai":
      return { ...common, apiKey: requiredConfig("OPENAI_API_KEY"), model: process.env.OPENAI_MODEL || "gpt-4.1-mini" };
    case "anthropic":
      return { ...common, apiKey: requiredConfig("ANTHROPIC_API_KEY"), model: process.env.ANTHROPIC_MODEL || "claude-3-7-sonnet-latest" };
    case "google":
      return { ...common, apiKey: requiredConfig("GEMINI_API_KEY"), model: process.env.GEMINI_MODEL || "gemini-2.5-flash" };
  }
}

async function requestJson(url: string, init: RequestInit, provider: ProviderName, timeoutMs: number): Promise<any> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, { ...init, signal: controller.signal });
    const body = await response.json().catch(() => ({})) as any;
    if (!response.ok) {
      const detail = body?.error?.message || body?.message || response.statusText;
      throw new ProviderError(provider, `HTTP ${response.status}: ${detail}`);
    }
    return body;
  } catch (error) {
    if (error instanceof ProviderError) throw error;
    if (controller.signal.aborted) throw new ProviderError(provider, "Request timed out");
    throw new ProviderError(provider, error instanceof Error ? error.message : "Network error");
  } finally {
    clearTimeout(timer);
  }
}

export async function askProvider(provider: ProviderName, prompt: string): Promise<ProviderReply> {
  const config = providerConfig(provider);
  const started = Date.now();
  let text: string;

  if (provider === "openai") {
    const body = await requestJson("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: { Authorization: `Bearer ${config.apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ model: config.model, input: prompt, max_output_tokens: config.maxOutputTokens })
    }, provider, config.timeoutMs);
    text = (body.output ?? []).flatMap((item: any) => item.content ?? [])
      .filter((part: any) => part.type === "output_text")
      .map((part: any) => part.text).join("\n");
  } else if (provider === "anthropic") {
    const body = await requestJson("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "x-api-key": config.apiKey, "anthropic-version": "2023-06-01", "Content-Type": "application/json" },
      body: JSON.stringify({ model: config.model, max_tokens: config.maxOutputTokens, messages: [{ role: "user", content: prompt }] })
    }, provider, config.timeoutMs);
    text = (body.content ?? []).filter((part: any) => part.type === "text").map((part: any) => part.text).join("\n");
  } else {
    const body = await requestJson(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(config.model)}:generateContent?key=${encodeURIComponent(config.apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: prompt }] }],
          generationConfig: { maxOutputTokens: config.maxOutputTokens }
        })
      }, provider, config.timeoutMs);
    text = (body.candidates?.[0]?.content?.parts ?? []).map((part: any) => part.text ?? "").join("\n");
  }

  if (!text.trim()) throw new ProviderError(provider, "Provider returned an empty response");
  return { provider, model: config.model, text: text.trim(), durationMs: Date.now() - started };
}
