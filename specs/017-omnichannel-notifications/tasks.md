# Tasks: Omnichannel Notifications & Autonomous Communications Subsystem

**Feature Branch**: `017-omnichannel-notifications`  
**Input**: Design documents from `/specs/017-omnichannel-notifications/`  
**Prerequisites**: `plan.md`, `spec.md`, `research.md`, `data-model.md`, `contracts/`  

---

## Format: `- [ ] [TaskID] [P?] [Story?] Description with exact file path`

- **[P]**: Can run in parallel (different files, no dependencies on incomplete tasks)
- **[Story]**: User story identifier (`[US1]`, `[US2]`, `[US3]`, `[US4]`, `[US5]`)
- Strictly organized by user story for independent implementation and testability

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Core cryptographic security, queuing configuration, and centralized dictionary setup.

- [X] T001 Implement AES-256-GCM encryption and decryption vault helpers with tenant-scoped Additional Authenticated Data (AAD) in `src/lib/crypto/vault.ts`
- [X] T002 [P] Configure BullMQ queue definitions, Redis connection clients, and priority queue constants in `src/config/communications.ts` and `src/lib/queue/client.ts`
- [X] T003 [P] Define notification priorities, categories (`'appointment' | 'clinical' | 'billing' | 'system' | 'general'`), and retention limits in `src/config/notifications.ts`
- [X] T004 [P] Create Arabic and English notification & communication copywriting dictionaries in `src/copy/notifications.ar.ts` and `src/copy/notifications.en.ts`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Data persistence, provider credential schemas, 3-tier resolver, and adapter registry. MUST be complete before user stories begin.

- [X] T005 Setup database table schemas for `communication_provider_accounts`, `communication_messages`, `communication_campaigns`, `communication_campaign_recipients`, `in_app_notifications`, and `user_notification_preferences` with MariaDB `DATETIME` local timestamps in `src/server/db/schema.ts`
- [X] T006 [P] Implement core TypeScript types and strict Zod validation schemas for provider accounts (`MetaWhatsAppConfigSchema`, `TwilioConfigSchema`, `ResendConfigSchema`, `SmtpConfigSchema`, `InfobipSmsConfigSchema`) in `src/modules/communications/domain/provider-account.types.ts`
- [X] T007 [P] Implement provider account repository with database queries and encrypted credential serialization in `src/modules/communications/infrastructure/provider-account.repo.ts`
- [X] T008 Implement 3-tier hierarchical provider account resolver (`User BYOK` ➔ `Tenant Shared` ➔ `Platform Default`) in `src/modules/communications/application/provider-vault.service.ts`
- [X] T009 [P] Implement abstract `IChannelAdapter` base interface and runtime adapter registry in `src/modules/communications/infrastructure/provider-adapter.registry.ts`

**Checkpoint**: Core foundation and security vault ready. User story implementation can now begin.

---

## Phase 3: User Story 1 - Autonomous Communications API & Provider Gateway (Priority: P1) 🎯 MVP

**Goal**: Standalone `communications.sendMessage()` and `communications.sendBatch()` API delivering via pluggable channel adapters (WhatsApp, SMS, Email) using dynamically resolved BYOK credentials, completely independent of notifications.

**Independent Test**: Call `communications.sendMessage()` with test payload; verify provider resolution, mock dispatch, and delivery audit record written to `communication_messages`.

### Tests for User Story 1
- [X] T010 [P] [US1] Unit test for provider vault account resolution and AES-256-GCM decryption in `test/modules/communications/provider-vault.test.ts`
- [X] T011 [P] [US1] Contract test for channel adapter interface compliance in `test/modules/communications/channel-adapter.test.ts`

