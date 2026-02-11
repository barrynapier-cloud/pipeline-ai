# plan.md (UPDATED)

## Objectives
- ✅ **Core AI flow proven end-to-end**: inbound franchise inquiry text → Claude analysis (structured JSON) + draft reply (voice-aware) → lead creation/update → pipeline stage selection → next actions suggested.
- ✅ Deliver a **V1 AI-first, multi-brand Kanban CRM** (FastAPI + React + MongoDB) with production-quality dark-mode glassmorphism/cybertech UI.
- ✅ Provide a **REST API surface** for external assistants (Claude desktop/web bot) to query CRM data and trigger actions.
- ✅ Deliver **Phase 3 integration frameworks** with safe defaults + graceful degradation:
  - ✅ Google OAuth (Gmail) with **configurable redirect URI** (default `http://localhost:49152`)
  - ✅ Microsoft OAuth (Outlook) with configurable redirect URI
  - ✅ Gmail fetch/send/labels/modify + Outlook fetch/send
  - ✅ Twilio SMS send + test-connection + logging
  - ✅ Apollo.io + Clearbit enrichment adapters + **AI fallback always available**
  - ✅ Inbound email processing pipeline (fetch → AI analyze → create/update lead → touchpoint → notification)
  - ✅ Integration configuration UI in Settings (secrets masked)
- 🔜 Move toward production-ready baseline for **security, permissions, auditability, reliability, and observability** (Phase 4).

---

## Implementation Steps

### Phase 1 — Core Workflow POC (isolation; don’t proceed until stable) — ✅ COMPLETE
**Goal:** validate the hardest, failure-prone pieces: Claude quality/format + voice matching + deterministic pipeline/action outputs.

**Completed work**
1. Built and executed Claude POC using Emergent LLM key and Anthropic model (`claude-4-sonnet-20250514`).
2. Validated structured JSON output reliability for:
   - Inbound email analysis → lead fields, stage recommendation + rationale, next actions, confidence, tags.
   - Voice matching → style guide + response generation.
   - Action planning → action list with idempotency keys and consistency across runs.
   - Low-quality email handling → conservative scoring and safe defaults.
3. Iterated prompts + parsing until outputs were consistently parseable and useful.

**Artifacts**
- POC test script: `/app/tests/test_core.py`

**Phase 1 user stories** (met)
1. ✅ Paste an inbound email and get structured lead + recommended stage.
2. ✅ Generate a reply matching writing style samples.
3. ✅ See rationale/confidence for stage decisions.
4. ✅ Rerun without duplicates using idempotency patterns.
5. ✅ Draft-only mode supported by keeping execution separate from suggestion outputs.

---

### Phase 2 — V1 App Development (MVP; core-first; minimal but end-to-end) — ✅ COMPLETE
**Goal:** working CRM around the proven Claude core; deliver a usable AI-first pipeline UI.

**Completed work**
1. Backend (FastAPI + MongoDB)
   - Implemented core resources and endpoints for:
     - Brands (CRUD + pipeline stages)
     - Leads (CRUD, kanban queries, stage moves)
     - Touchpoints (notes + system events)
     - Templates (CRUD)
     - Sequences (CRUD)
     - Notifications (create/list/mark-read)
     - Reports (pipeline + activity)
     - Admin (users)
     - Settings placeholders (integration settings)
     - Writing samples
     - Bot API (API key–gated endpoints for lead/pipeline queries + actions)
   - AI endpoints (Claude): email analysis, draft reply, suggest actions, enrich lead (AI-estimated)

2. Frontend (React)
   - Dark mode by default, **glassmorphism + Tron/cybertech** aesthetic per design guidelines.
   - App shell: Sidebar + Topbar with brand switcher + notifications.
   - Main dashboard: Kanban-style pipeline per brand.
   - Lead detail: timeline + AI assistant panel (Draft / Actions / Enrich).
   - Pages delivered: Brands, Templates, Sequences, Reports, Admin, Settings.

3. Testing & quality
   - Automated/manual verification of end-to-end flow.
   - Testing agent report: **100% pass rate** (backend + frontend).

**Artifacts**
- Backend:
  - `/app/backend/server.py`
  - `/app/backend/ai_service.py`
- Frontend:
  - `/app/frontend/src/pages/*`
  - `/app/frontend/src/components/layout/*`
  - UI theme tokens + styling: `/app/frontend/src/index.css`, `/app/frontend/src/App.css`
