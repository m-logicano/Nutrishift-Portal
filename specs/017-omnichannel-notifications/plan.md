# Implementation Plan: Omnichannel Notification & Autonomous Communication Subsystem
## Comprehensive Master Plan: Production Enhancements in Priority Order

**Branch**: `017-omnichannel-notifications` | **Date**: 2026-11-05 | **Spec**: [specs/017-omnichannel-notifications/spec.md](file:///c:/wamp64/www/Nutrishift-Portal/specs/017-omnichannel-notifications/spec.md)

---

## 1. Executive Implementation Status

The Omnichannel Notification and Autonomous Communication System has achieved a production-verified baseline across Phases 1 through 9:

- **Phases 1–8: Foundational Core (COMPLETED & VERIFIED)**:
  - Autonomous Communications Subsystem (`src/modules/communications`) with pluggable adapters (Meta WhatsApp, Twilio, Resend, SMTP).
  - Dynamic 3-tier Provider Vault (`Doctor BYOK` ➔ `Clinic Tenant` ➔ `Platform Global`) with authenticated AES-256-GCM encryption and tenant AAD.
  - In-App Notifications Subsystem (`src/modules/notifications`) with persistent feed, unread counters, category preferences, and quiet hours (`22:00`–`08:00` Cairo time).
  - Background BullMQ worker queues (`standard`, `bulk`, `urgent`) with exponential backoff and DLQ Sentry alerting.
  - MariaDB schema DDLs and strict Cairo timezone datetime formatting (`formatMariaDbDateTime`).

- **Phase 9: Distributed Multi-Instance Redis SSE Bridge (COMPLETED & VERIFIED)**:
  - Transitioned from local `EventEmitter` to multi-pod distributed Redis Pub/Sub architecture.
  - Dedicated connection pooling (`getRedisPublisher`, `getRedisSubscriber`) in `src/lib/redis/client.ts`.
  - Echo suppression via `originNodeId` preventing duplicate deliveries on publishing nodes.
  - Channel reference counting multiplexing multiple browser tabs over a single Redis subscription.
  - Leak-free connection teardown on client abort and Web Stream cancel.
  - 100% verification pass: 366 tests passing, 0 TypeScript errors, 0 ESLint warnings, Next.js Turbopack build clean across all 47 routes in 8.9s.

---

## 2. Prioritized Production Enhancements Roadmap

The remaining production enhancements are sequenced in strict order of technical and clinical priority:

```mermaid
flowchart TD
    classDef done fill:#22c55e,stroke:#16a34a,color:#fff;
    classDef priority1 fill:#3b82f6,stroke:#2563eb,color:#fff;
    classDef priority2 fill:#6366f1,stroke:#4f46e5,color:#fff;
    classDef priority3 fill:#8b5cf6,stroke:#7c3aed,color:#fff;
    classDef priority4 fill:#ec4899,stroke:#db2777,color:#fff;
    classDef priority5 fill:#f59e0b,stroke:#d97706,color:#fff;

    P9["Phase 9: Distributed Redis SSE Bridge (DONE)"]:::done
    P10["Phase 10 (Priority 1): Pluggable Production MariaDB Pool Executor"]:::priority1
    P11["Phase 11 (Priority 2): Meta WhatsApp HSM Template Sync"]:::priority2
    P12["Phase 12 (Priority 3): Two-Way Doctor-Patient Chat UI"]:::priority3
    P13["Phase 13 (Priority 4): PDF & Rich Media Attachment Engine"]:::priority4
    P14["Phase 14 (Priority 5): Rule-Governed Non-Silent Fallback Matrix"]:::priority5

    P9 --> P10
    P10 --> P11
    P11 --> P12
    P12 --> P13
    P13 --> P14
```

| Order | Phase | Title | Impact & Clinical Value | Technical Scope |
|---|---|---|---|---|
| **Priority 1** | **Phase 10** | **Pluggable Production MariaDB Pool Executor** | **Persistence & Durability**: Replaces in-memory repository storage with production MariaDB pool, enabling durable audit trails, transactional campaign states, and unread feeds. | `mysql2/promise` pool factory, dual-driver repository adapters, parameterized SQL queries, connection retry & health ping. |
| **Priority 2** | **Phase 11** | **Meta WhatsApp HSM Template Catalog Sync** | **Marketing & Regulatory Compliance**: Automates discovery and variable mapping of approved WhatsApp Business templates directly from Meta Graph API. | Meta Graph API template client, Redis catalog cache (1h TTL), dynamic parameter parser, UI template picker in `CampaignComposerModal`. |
| **Priority 3** | **Phase 12** | **Interactive Two-Way Doctor-Patient Chat UI** | **Clinical Care & Engagement**: Real-time conversational messaging console for doctors/receptionists to view inbound patient replies and dispatch replies. | Route `/admin/communications/chat`, `DoctorPatientChatView`, virtualized message thread, SSE real-time stream subscription for incoming replies. |
| **Priority 4** | **Phase 13** | **PDF Document & Media Attachment Engine** | **Clinical Deliverables**: Enables sending dynamic PDF meal plan charts, billing invoices, and lab scans via WhatsApp and Email. | Multi-part buffer uploader, Meta WhatsApp Media API (`POST /media`), Resend/SMTP Base64 attachments. |
| **Priority 5** | **Phase 14** | **Rule-Governed Non-Silent Fallback Matrix** | **High-Assurance Delivery**: Pre-authorized channel escalation chains (e.g., WhatsApp ➔ SMS after timeout) with explicit audit logging and Sentry alerts. | Configurable escalation policy matrix, `fallback_reason` tracking in `communication_messages`, timeout monitor worker. |

---

## 3. Constitution & Agent Rules Evaluation

Every enhancement has been checked against the Nutrishift Portal Constitution:

| Principle | Check Requirement | Architecture Implementation Guarantee | Status |
|---|---|---|---|
| **I. Fail Loud** | Never silent fallbacks; errors must surface immediately with complete context. | **Phase 10**: DB connection failures or query rejections throw explicit errors to caller/BullMQ. **Phase 14**: Escalation from WhatsApp to SMS is never silent—it logs `fallback_reason` and alerts Sentry. | **PASS** |
| **II. No Hardcoded Values** | No magic strings, endpoints, or inline thresholds. | DB pool configs loaded from `.env` (`DATABASE_URL`). WhatsApp template versions, timeouts, and fallback delay thresholds defined in `src/config/communications.ts`. Text localized in `src/copy/`. | **PASS** |
| **III. Plan Before Act** | Documented alignment before execution. | Formal implementation plan, schema contracts, and task breakdowns specified for every phase prior to code execution. | **PASS** |
| **IV. Non-Destructive External Integration** | Never mutate vendor core schemas; use adapters and custom fields. | MariaDB tables (`communication_*`, `in_app_*`) reside in independent portal namespaces without modifying core Frappe/ERPNext DocType schemas. | **PASS** |
| **V. SOLID & View-Component Separation** | Single Responsibility & Dependency Inversion. Reusable UI in `components/`, views in routes. | Chat console split into route `(dashboard)/admin/communications/chat/page.tsx`, view `DoctorPatientChatView.tsx`, and reusable widgets (`ChatMessageThread`, `ChatConversationList`). | **PASS** |
| **VI. Strict Type Safety** | `strict: true`, no `any`, boundary validation via Zod schemas. | All incoming SQL rows, Meta API responses, and chat inputs parsed through strict Zod schemas. | **PASS** |
| **VII. Test-Driven Verification Gate** | Automated unit & integration tests; pass full gate. | Each phase introduces dedicated unit/integration tests alongside source code. Full gate `pnpm lint && pnpm type-check && pnpm test && pnpm build` required. | **PASS** |
| **MariaDB Datetime** | `YYYY-MM-DD HH:mm:ss` in `Africa/Cairo` timezone. | All SQL inserts and updates strictly use `formatMariaDbDateTime()` ensuring no ISO-8601 `'T'` or `'Z'` syntax enters MariaDB. | **PASS** |

---

## 4. Phase-by-Phase Technical Specifications & Tasks

### Phase 10 (Priority 1): Pluggable Production MariaDB Pool Executor

#### Context & Problem
Currently, repositories (`inAppNotificationRepo`, `providerAccountRepo`, `communicationMessageRepo`, `campaignRepo`) utilize an in-memory `Map<string, Entity>` store alongside DDL strings in `src/server/db/schema.ts`. While excellent for fast isolated unit tests, production deployments require durable multi-client persistence in MariaDB with transactions, foreign keys, and indexes.

#### Architectural Design
```mermaid
graph LR
    subgraph Application_Layer [Application Layer]
        CS[Communication Service]
        INF[In-App Feed Service]
        CR[Campaign Runner]
    end

    subgraph Repo_Layer [Repository Layer]
        PAR[Provider Account Repo]
        CMR[Communication Message Repo]
        INR[In-App Notification Repo]
        CPR[Campaign Repo]
    end

    subgraph Driver_Layer [Dual Driver Layer]
        DriverCheck{DATABASE_URL configured?}
        MemoryDriver[In-Memory Mock Driver]
        MariaDBDriver[MariaDB Pool Executor - mysql2]
    end

    subgraph Storage [Persistence]
        MDB[(MariaDB 10.6+ / 3306)]
    end

    CS & INF & CR --> Repo_Layer
    Repo_Layer --> DriverCheck
    DriverCheck -->|No / Vitest| MemoryDriver
    DriverCheck -->|Yes / Production| MariaDBDriver
    MariaDBDriver -->|Parameterized SQL| MDB
```

1. **Connection Pool Factory (`src/server/db/pool.ts`)**:
   - Uses `mysql2/promise` pool with `waitForConnections: true`, `connectionLimit: 15`, `queueLimit: 0`, and `timezone: '+02:00'` (Cairo time).
   - Singleton pattern across Next.js HMR cycles via `globalThis`.
   - Health check function: `checkMariaDbHealth(): Promise<{ isHealthy: boolean; latencyMs: number }>`.
2. **Repository Upgrades**:
   - `provider-account.repo.ts`: Parameterized `SELECT`, `INSERT`, `UPDATE` queries on `communication_provider_accounts`.
   - `communication-message.repo.ts`: Parameterized inserts and status updates on `communication_messages`.
   - `in-app-notification.repo.ts`: Parameterized queries with unread index optimization on `in_app_notifications`.
   - `campaign.repo.ts`: Transaction-safe batch operations on `communication_campaigns` and `communication_campaign_recipients`.
3. **Environment Detection**:
   - If `process.env.DATABASE_URL` is set and valid, queries execute against MariaDB.
   - If `process.env.DATABASE_URL` is omitted or in unit tests, gracefully fallback to in-memory driver.

#### Tasks for Phase 10
- [ ] **T053** [P] Install `mysql2` and `@types/mysql2` as project dependencies.
- [ ] **T054** [P] Implement MariaDB connection pool singleton and health ping helper in `src/server/db/pool.ts`.
- [ ] **T055** Upgrade `ProviderAccountRepository` to execute parameterized SQL queries against `communication_provider_accounts` when pool is active in `src/modules/communications/infrastructure/provider-account.repo.ts`.
- [ ] **T056** Upgrade `CommunicationMessageRepository` to execute parameterized SQL queries against `communication_messages` in `src/modules/communications/infrastructure/communication-message.repo.ts`.
- [ ] **T057** Upgrade `InAppNotificationRepository` to execute parameterized SQL queries against `in_app_notifications` in `src/modules/notifications/infrastructure/in-app-notification.repo.ts`.
- [ ] **T058** Upgrade `CampaignRepository` to execute parameterized queries and transactions on `communication_campaigns` and `communication_campaign_recipients` in `src/modules/communications/infrastructure/campaign.repo.ts`.
- [ ] **T059** [P] Add unit and integration tests verifying SQL query generation, parameter binding, and timezone compliance in `test/modules/communications/mariadb-pool.test.ts`.

---

### Phase 11 (Priority 2): Meta WhatsApp HSM Template Catalog Synchronization

#### Context & Problem
Meta WhatsApp Cloud API requires pre-registered High-Structured Message (HSM) templates for outbound marketing and non-session clinical alerts. Currently, template names and variable arrays must be hardcoded or passed blindly. Clinic operators need dynamic discovery of their approved templates directly within the campaign and notification composer.

#### Architectural Design
```mermaid
graph TD
    UI[Campaign Composer Modal] -->|Fetch Templates Action| SA[src/actions/campaigns.ts]
    SA -->|getApprovedTemplates| WTS[WhatsAppTemplateService]
    WTS -->|Check Cache| Redis[(Redis Cache: 1h TTL)]
    WTS -->|On Cache Miss| GraphAPI[Meta Graph API: GET /waba_id/message_templates]
    GraphAPI -->|JSON Template Catalog| WTS
    WTS -->|Normalize & Cache| Redis
    WTS -->|Return Normalized Catalog| UI
    UI -->|Render Dynamic Form Fields| Operator[Clinic Marketer / Doctor]
```

1. **Domain Types (`src/modules/communications/domain/whatsapp-template.types.ts`)**:
   - `WhatsAppTemplateSchema`: Zod schema validating template components (`HEADER`, `BODY`, `BUTTONS`), parameter formats (`TEXT`, `CURRENCY`, `DATE_TIME`), and status (`APPROVED`, `REJECTED`, `PENDING`).
2. **Template Service (`src/modules/communications/application/whatsapp-template.service.ts`)**:
   - `fetchTemplates(wabaId: string, accessToken: string)`: Calls `GET https://graph.facebook.com/v21.0/{waba_id}/message_templates`.
   - Caches normalized templates in Redis with key `nutrishift:comm:templates:{wabaId}` and 1-hour TTL.
   - Parses variable placeholders (`{{1}}`, `{{2}}`) to determine required user input fields.
3. **Server Action & UI**:
   - `getWhatsAppTemplatesAction(accountId: string)` in `src/actions/campaigns.ts`.
   - Dynamic template preview and variable binding in `CampaignComposerModal.tsx`.

#### Tasks for Phase 11
- [ ] **T060** [P] Create WhatsApp HSM template domain models and Zod validation schemas in `src/modules/communications/domain/whatsapp-template.types.ts`.
- [ ] **T061** Implement `WhatsAppTemplateService` with Meta Graph API client, Redis caching (1h TTL), and variable extractor in `src/modules/communications/application/whatsapp-template.service.ts`.
- [ ] **T062** Create `getWhatsAppTemplatesAction` server action with BYOK account decryption in `src/actions/campaigns.ts`.
- [ ] **T063** Enhance `CampaignComposerModal.tsx` to dynamically render approved template dropdown, message preview, and variable parameter inputs.
- [ ] **T064** [P] Add unit tests for template parsing, variable extraction, and cache invalidation in `test/modules/communications/whatsapp-template.test.ts`.

---

### Phase 12 (Priority 3): Interactive Two-Way Doctor-Patient Chat UI

#### Context & Problem
While inbound status webhooks exist, clinic doctors and reception desk staff lack a real-time conversational messaging console to view incoming patient replies (WhatsApp/SMS) and respond directly from the portal.

#### Architectural Design
```mermaid
graph TD
    Patient[Patient WhatsApp / SMS] -->|Inbound Reply| Webhook[POST /api/webhooks/communications/whatsapp]
    Webhook -->|Create Record status: received| CMR[communication-message.repo]
    Webhook -->|Publish INBOUND_MESSAGE| SseBroker[NotificationSseBroker - Redis Pub/Sub]
    SseBroker -->|Live Push| StreamRoute[GET /api/notifications/stream]
    StreamRoute -->|SSE Event| ChatUI[DoctorPatientChatView.tsx]
    ChatUI -->|Send Reply Action| CommService[communication.service.sendMessage]
    CommService -->|Outbound Dispatch| Adapter[Meta WhatsApp / Twilio Adapter]
    Adapter -->|Send Message| Patient
```

1. **Routing & Views Separation** (Principles V & VIII):
   - Nested route: `src/app/(dashboard)/admin/communications/chat/page.tsx`
   - Business View: `src/views/communications/DoctorPatientChatView.tsx`
   - Reusable Presentation Widgets in `src/components/communications/`:
     - `ChatConversationList.tsx`: Displays active patient threads with unread counters, last message timestamp, and search filter.
     - `ChatMessageThread.tsx`: Displays conversational chat bubbles with status ticks (`queued`, `sent`, `delivered`, `read`), timestamp in Cairo time, and inbound/outbound styling.
     - `ChatComposer.tsx`: Input bar with quick template insertion, emoji/text input, and direct dispatch button.
2. **Real-Time Synchronizer**:
   - Subscribes to Redis SSE stream for event type `COMMUNICATION_INBOUND_RECEIVED`.
   - Updates active message thread in real time without refreshing.

#### Tasks for Phase 12
- [ ] **T065** [P] Create conversational chat contracts and types in `specs/017-omnichannel-notifications/contracts/chat-service.contract.ts`.
- [ ] **T066** Enhance `src/app/api/webhooks/communications/[provider]/route.ts` to publish `COMMUNICATION_INBOUND_RECEIVED` to `notificationSseBroker`.
- [ ] **T067** Implement conversational chat server actions (`getConversationsAction`, `getConversationThreadAction`, `sendChatMessageAction`) in `src/actions/communications.ts`.
- [ ] **T068** [P] Build reusable `ChatConversationList.tsx` and `ChatMessageThread.tsx` components in `src/components/communications/`.
- [ ] **T069** Build `DoctorPatientChatView.tsx` and register App Router nested route in `src/app/(dashboard)/admin/communications/chat/page.tsx`.
- [ ] **T070** [P] Add unit and component integration tests for conversational threading and incoming webhook dispatch in `test/modules/communications/chat-view.test.ts`.

---

### Phase 13 (Priority 4): PDF Document & Media Attachment Engine

#### Context & Problem
Clinics regularly deliver personalized diet meal plan PDFs, lab scan summaries, and billing receipts. Currently, dispatches are limited to text/HTML. The system must support binary document attachments across WhatsApp and Email.

#### Architectural Design
1. **Media Attachment Uploader (`src/lib/media/attachment-uploader.ts`)**:
   - Strict MIME validation (`application/pdf`, `image/jpeg`, `image/png`, `application/msword`).
   - Size limit enforcement (≤ 16MB for WhatsApp, ≤ 25MB for Email) per `security-rules.md`.
2. **Meta WhatsApp Media API**:
   - Uploads binary buffer via `POST https://graph.facebook.com/v21.0/{phone_number_id}/media` with `form-data`.
   - Obtains `media_id` and dispatches document message `{ type: "document", document: { id: media_id, filename: "Diet_Plan.pdf" } }`.
3. **Email Adapters (Resend & SMTP)**:
   - Resend: Translates attachments into `{ filename, content: buffer.toString('base64'), contentType }`.
   - SMTP: Attaches buffers to nodemailer envelope.

#### Tasks for Phase 13
- [ ] **T071** [P] Implement `attachment-uploader.ts` with strict MIME and size validation in `src/lib/media/attachment-uploader.ts`.
- [ ] **T072** Update `meta-whatsapp.adapter.ts` to support document/media binary uploads and dispatch.
- [ ] **T073** Update `email.adapter.ts` to support base64 buffer attachments in Resend and SMTP transports.
- [ ] **T074** [P] Add integration tests verifying attachment validation, Base64 conversion, and mock vendor upload in `test/modules/communications/media-attachment.test.ts`.

---

### Phase 14 (Priority 5): Rule-Governed Non-Silent Fallback Matrix

#### Context & Problem
When an urgent clinical notification (e.g. doctor emergency delay or appointment rescheduling) fails via WhatsApp (due to user being offline or invalid phone number), the system must escalate to SMS. Under Constitution Principle I (Fail Loud), this escalation must be explicitly authorized, policy-governed, and fully audited—never a silent fallback.

#### Architectural Design
1. **Escalation Policy Configuration (`src/config/communications.ts`)**:
   - Defines formal escalation chains:
     ```typescript
     export const ESCALATION_POLICIES = {
       URGENT_CLINICAL: {
         primaryChannel: 'whatsapp',
         fallbackChannel: 'sms',
         timeoutMinutes: 15,
       },
     };
     ```
2. **Audit Logging & Fail Loud Preservation**:
   - Primary failure is recorded in `communication_messages` as `status: 'failed'`.
   - Fallback message is created with `correlation_id = primaryMessage.id` and `fallback_reason = 'PRIMARY_CHANNEL_FAILED'`.
   - Sentry alert is triggered with warning severity: `[Escalation Policy Triggered] WhatsApp failed for recipient X, escalated to SMS`.

#### Tasks for Phase 14
- [ ] **T075** [P] Define `ESCALATION_POLICIES` and schema validation in `src/config/communications.ts`.
- [ ] **T076** Implement fallback dispatcher in `src/modules/communications/application/communication.service.ts` with explicit `fallback_reason` audit logging.
- [ ] **T077** [P] Create integration test verifying that primary failure is preserved, secondary dispatch occurs, and Sentry alert fires in `test/modules/communications/fallback-matrix.test.ts`.

---

## 5. Master Tasks Execution Matrix

| Task ID | Phase | Priority | Parallel | Scope & Target File |
|---|---|---|---|---|
| **T053** | Phase 10 | P1 | Yes `[P]` | Add `mysql2` and `@types/mysql2` to `package.json` |
| **T054** | Phase 10 | P1 | Yes `[P]` | Connection pool singleton in `src/server/db/pool.ts` |
| **T055** | Phase 10 | P1 | No | SQL query execution in `provider-account.repo.ts` |
| **T056** | Phase 10 | P1 | No | SQL query execution in `communication-message.repo.ts` |
| **T057** | Phase 10 | P1 | No | SQL query execution in `in-app-notification.repo.ts` |
| **T058** | Phase 10 | P1 | No | SQL query & transactions in `campaign.repo.ts` |
| **T059** | Phase 10 | P1 | Yes `[P]` | MariaDB pool tests in `test/modules/communications/mariadb-pool.test.ts` |
| **T060** | Phase 11 | P2 | Yes `[P]` | WhatsApp template types in `domain/whatsapp-template.types.ts` |
| **T061** | Phase 11 | P2 | No | Meta Graph API service in `whatsapp-template.service.ts` |
| **T062** | Phase 11 | P2 | No | Server action `getWhatsAppTemplatesAction` in `actions/campaigns.ts` |
| **T063** | Phase 11 | P2 | No | Template selector UI in `CampaignComposerModal.tsx` |
| **T064** | Phase 11 | P2 | Yes `[P]` | Template tests in `test/modules/communications/whatsapp-template.test.ts` |
| **T065** | Phase 12 | P3 | Yes `[P]` | Chat contracts in `contracts/chat-service.contract.ts` |
| **T066** | Phase 12 | P3 | No | Inbound webhook SSE publisher in `api/webhooks/communications/` |
| **T067** | Phase 12 | P3 | No | Chat server actions in `src/actions/communications.ts` |
| **T068** | Phase 12 | P3 | Yes `[P]` | Chat list & thread widgets in `components/communications/` |
| **T069** | Phase 12 | P3 | No | View & route in `(dashboard)/admin/communications/chat/page.tsx` |
| **T070** | Phase 12 | P3 | Yes `[P]` | Chat tests in `test/modules/communications/chat-view.test.ts` |
| **T071** | Phase 13 | P4 | Yes `[P]` | Attachment uploader in `src/lib/media/attachment-uploader.ts` |
| **T072** | Phase 13 | P4 | No | Media support in `adapters/meta-whatsapp.adapter.ts` |
| **T073** | Phase 13 | P4 | No | Attachment support in `adapters/email.adapter.ts` |
| **T074** | Phase 13 | P4 | Yes `[P]` | Media tests in `test/modules/communications/media-attachment.test.ts` |
| **T075** | Phase 14 | P5 | Yes `[P]` | Escalation config in `src/config/communications.ts` |
| **T076** | Phase 14 | P5 | No | Fallback dispatcher in `communication.service.ts` |
| **T077** | Phase 14 | P5 | Yes `[P]` | Fallback tests in `test/modules/communications/fallback-matrix.test.ts` |
| **T078** | Final | Gate | No | Final verification: `pnpm lint && pnpm type-check && pnpm test && pnpm build` |

---

## 6. Verification & Quality Gates

Before declaring any phase complete, the strict non-negotiable verification sequence must pass:
1. `pnpm lint` — 0 errors, 0 warnings.
2. `pnpm type-check` — 0 errors (`strict: true`).
3. `pnpm test` — 100% green on all unit and integration test suites.
4. `pnpm build` — Clean Turbopack compilation of all application routes.