### Implementation for User Story 1
- [X] T012 [P] [US1] Implement Meta WhatsApp Cloud API channel adapter in `src/modules/communications/infrastructure/adapters/meta-whatsapp.adapter.ts`
- [X] T013 [P] [US1] Implement Twilio SMS and WhatsApp channel adapters in `src/modules/communications/infrastructure/adapters/twilio.adapter.ts`
- [X] T014 [P] [US1] Implement Resend and Custom SMTP email channel adapters in `src/modules/communications/infrastructure/adapters/email.adapter.ts`
- [X] T015 [US1] Implement delivery audit log repository for `communication_messages` with status `'queued' | 'dispatched' | 'delivered' | 'failed' | 'read'` in `src/modules/communications/infrastructure/communication-message.repo.ts`
- [X] T016 [US1] Implement standalone `CommunicationService` exposing `sendMessage()` and `sendBatch()` in `src/modules/communications/application/communication.service.ts`
- [X] T017 [US1] Implement BullMQ worker consumer executing outbound message dispatches with retry policy and DLQ in `src/modules/communications/infrastructure/worker.ts`
- [X] T018 [US1] Integration test verifying standalone `communications.sendMessage()` end-to-end dispatch and audit logging in `test/modules/communications/communication-service.test.ts`

**Checkpoint**: Autonomous Communications Subsystem is fully functional and testable independently.

---

## Phase 4: User Story 2 - In-App Notification Center & Real-Time SSE Stream (Priority: P1)

**Goal**: In-App notification feed: persistent MariaDB inbox, real-time Server-Sent Events stream, bell icon with live unread counter, sliding drawer, and mark-as-read state.

**Independent Test**: Connect SSE stream via `/api/notifications/stream`, insert notification, verify instant push event (< 300ms), then trigger mark-as-read server action and verify badge decrements.

### Tests for User Story 2
- [X] T019 [P] [US2] Contract and integration test for SSE notification streaming in `test/modules/notifications/sse-stream.test.ts`

### Implementation for User Story 2
- [X] T020 [P] [US2] Implement MariaDB persistence repository for `in_app_notifications` with read/dismiss filters in `src/modules/notifications/infrastructure/in-app-notification.repo.ts`
- [X] T021 [US2] Implement Redis Pub/Sub SSE broker for fan-out to active browser sessions in `src/modules/notifications/infrastructure/sse-broker.ts`
- [X] T022 [US2] Implement Next.js 16 SSE Route Handler with connection keep-alive in `src/app/api/notifications/stream/route.ts`
- [X] T023 [US2] Implement In-App Feed Application Service (`getFeed`, `markAsRead`, `markAllAsRead`, `dismiss`) in `src/modules/notifications/application/in-app-feed.service.ts`
- [X] T024 [P] [US2] Build `NotificationBell.tsx` widget with animated unread count badge in `src/components/notifications/NotificationBell.tsx`
- [X] T025 [US2] Build `NotificationDrawer.tsx` slide-out drawer with tabbed views (All / Unread) in `src/components/notifications/NotificationDrawer.tsx`
- [X] T026 [P] [US2] Build `NotificationItem.tsx` card component with deep link routing and dismissal in `src/components/notifications/NotificationItem.tsx`

**Checkpoint**: In-App Notification Center works in real-time independently of external channels.

---

## Phase 5: User Story 3 - Omnichannel Event Orchestration & Preferences (Priority: P2)

**Goal**: Clinical domain event ingestion (`notify()`), user preferences evaluation (`user_notification_preferences`), fan-out to in-app AND external channels via `communications.sendMessage()`.

**Independent Test**: Publish `appointment.delayed` event for user with WhatsApp enabled; verify In-App record created and `communications.sendMessage()` called with correlation ID.

### Tests for User Story 3
- [X] T027 [P] [US3] Unit test for user preference matching and channel fan-out rules in `test/modules/notifications/preference-engine.test.ts`

### Implementation for User Story 3
- [X] T028 [P] [US3] Implement user notification preferences repository and Zod schemas in `src/modules/notifications/infrastructure/user-preference.repo.ts`
- [X] T029 [US3] Implement Preference Engine evaluating quiet hours and channel opt-ins in `src/modules/notifications/domain/preference-engine.ts`
- [X] T030 [US3] Implement `NotificationOrchestrator` service integrating In-App persistence and delegating external delivery to `CommunicationService` in `src/modules/notifications/application/orchestrator.service.ts`
- [X] T031 [P] [US3] Build `NotificationPreferencesModal.tsx` settings component in `src/components/notifications/NotificationPreferencesModal.tsx`
- [X] T032 [US3] End-to-end integration test verifying event intake, In-App storage, and external communication handoff in `test/modules/notifications/orchestrator.test.ts`