- Design system: `/app/design_guidelines.md`
- Test report: `/app/test_reports/iteration_1.json`

**Phase 2 user stories** (met)
1. ✅ Select a brand and see Kanban pipeline with all leads.
2. ✅ Open a lead and view unified activity timeline.
3. ✅ Configure pipeline stages per brand.
4. ✅ Generate AI draft replies and AI suggestions.
5. ✅ Receive notifications for new leads and stage changes.

**End of Phase 2:** ✅ achieved; full E2E validation complete.

---

### Phase 3 — Integrations + Automation (frameworks + safe execution) — ✅ COMPLETE
**Goal:** wire up external systems with feature flags + graceful degradation; keep automations safe by default.

#### 3.1 OAuth frameworks (Google + Microsoft) with configurable redirect URI — ✅ COMPLETE
1. ✅ Implemented OAuth routes + token storage + refresh handling.
2. ✅ Supported both providers:
   - Google OAuth (Gmail)
   - Microsoft OAuth (Outlook)
3. ✅ **Redirect URI correctness & configurability**
   - Redirect URI is configurable via Settings UI and backend settings.
   - Default redirect URI (when no base URL configured):
     - `http://localhost:49152/api/oauth/google/callback`
     - `http://localhost:49152/api/oauth/microsoft/callback`
   - Documented in UI and API responses that redirect URI must **EXACTLY match** what’s registered in:
     - Google Cloud Console (OAuth client “Authorized redirect URIs”)
     - Azure Portal (App Registration “Redirect URIs”)
4. ✅ Added OAuth status endpoint that reports connection state + effective redirect URIs.

**Artifacts**
- `/app/backend/oauth_service.py`
- Endpoints:
  - `GET /api/oauth/google/start`
  - `GET /api/oauth/google/callback`
  - `POST /api/oauth/google/disconnect`
  - `GET /api/oauth/microsoft/start`
  - `GET /api/oauth/microsoft/callback`
  - `POST /api/oauth/microsoft/disconnect`
  - `GET /api/oauth/status`

#### 3.2 Email services (Gmail + Outlook) — ✅ COMPLETE
1. ✅ Gmail service: fetch messages, send messages, list labels, modify labels.
2. ✅ Outlook service (Microsoft Graph): fetch messages, send messages.
3. ✅ Error handling for unconfigured / disconnected providers.

**Artifacts**
- `/app/backend/email_service.py`
- Endpoints:
  - `GET /api/email/fetch`
  - `POST /api/email/send`
  - `GET /api/email/labels`

#### 3.3 Twilio SMS framework — ✅ COMPLETE
1. ✅ Twilio settings storage: Account SID, Auth Token, From number.
2. ✅ Endpoints:
   - Manual SMS send
   - Test connection
   - SMS log retrieval
3. ✅ SMS logging + touchpoint creation + lead last-touch update.

**Artifacts**
- `/app/backend/sms_service.py`
- Endpoints:
  - `POST /api/sms/send`
  - `POST /api/sms/test-connection`
  - `GET /api/sms/log`

#### 3.4 Data enrichment framework (Apollo + Clearbit + AI fallback) — ✅ COMPLETE
1. ✅ Provider adapters:
   - Apollo.io enrichment adapter
   - Clearbit enrichment adapter
2. ✅ AI fallback enrichment always available when paid providers are not configured.
3. ✅ Enrichment snapshots stored for provenance.
4. ✅ Updated `/api/ai/enrich-lead` to use provider-aware enrichment (Apollo/Clearbit) before AI fallback.

**Artifacts**
- `/app/backend/enrichment_service.py`
- Endpoints:
  - `POST /api/enrich/lead`
  - `POST /api/ai/enrich-lead` (now provider-aware)

#### 3.5 Inbound email processing pipeline — ✅ COMPLETE (Framework v1)
1. ✅ Fetch unread emails (Google or Microsoft) → normalize content.
2. ✅ Run AI analysis → create or update lead.
3. ✅ Create inbound email touchpoint.
4. ✅ Create notification for newly created leads.
5. ✅ Safe behavior by default when providers are not connected.

**Artifacts / Endpoints**
- `POST /api/email/process-inbox`

#### 3.6 Integration configuration UI + secrets masking — ✅ COMPLETE
1. ✅ Settings page updated with **Integrations / Voice Training / Profile** tabs.
2. ✅ Users can configure:
   - OAuth Redirect Base URL (to control redirect URIs)
   - Google OAuth credentials (client ID/secret)
   - Microsoft OAuth credentials (client ID/secret/tenant)
   - Twilio credentials
   - Apollo/Clearbit API keys
