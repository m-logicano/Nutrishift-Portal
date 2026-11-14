# Feature Specification: Communications Architecture Hardening & Observability Roadmap

**Feature Branch**: `052-communications-architecture-roadmap`  
**Created**: 2026-11-11  
**Status**: Ready for Planning  
**Input**: User choice "B) Keep code-driven adapters (current approach); proceed with 5. Recommended Implementation Roadmap"

---

## 1. Overview & Business Objectives

Nutrishift Portal recently integrated Evolution API (WhatsApp on VPS), Telegram Bot API, and Chatwoot into its 4-tier provider account vault (`user_byok` → `branch_override` → `tenant_shared` → `system_default`). 

An exhaustive architecture review against the reference architecture (`mdiprove-local`) identified 4 critical (P0) gaps and several key operational enhancements. Per architectural decision **Option B**, Nutrishift Portal preserves its strongly-typed, compile-time verified code-driven channel adapters while implementing the full 5-phase roadmap:
1. **Phase 1: Security Hardening** — Fail-closed webhook HMAC/secret signature verification (Meta, Twilio, Evolution API, Telegram, Chatwoot) and dynamic explicit multi-tenant inbound routing (`422` if unattributable, zero fallback defaults).
2. **Phase 2: Observability & Resilience** — Hourly usage statistics tracking table (`communication_account_usage_stats`) anchored to `Africa/Cairo`, fail-closed Redis sliding-window rate limit enforcement, and latency-based `'degraded'` health status.
3. **Phase 4: Inbound Webhooks for Modern Channels** — Webhook processing for Evolution API (message receipts + inbound chat), Telegram Bot (`/start` deep-linking + chat inbound), and Chatwoot callbacks.
4. **Phase 3: Multi-Tenant Access Control & Quotas** — `user_access_to_provider_accounts` table enforcing doctor access levels (`SEND` vs `MANAGE`) and daily/monthly user quotas.
5. **Phase 5: Provider Metadata Table** — Database-driven provider catalog metadata table (`communication_providers`) for admin UI discovery while preserving code-driven adapters for dispatch.

---

## 2. User Scenarios & Testing

### User Story 1 — Cryptographically Verified Inbound Webhooks (Priority: P1 - Critical Security)
*As an enterprise clinic operator, I need all external webhooks from Meta and Twilio to be cryptographically verified against provider secrets so malicious third parties cannot spoof message delivery receipts or inject fraudulent patient replies.*

**Why this priority**: Without signature verification, any external actor can POST to `/api/webhooks/communications/meta_whatsapp` and tamper with message audit statuses or doctor chat notifications.

**Independent Test**: Send forged webhook POST without valid `X-Hub-Signature-256` or `X-Twilio-Signature`. Verify system rejects with 401/403. Send valid signed payload and verify message status transitions to `delivered` or `read` and correctly maps to the tenant.

**Acceptance Scenarios**:
1. **Given** an incoming Meta WhatsApp webhook, **When** `X-Hub-Signature-256` header does not match HMAC-SHA256 of raw body using account secret, **Then** respond 401 Unauthorized and log security alert.
2. **Given** an incoming Twilio webhook, **When** `X-Twilio-Signature` header does not match HMAC-SHA1 of URL + POST params using auth token, **Then** respond 403 Forbidden.
3. **Given** a valid webhook event for an outbound message, **When** payload contains message ID, **Then** dynamically resolve the message's original `tenant_id` and update status to `delivered` or `read` without using fallback `'clinic_default'`.

---

### User Story 2 — Real-Time Usage Tracking & Rate Limit Protection (Priority: P1 - Operational Reliability)
*As a clinic billing administrator, I need system-wide message volume and cost metrics recorded in hourly buckets, and outbound dispatch throttled against account rate limits so providers never block or throttle our accounts.*

**Why this priority**: Providers have strict rate limits (e.g., Evolution API 25 msg/min, Meta 80 msg/sec). Violating rate limits leads to temporary account suspension. Billing requires auditable message usage.

**Independent Test**: Dispatch 30 messages in 10 seconds against a provider account with `rate_limit_per_minute = 25`. Verify messages exceeding quota fail fast and loudly with `RATE_LIMIT_EXCEEDED` (zero cross-channel fallback). Verify `communication_account_usage_stats` reflects total, successful, failed, and cost metrics for the current `Africa/Cairo` hour.

