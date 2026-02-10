# plan.md

## Objectives
- Prove the **core flow** works end-to-end: ingest a franchise lead (email payload) → Claude analyzes + drafts response in user voice → lead created/updated → pipeline stage set → outreach/touchpoints scheduled.
- Deliver a V1 AI-first, multi-brand Kanban CRM (FastAPI + React + MongoDB) with real-time notifications.
- Provide integration-ready frameworks for Gmail OAuth, Twilio SMS, Apollo/Clearbit enrichment, and a Claude-bot REST API.
- Reach production-ready baseline: reliability, observability, permissions, safe automation (human-in-the-loop where needed).

---

## Implementation Steps

### Phase 1 — Core Workflow POC (isolation; don’t proceed until stable)
**Goal:** validate the hardest, failure-prone pieces: Claude quality/format + voice matching + deterministic pipeline/action outputs.

1. Web research: best practices for **Anthropic tool/function calling**, prompt structure for **structured JSON outputs**, and **voice cloning from writing samples**.
2. Build a minimal Python POC script that:
   - Takes a sample inbound “franchise request” email text
   - Calls Claude via Emergent key
   - Returns **strict JSON**: `{lead_fields, brand_guess, stage, next_actions[], reply_email{subject,body}, confidence}`
3. Add a 2nd POC script for **voice matching**:
   - Input: 3–10 user writing samples (seed corpus)
   - Output: a style guide + response in that style; verify consistency across 3 scenarios
4. Add a 3rd POC script for **action execution simulation**:
   - Validate JSON schema, idempotency keys, and safe-guards (no duplicate lead creation)
5. Iterate prompts + schema validation until:
   - Output is consistently parseable
   - Replies are on-brand, concise, and accurate
   - “Next actions” are sensible and stage changes are defensible

**Phase 1 user stories**
1. As an operator, I can paste an inbound email and get a structured lead + recommended stage in one run.
2. As an operator, I can generate a reply email that matches my writing style from saved samples.
3. As an operator, I can see why the AI chose a stage (confidence + rationale).
4. As an operator, I can rerun the same input without creating duplicates (idempotent).
5. As an operator, I can force “draft only” so nothing is auto-sent while testing.

---

### Phase 2 — V1 App Development (MVP; core-first; minimal but end-to-end)
**Goal:** working CRM around the proven Claude core. Defer full auth hardening until later, but include basic team scaffolding.

1. Backend (FastAPI)
   - Core models in MongoDB: `Brand, PipelineStage, Lead, Touchpoint, Template, Sequence, Notification, ActivityLog, IntegrationSettings`.
   - Core endpoints:
     - Brands: CRUD + pipeline config
     - Leads: CRUD + stage move + kanban queries
     - AI: `/ai/analyze-inbound`, `/ai/draft-reply`, `/ai/suggest-next-actions`
     - Notifications: websocket/SSE publish endpoints
2. Frontend (React)
   - Dark-mode default; glassmorphism + cybertech theme tokens.
   - Main dashboard: **Kanban pipeline per brand** with drag/drop stage moves.
   - Lead detail: timeline (emails/SMS/touchpoints), AI suggestions, manual notes.
   - Templates + sequences editor (MVP: basic CRUD + preview).
3. Real-time notifications
   - WebSocket (preferred) for: new lead created, stage changed, sequence step due.
4. Touchpoints + sequences (MVP)
   - Store last-touch, next-due touch; simple scheduler endpoint (no cron yet) to surface “due today”.
   - Manual “send next step” button (human-in-loop).
5. Admin center (MVP)
   - Brand management, pipeline stages, template libraries, integration settings placeholders.

**Phase 2 user stories**
1. As a sales rep, I can select a brand and see a Kanban pipeline with all leads.
2. As a sales rep, I can open a lead and view a unified activity timeline (touchpoints + drafts).
3. As a manager, I can configure pipeline stages per brand and see them instantly reflected on the board.
4. As a rep, I can click “AI Draft Reply” and get a ready-to-send email in my voice.
5. As a rep, I receive a real-time notification when a new lead is created or a stage changes.