3. ✅ Secrets are masked in API responses (`***configured***`) and not leaked to frontend.
4. ✅ Lead detail page includes new **Send** tab with:
   - Email form
   - SMS form
   - Proper disable states and guidance when integrations are unconfigured.

**Artifacts**
- `/app/frontend/src/pages/Settings.jsx`
- `/app/frontend/src/pages/LeadDetail.jsx`
- Test report: `/app/test_reports/iteration_2.json`

**Phase 3 testing status**
- ✅ 47/47 backend tests passed
- ✅ Frontend integration UI tested and validated
- ✅ Graceful unconfigured states validated for OAuth/Twilio/Email

---

### Phase 4 — Team, Security, Claude-Bot API, Reporting, Hardening — 🔜 NEXT
**Goal:** production hardening: RBAC, auditing, secure bot access, observability, and advanced analytics.

#### 4.1 Multi-user/team + roles (RBAC)
1. Implement brand-level permissions for roles:
   - admin / manager / rep
2. Secure sensitive operations:
   - Sending email/SMS
   - Automation toggles
   - Stage movement rules
3. Audit log for:
   - Outbound communications
   - Automation executions
   - Data enrichment pulls

#### 4.2 Claude Bot REST API hardening (external assistant integration)
1. Formalize and document bot endpoints (already scaffolded):
   - search leads
   - pipeline status
   - move stage
   - add note
   - trigger AI draft
   - trigger enrichment
2. Add scoped API keys:
   - per-key permissions (read-only vs write)
   - expiration/rotation
   - request logging + throttling
3. Add bot-safe action policy:
   - require confirmations for send actions
   - per-brand restrictions

#### 4.3 Outreach automation productionization
1. Sequence runner as background jobs (scheduler/worker) rather than manual triggers.
2. Rate limits, retries, and human approval gates.
3. Quiet hours and compliance features for SMS.

#### 4.4 Reporting/analytics expansion
1. Pipeline velocity + stage conversion rates by brand.
2. Touches per lead + time-to-first-response.
3. Rep/team performance dashboards.
4. Sequence performance metrics (open/click/reply) once email tracking is wired.

#### 4.5 Production hardening
1. Background job runner (scheduler/worker): retries, backoff, DLQ pattern.
2. Observability:
   - structured logs
   - request IDs
   - basic metrics
3. Safety:
   - sending limits
   - sandbox mode
   - per-brand automation toggles
4. Secrets management:
   - move provider secrets to encrypted store / vault pattern (future)

**Phase 4 user stories**
1. As an admin, I can invite teammates and assign brand-level access.
2. As a manager, I can review an audit trail of sensitive actions.
3. As a user, my Claude bot can securely query and act via scoped API keys.
4. As a manager, I can see time-to-first-response and conversion reports.
5. As an admin, I can enforce safe sending limits and approval gates.

**End of Phase 4:** full regression E2E across brands + roles + bot API; fix until stable.

---

## Next Actions (Updated)
1. Phase 4 kickoff: decide RBAC scope (brand-level vs pipeline-level permissions) and roles.
2. Add audit log UI (Admin) + export.
3. Harden bot API keys:
   - scoped permissions
   - rotation
   - throttling
4. Add background worker for sequence execution + inbox processing schedules.
5. Add SMS compliance defaults:
   - opt-out keywords and suppression list
   - quiet hours
   - sending limits
6. Improve Gmail processing:
   - Gmail label creation + apply processed labels
   - Idempotency per Gmail message/thread ID

---

## Success Criteria (Updated)
- ✅ Phase 1: Claude POC consistently returns valid structured JSON + high-quality drafts.
- ✅ Phase 2: V1 app supports multi-brand Kanban, lead detail timeline, AI assistant, notifications, templates/sequences, reports, admin center, and bot API keys; **100% test pass rate achieved**.
- ✅ Phase 3: OAuth (Google+Microsoft) + Twilio + Apollo/Clearbit frameworks implemented with feature flags, secrets masking, graceful failures, and safe defaults; **100% test pass rate achieved (47/47)**.
- 🔜 Phase 4: RBAC + audit logs + scoped bot API keys + advanced analytics + production job runner.
- End-to-end flows pass reliably: inbound → analyze → upsert → draft/send → stage triggers → SMS/enrichment → reporting without duplicates or silent failures.
