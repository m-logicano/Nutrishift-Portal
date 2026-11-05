# Feature Specification: 017-omnichannel-notifications

**Feature Branch**: `017-omnichannel-notifications`  
**Created**: 2026-11-04  
**Status**: Approved / In-Planning  
**Input**: Autonomous Communications Subsystem (supporting campaigns, direct messaging, and external channels with BYOK multi-provider routing) + Unified In-App Notifications Subsystem.

---

## 1. Architectural Vision & Subsystem Boundaries

The platform establishes two cleanly decoupled, autonomous subsystems:

1. **Autonomous Communications Module (`src/modules/communications`)**:
   - An independent, first-class communications engine capable of handling **Campaigns** (marketing/educational mass blasts), **Direct 1-to-1 Messaging** (doctor-to-patient chat/SMS), and **Transactional Outbound Delivery**.
   - Manages the **Pluggable Channel Adapter Registry** (WhatsApp, SMS, Email, Push).
   - Manages the **Dynamic Provider Vault** supporting 3-tier hierarchical resolution (`User BYOK` ➔ `Tenant Shared` ➔ `Platform Default`) with AES-256-GCM encryption.
   - Manages delivery receipts, status webhooks, carrier rate limits, and audit logging.

2. **Notifications Module (`src/modules/notifications`)**:
   - Manages the **In-App Notification Center** (bell icon, sliding drawer, unread badge, persistent inbox, real-time SSE stream).
   - Manages **User Notification Preferences** (channel opt-ins, quiet hours, category filters).
   - Ingests clinical domain events (`appointment.delayed`, `lab_result.ready`, `invoice.issued`) and orchestrates delivery:
     - Always persists to the internal in-app feed.
     - When external channels are required by user preferences and event priority, **calls the Communications Module** as a standard consumer.

---

## 2. User Scenarios & Prioritized Journeys

### User Story 1 - Autonomous Communications API & Provider Gateway (Priority: P1)

As a system developer or clinical feature module (e.g. billing, appointment desk, marketing), I want a standalone `communications.sendMessage()` and `communications.sendBatch()` API that delivers messages across WhatsApp, SMS, or Email using dynamically resolved BYOK credentials, completely independent of the notification system.

**Why this priority**: Core clinical communications (OTPs, manual receptionist SMS, invoices) and campaigns require a reliable, independent delivery engine.

**Independent Test**:
Call `communications.sendMessage({ to: "+201000000000", channel: "whatsapp", body: "Hello" })` directly from a script without touching the notification module. Verify that the message is resolved via the proper provider account, dispatched, and logged in `communication_messages`.

**Acceptance Scenarios**:
1. **Given** any application module needs to send an SMS/WhatsApp/Email, **When** calling `communications.sendMessage()`, **Then** the message is dispatched through the active provider adapter without requiring a notification entity.
2. **Given** a doctor with a BYOK WhatsApp account triggers a manual message from a patient profile, **When** processed, **Then** the resolver uses the doctor's specific BYOK credentials and sender phone number.

---

### User Story 2 - Mass Broadcasts & Patient Campaigns (Priority: P2)

As a clinic administrator or marketing coordinator, I want to create and launch multi-channel campaigns (e.g. Ramadan nutrition tips, vaccination reminders, clinic promotional offers) to segmented patient lists, so that our clinic can engage patients at scale.

**Why this priority**: Healthcare marketing and community engagement are primary clinic growth drivers requiring bulk scheduling and rate-limiting.

**Independent Test**:
Launch a test campaign targeting 50 test patients via WhatsApp HSM templates. Verify that the Communications engine processes jobs in batches, respects rate limits (80 msgs/sec), tracks delivery status per recipient, and compiles an aggregate delivery report.

**Acceptance Scenarios**:
1. **Given** an approved WhatsApp or Email campaign, **When** the administrator clicks "Launch Campaign", **Then** the system queues batches in BullMQ and throttles dispatches according to provider token-bucket limits.
2. **Given** an individual recipient fails or unsubscribes, **When** processing the campaign, **Then** that failure is logged in the campaign audit log without aborting the rest of the batch.