**End of Phase 2:** run 1 full E2E test (create brand → create lead → AI draft → stage move → notification → due touchpoint list) and fix until stable.

---

### Phase 3 — Integrations + Automation (frameworks + safe execution)
**Goal:** wire up external systems with feature flags + graceful degradation.

1. Gmail OAuth framework (no credentials hardcoded)
   - OAuth routes, token storage, refresh handling.
   - Scopes: read, send, manage labels.
   - Label strategy: “CRM/Untriaged”, “CRM/Processed”, “CRM/NeedsReview”.
   - Polling/webhook plan: start with polling; optionally add Gmail push (watch) later.
2. Inbound email processing pipeline
   - Fetch new emails → run Claude analysis → create/update lead → create draft response → optionally auto-send per brand rule.
3. Twilio SMS framework
   - Send SMS endpoint + message log.
   - Stage-trigger rules: when lead enters stage X, queue SMS step Y.
   - Manual one-off SMS from lead detail.
4. Data enrichment framework
   - Providers: Apollo + Clearbit adapters (keys later).
   - Fallback: web scrape/search module + Claude summarizer with strict source capture.
   - Store enrichment snapshots with timestamps + provenance.
5. Outreach automation v1
   - Sequence runner (job endpoint) that finds due steps and executes (email draft/send, SMS send) with rate limits.

**Phase 3 user stories**
1. As an admin, I can connect Gmail via OAuth and see connection status per user/brand.
2. As a rep, inbound franchise emails automatically appear as new leads in the right brand pipeline.
3. As a rep, I can send a manual SMS from the lead page and see it in the timeline.
4. As a manager, I can enable a stage-triggered sequence and see steps get queued.
5. As a rep, I can enrich a lead and see Apollo/Clearbit results (or fallback) with sources.

**End of Phase 3:** run E2E test (Gmail ingest → AI analyze → lead created → draft/send email → stage-trigger SMS queued/sent → enrichment) and fix until stable.

---

### Phase 4 — Team, Security, Claude-Bot API, Reporting, Hardening
1. Multi-user/team + roles
   - RBAC: admin/manager/rep; brand-level permissions.
   - Audit log for sensitive actions (send email/SMS, stage automation changes).
2. Claude Bot REST API
   - Token-based access keys + scoped permissions.
   - Endpoints: search leads, get pipeline status, move stage, create note, trigger draft/send, run enrichment.
3. Reports/analytics
   - Pipeline velocity, conversion by stage, touches per lead, time-to-first-response, rep performance.
4. Production hardening
   - Background jobs (proper scheduler), retries, dead-letter queue pattern.
   - Observability: structured logs, request IDs, metrics.
   - Safety: approval gates, per-brand automation toggles, rate limits.

**Phase 4 user stories**
1. As an admin, I can invite teammates and assign brand-level access.
2. As a manager, I can review an audit trail of who sent what and when.
3. As a user, my Claude bot can query a lead and move its stage via a secure API key.
4. As a manager, I can view a report of time-to-first-response by brand and rep.
5. As an admin, I can toggle automations per brand and set safe sending limits.

**End of Phase 4:** full regression E2E across brands + roles + bot API; fix until stable.

---

## Next Actions
1. Collect 5–10 real example franchise inquiry emails (anonymized) + 5–10 writing samples for voice matching.
2. Define 2–3 initial brands with pipeline stages + “auto-send vs draft-only” preference per brand.
3. Approve Phase 1 POC JSON schema for Claude outputs (fields + allowed actions).
4. Confirm notification transport preference (WebSockets default; SSE acceptable fallback).

---

## Success Criteria
- Claude POC returns valid structured JSON and high-quality replies in user voice across sample emails.
- V1 app supports multi-brand Kanban, lead detail timeline, AI draft replies, and real-time notifications.
- Gmail OAuth + Twilio + enrichment frameworks are implemented with safe toggles and graceful failure.
- Claude-bot REST API can securely read/act on CRM data with scoped permissions.
- End-to-end flows pass: inbound → analyze → create lead → draft/send → stage triggers → SMS/enrichment → reporting without data loss or duplicates.