**Checkpoint**: Event orchestration dynamically routes between In-App and Communications.

---

## Phase 6: User Story 4 - Mass Broadcasts & Patient Campaigns (Priority: P2)

**Goal**: Scheduled bulk marketing and educational broadcasts across WhatsApp/SMS/Email with recipient segmentation and token-bucket throttling.

**Independent Test**: Launch a campaign targeting test cohort; verify batch queuing in BullMQ, rate limiting, and progress tracking.

### Tests for User Story 4
- [X] T033 [P] [US4] Unit test for campaign batching and token-bucket rate limiter in `test/modules/communications/campaign-runner.test.ts`

### Implementation for User Story 4
- [X] T034 [P] [US4] Implement campaign repository for `communication_campaigns` and `communication_campaign_recipients` in `src/modules/communications/infrastructure/campaign.repo.ts`
- [X] T035 [US4] Implement Campaign Runner Service with recipient batching and token-bucket throttler in `src/modules/communications/application/campaign-runner.service.ts`
- [X] T036 [US4] Implement Next.js Server Actions for campaign creation and scheduling in `src/actions/campaigns.ts`
- [X] T037 [P] [US4] Build `CampaignComposerModal.tsx` UI with recipient filter and channel selector in `src/components/communications/CampaignComposerModal.tsx`
- [X] T038 [US4] Integration test verifying campaign lifecycle (draft ➔ scheduled ➔ processing ➔ completed) in `test/modules/communications/campaign-lifecycle.test.ts`

**Checkpoint**: Campaigns run at scale with rate-limiting and audit tracking.

---

## Phase 7: User Story 5 - Dynamic Multi-Tenant BYOK Vault & Fail Loud DLQ (Priority: P2)

**Goal**: BYOK provider management UI with AES-256-GCM encryption, health check probing, webhook ingestion, and Sentry DLQ alerting.

**Independent Test**: Add BYOK account in UI, verify encryption in database, simulate provider 500 error, verify retry and DLQ transition.

### Tests for User Story 5
- [X] T039 [P] [US5] Unit test for provider credential encryption with AAD validation in `test/lib/crypto/vault.test.ts`

### Implementation for User Story 5
- [X] T040 [P] [US5] Implement provider health check runner in `src/modules/communications/application/provider-health.service.ts`
- [X] T041 [US5] Implement webhook route handlers for Meta WhatsApp and Twilio delivery receipts in `src/app/api/webhooks/communications/[provider]/route.ts`
- [X] T042 [P] [US5] Build `ProviderAccountForm.tsx` modal with encrypted credential submission in `src/components/communications/ProviderAccountForm.tsx`
- [X] T043 [US5] Build `ProviderAccountsView.tsx` management screen in `src/app/(dashboard)/admin/communications/providers/views/ProviderAccountsView.tsx`
- [X] T044 [US5] Implement BullMQ Dead Letter Queue monitor with Sentry alert integration in `src/modules/communications/infrastructure/dlq-monitor.ts`

**Checkpoint**: Zero hardcoding, full BYOK encryption, and automated DLQ alerting active.

---

## Phase 8: Polish & Cross-Cutting Concerns

**Purpose**: Documentation, quickstart validation, and full quality gate compliance.

- [X] T045 [P] Add JSDoc documentation and usage guides for `notify()` and `communications.sendMessage()` in `src/modules/communications/README.md` and `src/modules/notifications/README.md`
- [X] T046 Execute quickstart validation scenarios from `specs/017-omnichannel-notifications/quickstart.md`
- [X] T047 Run full verification gate: `pnpm lint && pnpm type-check && pnpm test && pnpm build`

---

## Phase 9: Distributed Multi-Instance Redis SSE Bridge (Production Scaling)