**Acceptance Scenarios**:
1. **Given** an active provider account with `rate_limit_per_minute: 25`, **When** the 26th dispatch attempt arrives within a 60-second window, **Then** the Redis sliding-window check immediately rejects the dispatch with a loud error.
2. **Given** successful and failed message dispatches, **When** `sendMessage()` finishes, **Then** increment hourly usage counters in `communication_account_usage_stats` using atomic UPSERT.

---

### User Story 3 — Inbound Webhooks for Evolution API & Telegram (Priority: P2 - Omnichannel Experience)
*As a patient or doctor, I want to communicate via Evolution API (WhatsApp) and Telegram Bot with bi-directional message synchronization, delivery receipts, and automated account linking via Telegram deep-links.*

**Why this priority**: Omnichannel communication requires receiving incoming messages and receipts from newly added VPS providers (Evolution API & Telegram), not just Meta and Twilio.

**Acceptance Scenarios**:
1. **Given** an inbound message from Evolution API VPS, **When** received at `/api/webhooks/communications/evolution_api`, **Then** parse sender phone, look up patient record, and broadcast inbound message via SSE to the admin chat cockpit.
2. **Given** a patient clicking `https://t.me/NutrishiftBot?start=ENROLL_TOKEN`, **When** Telegram sends `/start` webhook, **Then** validate enrollment token and link Telegram `chat_id` to the patient record in MariaDB.

---

### User Story 4 — Doctor & Staff Access Governance on Provider Accounts (Priority: P2 - Enterprise Control)
*As a multi-doctor clinic director, I want to control which staff members and doctors can use specific provider accounts and set daily message quotas so shared marketing lines or private doctor numbers are protected.*

**Acceptance Scenarios**:
1. **Given** a doctor attempting to send through a restricted provider account, **When** doctor lacks a record in `user_access_to_provider_accounts` (or access level is insufficient), **Then** vault resolution rejects account or skips to next candidate.
2. **Given** a doctor with a `daily_limit` of 50 messages, **When** attempting the 51st message of the day, **Then** reject with `DAILY_USER_LIMIT_EXCEEDED`.

---

### User Story 5 — Provider Catalog Metadata & Discoverability (Priority: P3 - Extensibility)
*As a system administrator, I want an active catalog of communication providers stored in `communication_providers` table so the admin UI can dynamically list available integrations, their supported channels, and setup documentation.*

**Acceptance Scenarios**:
1. **Given** platform initialization, **When** seeder runs, **Then** insert or synchronize provider metadata records for all 9 active implemented providers (including `smtp`, excluding unimplemented stubs) with `is_active: true`, supported channels, and docs links.

---

## 3. Edge Cases & Resilience

- **EC-001: Webhook Replay Attacks**: Ensure webhook signatures are validated against fresh timestamps; reject callbacks older than 5 minutes if timestamp header present.
- **EC-002: Redis Outage during Rate Limit Check**: If Redis is temporarily unreachable, fail closed loudly by throwing `RATE_LIMITER_UNAVAILABLE` and reporting to Sentry (never fall back to in-process memory counters).
- **EC-003: Duplicate Inbound Webhooks**: Ensure inbound message and receipt updates are idempotent via `provider_message_id` lookup and MariaDB transaction checks.
- **EC-004: Telegram Deep-Link Expiration**: Patient enrollment tokens in Telegram `/start` must expire after 24 hours.

---

## 4. Requirements

### Functional Requirements
- **FR-001**: System MUST verify HMAC-SHA256 signatures for Meta WhatsApp webhooks using the account's app secret.
- **FR-002**: System MUST verify `X-Twilio-Signature` using Twilio auth token and request parameters.
- **FR-003**: System MUST dynamically resolve `tenant_id` for inbound webhook messages from recipient/sender identity or message ID lookup, failing loudly (`422`) when unattributable.
- **FR-004**: System MUST record hourly usage statistics in `communication_account_usage_stats` (total, successful, failed, cost) anchored to `Africa/Cairo`.
- **FR-005**: System MUST enforce per-account rate limits using a fail-closed Redis sliding-window counter before adapter dispatch.
- **FR-006**: System MUST support `'degraded'` health status when provider ping latency exceeds 2000ms.
- **FR-007**: System MUST provide fail-closed authenticated webhook endpoints for Evolution API, Telegram Bot, and Chatwoot.
- **FR-008**: System MUST support user-level access permissions and daily/monthly quotas via `user_access_to_provider_accounts`.
- **FR-009**: System MUST seed and maintain a `communication_providers` metadata table for active implemented adapters.
