# RELAYAI 2.0

**The collaborative AI workspace** — a local-first foundation for multi-provider AI conversations, autonomous debate and shared project context.

> Status: early MVP foundation. This repository starts from an empty repository. The first release is intentionally local-first and uses provider API keys configured on the server. Multi-user accounts, encrypted per-user credential storage, official account authorization flows and persistent shared memory are planned milestones, not yet implemented.

## What works in this foundation

- OpenAI Responses API, Anthropic Messages API and Google Gemini generateContent adapters.
- Parallel first-pass responses, followed by bounded cross-review rounds.
- Hard limits on provider count, debate rounds, input size and output tokens.
- Provider errors are isolated: one unavailable provider does not cancel the others.
- Health endpoint and provider readiness status.
- TypeScript strict mode and GitHub Actions checks.

## Requirements

- Node.js 22+
- At least one provider API key: `OPENAI_API_KEY`, `ANTHROPIC_API_KEY` or `GEMINI_API_KEY`.

API usage is billed separately by each provider. A ChatGPT, Claude or Gemini consumer subscription does not automatically include API credits. Never paste secrets into chat, issues, commits or browser code.

## Run locally

```bash
cp .env.example .env
# Add one or more API keys to .env
npm install
npm run dev
```

The server listens on `127.0.0.1:8787` by default. Keep it local until authentication, rate limiting, credential isolation and production deployment controls are implemented.

## API

- `GET /health` — health and configured-provider status.
- `GET /v1/providers` — provider readiness and default model names.
- `POST /v1/debates` — run a bounded multi-model debate.

Example:

```json
{
  "prompt": "Propose a low-cost way to validate a new productivity app.",
  "providers": ["openai", "anthropic", "google"],
  "rounds": 1
}
```

The debate runner first asks each selected model independently. It then gives each model the anonymized shared transcript and asks it to critique and improve the combined proposal. Set `rounds` to 0 for independent answers only. Maximum: 2 review rounds.

## Architecture

```
HTTP API
  └── Debate orchestrator
       ├── OpenAI Responses adapter
       ├── Anthropic Messages adapter
       └── Google Gemini adapter
             ↓
       bounded shared transcript
```

Provider adapters are deliberately isolated behind one interface so new models and official authorization methods can be added without changing orchestration logic.

## Account connection roadmap

1. **API credentials:** initial MVP uses server-side environment variables only.
2. **OpenAI account authorization:** evaluate the official Sign in with ChatGPT flow and eligible Responses API scopes. Identity-only sign-in does not grant access to conversations or API resources.
3. **Anthropic and Google:** add only documented OAuth/authorization methods and scopes supported for the intended application type.
4. **Credential vault:** per-user encryption, revocation, audit trail and strict tenant isolation before multi-user launch.

Do not use browser scraping, session-cookie collection, password collection or unofficial access to consumer chat accounts.

## Safety and cost controls

- Maximum 3 providers per run.
- Maximum 2 review rounds.
- Per-provider timeout and output token cap.
- No autonomous external actions in this MVP.
- No infinite agent loops: the run has a fixed number of rounds.
- Never expose provider keys to the client.

Before public deployment, add user authentication, per-user encrypted credentials, request quotas, abuse prevention, billing controls, persistent storage, observability and privacy/deletion workflows.

## Development

```bash
npm run typecheck
npm test
```

## License

Not yet selected. Add a license before accepting external contributions or distributing the software.
