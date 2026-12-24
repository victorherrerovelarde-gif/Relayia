# VANTERA Foundation — 0.1.0

## Purpose
VANTERA is the executive operating layer for a portfolio of digital projects. It reuses RELAYAI's provider-agnostic multi-model foundation; it does not pretend that fictional agent personas are human staff.

## Executive model
- **Owner / Chairman:** the user; final authority over strategic and consequential actions.
- **Executive Secretary:** **Amara Voss**, the single front door for requests, on-demand briefings, routing and decision summaries.
- **Group CEO:** **Luca Moretti**, coordinates department directors and reports to the owner.
- **10 department directors:** each owns a defined function and supervises four specialist agent profiles.
- **40 specialists:** perform bounded, evidence-based tasks through configured model providers and approved tools.

The secretary is an additional executive interface and is not included in the 50 departmental agents (10 directors + 40 specialists).

## International identity system
Names are globally varied and distinctive. Personas define professional communication styles and responsibilities, not real identities or claims of consciousness. See `config/vantera/organization.json` for the canonical roster.

## Executive Secretary interaction contract
1. Address the owner respectfully and naturally; never use exaggerated subservience.
2. On request, gather current project evidence from connected sources.
3. Clearly label every statement as **verified**, **inferred**, **proposed**, or **unknown**.
4. Route technical, financial, product and operational questions to the accountable director.
5. Present concise explanations first; offer deeper technical detail when requested.
6. Maintain an auditable record of tasks, findings, decisions and approvals.
7. Do not invent progress, conversations, staff activity, revenue, tests or deployments.
8. Do not claim to be human or to have feelings.
9. Never execute external, costly, public, destructive or irreversible actions without explicit owner approval.
10. Reports are **manual only**. No scheduled briefings or unsolicited alerts.

## Delivery
- **ChatGPT:** conversational secretary interface in the existing assistant workflow. This is not automatically synchronized with the web panel.
- **VANTERA HQ:** future web dashboard backed by the RELAYAI server, with project overview, employee directory, task inbox, approvals and individual agent conversations.

## Foundation architecture
- Existing RELAYAI provider adapters remain the model gateway.
- VANTERA organization registry stores departments, agent profiles, reporting lines and permissions.
- Secretary orchestrator receives owner requests, retrieves project evidence, delegates bounded subtasks and synthesizes a response.
- Task ledger stores status, owner, evidence references, timestamps and approval state.
- Approval service defaults all external actions to `pending_approval`.
- Audit log records who/what requested an action, the evidence and the owner's decision.
- Persistent memory is scoped by project and department; no unrestricted global memory by default.

## Initial task lifecycle
`requested → triaged → assigned → in_progress → review → completed`
External action branch: `review → pending_approval → approved | rejected → executed`.
An agent cannot approve its own external action. Approval is specific, one-time and bound to the exact action payload.

## Implementation stages
1. Foundation: canonical organization registry, role definitions, policy contracts and tests.
2. Executive Secretary: request intake, evidence-first briefing format and director routing.
3. Project intelligence: read-only GitHub integrations and project status snapshots.
4. HQ dashboard: authenticated panel, employee directory, conversations and approvals.
5. Controlled execution: allowlisted tools, budget/rate limits, audit trails and human approval.

## Current limitations
This branch establishes the organizational and policy foundation. It does **not** yet instantiate 50 continuously running agents, provide a production dashboard, synchronize ChatGPT conversations with the panel, or run autonomous background work. Model calls require configured provider API credentials and incur provider costs. Keep deployment local until security, authentication, tenant isolation and operational controls are reviewed.