**Purpose**: Transition `NotificationSseBroker` from in-process `EventEmitter` to multi-pod distributed Redis Pub/Sub architecture with node isolation, channel reference counting, zero-duplication local delivery, and leak-free connection teardown.

- [X] T048 [P] Configure dedicated Redis Pub/Sub publisher and subscriber connection factories with auto-reconnect in `src/lib/redis/client.ts`
- [X] T049 [US2] Upgrade `NotificationSseBroker` with Redis Pub/Sub bridge, node origin tagging, channel ref-counting, and graceful cleanup in `src/modules/notifications/infrastructure/sse-broker.ts`
- [X] T050 [US2] Verify `src/app/api/notifications/stream/route.ts` registers SSE connection abort handlers for leak-free unsubscribe
- [X] T051 [P] [US2] Create integration tests verifying multi-node Redis message delivery, channel ref-counting, and teardown in `test/modules/notifications/redis-sse-broker.test.ts`
- [X] T052 Run full verification gate: `pnpm lint && pnpm type-check && pnpm test && pnpm build`

---

## Phase 10: Pluggable Production MariaDB Pool Executor (Priority 1)

**Purpose**: Connect repository data access to a production-grade MariaDB pool with parameterized queries, transactions, and datetime compliance, maintaining in-memory driver fallback for unit tests.

- [X] T053 [P] Add `mysql2` dependency to `package.json` (types built-in)
- [X] T054 [P] Implement MariaDB connection pool singleton and health ping helper in `src/server/db/pool.ts`
- [X] T055 Upgrade `ProviderAccountRepository` to execute parameterized SQL queries against `communication_provider_accounts` in `src/modules/communications/infrastructure/provider-account.repo.ts`
- [X] T056 Upgrade `CommunicationMessageRepository` to execute parameterized SQL queries against `communication_messages` in `src/modules/communications/infrastructure/communication-message.repo.ts`
- [X] T057 Upgrade `InAppNotificationRepository` to execute parameterized SQL queries against `in_app_notifications` in `src/modules/notifications/infrastructure/in-app-notification.repo.ts`
- [X] T058 Upgrade `CampaignRepository` to execute parameterized queries and transactions on `communication_campaigns` and `communication_campaign_recipients` in `src/modules/communications/infrastructure/campaign.repo.ts`
- [X] T059 [P] Add unit and integration tests verifying SQL query generation, parameter binding, and timezone compliance in `test/modules/communications/mariadb-pool.test.ts`

---

## Phase 11: Meta WhatsApp HSM Template Catalog Synchronization (Priority 2)

**Purpose**: Automate discovery, schema validation, and dynamic variable mapping for approved Meta WhatsApp Business templates directly from Meta Graph API.

- [X] T060 [P] Create WhatsApp HSM template domain models and Zod validation schemas in `src/modules/communications/domain/whatsapp-template.types.ts`
- [X] T061 Implement `WhatsAppTemplateService` with Meta Graph API client, Redis caching (1h TTL), and variable extractor in `src/modules/communications/application/whatsapp-template.service.ts`
- [X] T062 Create `getWhatsAppTemplatesAction` server action with BYOK account decryption in `src/actions/campaigns.ts`
- [X] T063 Enhance `CampaignComposerModal.tsx` to dynamically render approved template dropdown, message preview, and variable parameter inputs
- [X] T064 [P] Add unit tests for template parsing, variable extraction, and cache invalidation in `test/modules/communications/whatsapp-template.test.ts`

---

## Phase 12: Interactive Two-Way Doctor-Patient Chat UI (Priority 3)

**Purpose**: Real-time conversational messaging console for clinic doctors and receptionists to view incoming patient replies and dispatch replies.

