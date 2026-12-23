# RELAYAI 2.1

**A collaborative AI workspace** for multi-provider debates, persistent project memory and user-owned provider credentials.

## Implemented in this branch

- Email/password accounts with scrypt password hashes and server-side sessions.
- SQLite persistence for users, sessions, projects, debate transcripts and project memory.
- Per-user OpenAI, Anthropic and Gemini API credentials encrypted with AES-256-GCM.
- Provider adapters for OpenAI Responses, Anthropic Messages and Gemini generateContent.
- Parallel first responses, bounded cross-review rounds and project context injection.
- Browser interface for account creation, provider connection, projects and AI debates.
- Local-only server binding, same-origin checks, HttpOnly/SameSite cookies, login rate limits and request-size limits.
- GitHub Actions typecheck, build and test workflow.

## Requirements

- Node.js 22.18 or newer.
- One or more API keys from the provider's developer console.
- A private 32-byte encryption key for the credential vault.

Consumer subscriptions are not automatically API credits. OpenAI, Anthropic and Google API usage may be billed separately by each provider.

## Start locally

1. Copy `.env.example` to `.env`.
2. Generate an encryption key and put it in `RELAYAI_MASTER_KEY`:

   ```bash
   openssl rand -base64 32
   ```

3. Install and start:

   ```bash
   npm install
   npm run dev
   ```

4. Open `http://127.0.0.1:8787`, create an account, then connect provider API keys in Settings.

The encryption key is essential. Back it up securely. If it is lost, stored provider credentials cannot be decrypted. Never commit `.env`, the SQLite database, or API keys.

## What is stored

- Account email and a salted scrypt password hash.
- Opaque session-token hashes (not raw session tokens).
- Provider API keys encrypted at rest using AES-256-GCM.
- Project prompts, model replies and debate history in SQLite.

Project memory is scoped to the owning account and project. The MVP does not send one user's project context to another user. Do not submit sensitive personal data or confidential documents until a full privacy/security review is complete.

## Provider connection methods

**Available now:** users enter their own developer API keys through the authenticated settings page. Keys are sent only to this server and encrypted before being stored. The browser never receives saved keys back.

**OAuth/account-based connections are not all interchangeable:**

- OpenAI documents Sign in with ChatGPT and separate scopes for eligible Responses API usage. It requires the appropriate client registration/flow and does not grant access to private ChatGPT conversations.
- Anthropic documents API keys and a beta Claude Platform OAuth flow that requires an app registration and an identity-provider-signed client assertion.
- Gemini developer API supports API keys; production Google Cloud workloads can use Application Default Credentials. A Google consumer sign-in alone does not grant Gemini API access.

These provider-specific OAuth/identity flows are not enabled in this MVP. Do not collect consumer passwords, browser cookies or session tokens.

## API routes

- `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`
- `GET /api/me`
- `GET /api/providers`, `POST /api/providers`, `DELETE /api/providers/:provider`
- `GET /api/projects`, `POST /api/projects`
- `GET /api/projects/:id/history`
- `POST /api/debates`
- `GET /health`

## Current safety boundaries

- Server binds only to loopback; attempts to bind publicly are rejected.
- At most three providers and two review rounds per debate.
- Provider calls have a timeout and output token cap.
- The model cannot execute external actions or publish content.
- Same-origin checks and HttpOnly/SameSite session cookies.
- Login/register rate limiting and request-body limits.

## Not production-ready yet

Before public launch, RELAYAI still needs an independent security review, HTTPS reverse-proxy and secure-cookie configuration, stronger distributed rate limiting, email verification, password reset, account deletion/export, retention controls, abuse monitoring, billing/quotas, backups, operational monitoring and provider OAuth app approvals. The current local server intentionally refuses public network binding.

## Development

```bash
npm run typecheck
npm run build
npm test
```

