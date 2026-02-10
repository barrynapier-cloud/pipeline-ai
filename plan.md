# plan.md (UPDATED)

## Objectives
- ✅ **Core AI flow proven end-to-end**: inbound franchise inquiry text → Claude analysis (structured JSON) + draft reply (voice-aware) → lead creation/update → pipeline stage selection → next actions suggested.
- ✅ Deliver a **V1 AI-first, multi-brand Kanban CRM** (FastAPI + React + MongoDB) with production-quality dark-mode glassmorphism/cybertech UI.
- ✅ Provide a secure **REST API surface** for external assistants (Claude desktop/web bot) to query CRM data and trigger actions.
- 🔜 Implement **integration-ready + production-safe automation** frameworks:
  - Gmail OAuth + inbox monitoring + label management
  - Twilio SMS (automated + manual)
  - Apollo.io + Clearbit enrichment adapters + scraping/AI fallback
  - Outreach automation (stage-triggered sequences, rate limits, approval gates)
- 🔜 Move toward a production-ready baseline for **security, permissions, auditability, reliability, and observability**.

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

### Phase 3 — Integrations + Automation (frameworks + safe execution) — 🔜 NEXT
**Goal:** wire up external systems with feature flags + graceful degradation; keep automations safe by default.

#### 3.1 Gmail OAuth framework (credentials plugged in later)
1. Implement OAuth routes + token storage + refresh handling.
2. Ensure scopes cover:
   - Reading Gmail
   - Sending Gmail
   - Managing labels
3. Label strategy (configurable):
   - `CRM/Untriaged`
   - `CRM/Processed`
   - `CRM/NeedsReview`
4. Start with polling for new messages; plan Gmail push (watch) as an optional upgrade.
5. Add per-brand rules:
   - Draft-only vs auto-send
   - Which labels/filters map to which brand

#### 3.2 Inbound email processing pipeline
1. Fetch new emails → normalize content → run `/api/ai/analyze-email`.
2. Lead upsert logic:
   - Detect existing by email + brand
   - Idempotency keys per message/thread
3. Create touchpoint records for inbound email.
4. Create draft response; optionally auto-send based on brand rules.
5. Apply labels to prevent reprocessing.

#### 3.3 Twilio SMS framework
1. Add Twilio settings storage:
   - Account SID, Auth Token (secure), From number
2. Endpoints:
   - Send SMS (manual)
   - Log SMS to touchpoints
3. Stage-trigger rules:
   - When lead enters stage X → queue SMS step Y
4. Safety:
   - Quiet hours
   - Rate limiting
   - Opt-out keywords + compliance logging

#### 3.4 Data enrichment framework
1. Provider adapters (keys added later):
   - Apollo.io adapter (person/company search)
   - Clearbit adapter (person/company enrichment)
2. Fallback enrichment:
   - Web scraping/search + Claude summarizer
   - Strict source capture + provenance metadata
3. Store enrichment snapshots with timestamps and provider/source attribution.

#### 3.5 Outreach automation v1
1. Sequence runner job (initially manual trigger; later scheduled worker):
   - Find due sequence steps
   - Draft/send email and send SMS via provider
   - Rate limits + retries + failure logging
2. Human-in-the-loop gates:
   - Require approval for first contact or high-risk stages
   - Brand-level toggle: auto-send vs draft-only

**Phase 3 user stories**
1. As an admin, I can connect Gmail via OAuth and see connection status.
2. As a rep, inbound franchise emails automatically become leads in the correct brand pipeline.
3. As a rep, I can send manual SMS and see it in the lead timeline.
4. As a manager, I can enable stage-trigger sequences and see steps queued.
5. As a rep, I can enrich a lead using Apollo/Clearbit or fallback with sources.

**End of Phase 3:** run E2E (Gmail ingest → AI analyze → lead upsert → draft/send → stage triggers → SMS + enrichment) and fix until stable.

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

#### 4.2 Claude Bot REST API (external assistant integration)
1. Formalize and document bot endpoints (already scaffolded in V1):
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

#### 4.3 Reporting/analytics expansion
1. Pipeline velocity + stage conversion rates by brand.
2. Touches per lead + time-to-first-response.
3. Rep/team performance dashboards.
4. Sequence performance: open/click/reply rates (once Gmail send tracking is wired).

#### 4.4 Production hardening
1. Background job runner (scheduler/worker): retries, backoff, DLQ pattern.
2. Observability:
   - structured logs
   - request IDs
   - basic metrics
3. Safety:
   - sending limits
   - sandbox mode
   - per-brand automation toggles

**Phase 4 user stories**
1. As an admin, I can invite teammates and assign brand-level access.
2. As a manager, I can review an audit trail of sensitive actions.
3. As a user, my Claude bot can securely query and act via scoped API keys.
4. As a manager, I can see time-to-first-response and conversion reports.
5. As an admin, I can enforce safe sending limits and approval gates.

**End of Phase 4:** full regression E2E across brands + roles + bot API; fix until stable.

---

## Next Actions (Updated)
1. **Phase 3 kickoff**: confirm Gmail polling vs push preference (default: polling first).
2. Add placeholder UI in Admin/Settings for:
   - Gmail OAuth connect button
   - Twilio settings inputs
   - Apollo/Clearbit API key inputs
3. Define initial per-brand automation policies:
   - draft-only vs auto-send
   - stage-trigger mapping to sequences
4. Provide (anonymized) sample inbound emails + 5–10 writing samples to refine “voice matching” prompts in production.
5. Decide on compliance defaults for SMS:
   - opt-out handling
   - quiet hours
   - sending limits

---

## Success Criteria (Updated)
- ✅ Phase 1: Claude POC consistently returns valid structured JSON + high-quality drafts.
- ✅ Phase 2: V1 app supports multi-brand Kanban, lead detail timeline, AI assistant, notifications, templates/sequences, reports, admin center, and bot API keys; **100% test pass rate achieved**.
- 🔜 Phase 3: Gmail OAuth + Twilio + Apollo/Clearbit frameworks implemented with feature flags, graceful failures, and safe defaults.
- 🔜 Phase 4: RBAC + audit logs + scoped bot API keys + advanced analytics + production job runner.
- End-to-end flows pass reliably: inbound → analyze → upsert → draft/send → stage triggers → SMS/enrichment → reporting without duplicates or silent failures.