- [X] T065 [P] Create conversational chat contracts and types in `specs/017-omnichannel-notifications/contracts/chat-service.contract.ts`
- [X] T066 Enhance inbound webhooks to publish `COMMUNICATION_INBOUND_RECEIVED` to `notificationSseBroker` in `src/app/api/webhooks/communications/[provider]/route.ts`
- [X] T067 Implement conversational chat server actions (`getConversationsAction`, `getConversationThreadAction`, `sendChatMessageAction`) in `src/actions/communications.ts`
- [X] T068 [P] Build reusable `ChatConversationList.tsx` and `ChatMessageThread.tsx` components in `src/components/communications/`
- [X] T069 Build `DoctorPatientChatView.tsx` and register App Router nested route in `src/app/(dashboard)/admin/communications/chat/page.tsx`
- [X] T070 [P] Add unit and component integration tests for conversational threading and incoming webhook dispatch in `test/modules/communications/chat-view.test.ts`

---

## Phase 13: PDF Document & Media Attachment Engine (Priority 4)

**Purpose**: Support binary document attachments (personalized diet meal plan PDFs, lab scan summaries, billing receipts) across WhatsApp and Email.

- [X] T071 [P] Implement `attachment-uploader.ts` with strict MIME and size validation in `src/lib/media/attachment-uploader.ts`
- [X] T072 Update `meta-whatsapp.adapter.ts` to support document/media binary uploads and dispatch
- [X] T073 Update `email.adapter.ts` to support base64 buffer attachments in Resend and SMTP transports
- [X] T074 [P] Add integration tests verifying attachment validation, Base64 conversion, and mock vendor upload in `test/modules/communications/media-attachment.test.ts`

---

## Phase 14: Rule-Governed Non-Silent Fallback Matrix (Priority 5)

**Purpose**: Pre-authorized, policy-governed channel escalation chains (e.g. WhatsApp ➔ SMS after timeout) with full audit logging and Sentry alerts.

- [X] T075 [P] Define `ESCALATION_POLICIES` and schema validation in `src/config/communications.ts`
- [X] T076 Implement fallback dispatcher in `src/modules/communications/application/communication.service.ts` with explicit `fallback_reason` audit logging
- [X] T077 [P] Create integration test verifying that primary failure is preserved, secondary dispatch occurs, and Sentry alert fires in `test/modules/communications/fallback-matrix.test.ts`
- [X] T078 Run full verification gate: `pnpm lint && pnpm type-check && pnpm test && pnpm build`


---

## Dependencies & Execution Order

### Phase Dependencies
- **Phase 1 (Setup)**: Can start immediately.
- **Phase 2 (Foundational)**: Depends on Phase 1. Blocks all User Stories.
- **Phase 3 (User Story 1 - Communications API)**: Can start after Phase 2. Forms the core communications MVP.
- **Phase 4 (User Story 2 - In-App Feed)**: Can start after Phase 2 in parallel with Phase 3 (different files).
- **Phase 5 (User Story 3 - Omnichannel Orchestrator)**: Depends on Phase 3 and Phase 4.
- **Phase 6 (User Story 4 - Campaigns)**: Depends on Phase 3.
- **Phase 7 (User Story 5 - BYOK UI & DLQ)**: Depends on Phase 3.
- **Phase 8 (Polish)**: Runs after desired user stories are complete.

### Parallel Opportunities
- In Phase 1: `T002`, `T003`, `T004` can run in parallel.
- In Phase 2: `T006`, `T007`, `T009` can run in parallel.
- In Phase 3 (US1): `T010`, `T011`, `T012`, `T013`, `T014` can run in parallel.
- In Phase 4 (US2): `T019`, `T020`, `T024`, `T026` can run in parallel.
- Phase 3 (Communications) and Phase 4 (In-App Feed) can be developed completely in parallel by separate agents/engineers!

---

## Implementation Strategy: MVP First

1. **Step 1**: Complete Phase 1 (Setup) + Phase 2 (Foundational).
2. **Step 2 (MVP Delivery)**: Implement Phase 3 (User Story 1 - Autonomous Communications Gateway). This immediately enables direct messaging, OTPs, and invoices.
3. **Step 3 (Portal Experience)**: Implement Phase 4 (User Story 2 - In-App Notification Center).
4. **Step 4 (Omnichannel Fusion)**: Connect them in Phase 5 (User Story 3 - Orchestrator & Preferences).
5. **Step 5 (Advanced Scale)**: Add Phase 6 (Campaigns) and Phase 7 (BYOK UI & DLQ).