---

### User Story 3 - In-App Notification Center & Real-Time SSE Stream (Priority: P1)

As a logged-in clinic doctor, patient, or administrative staff, I want an in-app notification center (bell icon with unread count, slide-out drawer, real-time updates via SSE, mark-as-read, actionable deep links) so that I stay immediately informed of operational updates inside the portal.

**Why this priority**: In-app notifications provide real-time workflow coordination inside the clinical workspace.

**Independent Test**:
Trigger an internal notification for a logged-in user. Verify that within 300ms, the SSE connection receives the event, the bell badge increments, and clicking the notification marks it read and routes to the target action URL.

**Acceptance Scenarios**:
1. **Given** a user is active in the web portal, **When** an event targets them, **Then** the notification appears in their notification bell drawer in real-time without refreshing the page.
2. **Given** a user clicks "Mark All as Read", **Then** all unread items transition to read, and the unread count badge resets to 0.

---

### User Story 4 - Omnichannel Event Orchestration & Preferences (Priority: P2)

As a patient or clinic staff member, I want clinical events to notify me in-app and also reach me via WhatsApp or SMS based on my notification preferences, so that I receive critical updates even when I am away from my computer.

**Why this priority**: Patients are rarely logged into the web portal when on the go; urgent updates (e.g. doctor delay) must fan out to external channels.

**Independent Test**:
Publish an `appointment.delayed` event targeting a patient who has enabled WhatsApp notifications. Verify that:
1. An in-app notification is created in `in_app_notifications`.
2. The notification orchestrator calls `communications.sendMessage()` to dispatch a WhatsApp alert to the patient.

---

### User Story 5 - Dynamic Multi-Tenant BYOK Vault & Fail Loud DLQ (Priority: P2)

As a clinic owner, I want to connect our own Twilio, SendGrid, Meta WhatsApp, or Custom SMTP accounts via the portal settings UI with full AES-256-GCM encryption, and have automatic failover or Dead Letter Queue (DLQ) alerts if accounts fail.

**Why this priority**: Guarantees zero hardcoded credentials, vendor flexibility, and regulatory compliance.

**Acceptance Scenarios**:
1. **Given** an admin enters provider credentials in the UI, **When** saved, **Then** credentials are encrypted using AES-256-GCM with tenant AAD and stored in `communication_provider_accounts`.
2. **Given** an account has invalid API tokens, **When** a dispatch fails with 401 Unauthorized, **Then** the system logs an explicit error to Sentry, marks the account as degraded, attempts secondary fallback if configured, or pushes to DLQ. No silent failure.

---

## 3. Functional Requirements

- **FR-001 (Autonomous Communications Engine)**: `src/modules/communications` MUST operate as an autonomous module exposing `sendMessage()`, `sendCampaign()`, and account management methods independently of notifications.
- **FR-002 (Campaign Orchestration)**: System MUST support bulk campaign creation, recipient segmentation, template binding, and throttled batch execution via Redis queues.
- **FR-003 (In-App Notification Center)**: `src/modules/notifications` MUST provide an in-app persistent feed with real-time SSE push, unread count tracking, and read state persistence.
- **FR-004 (Decoupled Notification Fan-out)**: The notification service MUST delegate external dispatches to the communications service via typed DTOs.
- **FR-005 (3-Tier Hierarchical BYOK)**: Account resolver MUST evaluate credentials in strict order: `User BYOK` ➔ `Tenant Shared` ➔ `Platform Default`.
- **FR-006 (Zero Hardcoded Config)**: All provider URLs, credentials, sender IDs, and rate limits MUST be dynamically configured via database accounts or validated via `src/config/env.ts`.
- **FR-007 (AES-256-GCM Vault)**: All BYOK secrets MUST be encrypted at rest with AES-256-GCM and tenant-scoped AAD.
- **FR-008 (Fail Loud & DLQ)**: Outbound delivery failures must retry with exponential backoff in BullMQ; exhausted failures must land in Dead Letter Queue with Sentry notification.
