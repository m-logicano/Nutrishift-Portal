# Phase 0: Technical Research & Architecture Decisions (Updated)

**Feature**: `017-omnichannel-notifications`  
**Date**: 2026-11-04  
**Status**: Completed & Aligned with Independent Communications Bounded Context  

---

## 1. Modular Architecture: Autonomous Communications Platform vs. Notifications Module

### The Requirement
The **Communications Module** (`src/modules/communications`) must be a **fully independent, autonomous subsystem**. It must not be tightly coupled to or trapped inside the notification system. The application requires robust communications capabilities for:
1. **Marketing & Educational Campaigns**: Scheduled mass broadcasts (e.g. dietary tips, seasonal clinic promotions) to patient cohorts via WhatsApp/SMS/Email.
2. **Direct 1-to-1 Interactive Messaging**: Doctor-to-patient direct messages, receptionist ad-hoc inquiries, and patient chat replies.
3. **Transactional Messaging & OTPs**: Authentication tokens, billing statements, and payment links.
4. **Notification System External Delivery**: Notifications simply acts as **one client/consumer** among many that invoke the Communications Module for external transport.

### Bounded Context Topology

```mermaid
flowchart TD
    subgraph Consumers["Application Callers & Domains"]
        CAMPAIGN["Campaigns Engine<br/>(Bulk Broadcasts, Promotions)"]
        CHAT["Direct Messaging / Chat<br/>(Doctor-Patient 1-to-1)"]
        NOTIF["Notifications Module<br/>(In-App Inbox, Bell, Preferences)"]
        AUTH["Auth & Billing<br/>(OTPs, Receipts, Invoices)"]
    end

    subgraph CommModule["Autonomous Communications Module (src/modules/communications)"]
        API["Communications Public API<br/>• sendMessage()<br/>• sendCampaign()<br/>• sendBatch()"]
        
        VAULT["Provider Vault & Hierarchical Resolver<br/>(Doctor BYOK ➔ Clinic Tenant ➔ Platform Default)"]
        
        ENGINE["Dispatch & Queuing Engine<br/>(BullMQ, Token Bucket Throttling, Idempotency)"]
        
        REGISTRY["Pluggable Channel Adapter Registry"]
        
        subgraph Adapters["Channel Adapters"]
            WA["WhatsApp Adapters<br/>(Meta Cloud API, Twilio)"]
            SMS["SMS Adapters<br/>(Twilio, Infobip, Unifonic)"]
            EMAIL["Email Adapters<br/>(Resend, SendGrid, Custom SMTP)"]
            PUSH["Push Adapters<br/>(FCM, WebPush)"]
        end
        
        WEBHOOKS["Inbound Webhook Handlers<br/>(Status receipts, incoming customer replies)"]
        AUDIT[("communication_messages<br/>(Unified Carrier Audit Trail)")]
    end

    subgraph NotifModule["Notifications Module (src/modules/notifications)"]
        NOTIF_SERVICE["Notification Service<br/>(notify, markRead, getFeed)"]
        IN_APP_DB[("in_app_notifications<br/>(User In-App Store)")]
        SSE["SSE Live Stream<br/>(Real-Time Bell & Drawer)"]
    end

    CAMPAIGN --> API
    CHAT --> API
    AUTH --> API
    NOTIF --> NOTIF_SERVICE
    NOTIF_SERVICE --> IN_APP_DB
    NOTIF_SERVICE --> SSE
    NOTIF_SERVICE -- "External Fan-out" --> API

    API --> VAULT
    API --> ENGINE
    ENGINE --> REGISTRY
    REGISTRY --> Adapters
    Adapters --> AUDIT
    Adapters --> WEBHOOKS
```

---

## 2. Dynamic Provider Configuration & Hierarchical BYOK Resolution

### The Need for Clean, Dynamic Multi-Account Architecture
Neither the Communications module nor any caller hardcodes provider accounts, credentials, or API keys.
Each tenant and each user (doctor/staff) can configure multiple communication accounts across multiple providers.

### 3-Tier Precedence Hierarchy
When an outbound message is requested (whether for a campaign, direct chat, or notification), the **Account Resolver** dynamically resolves the best provider account using the following precedence:

```
┌────────────────────────────────────────────────────────────────────────┐
│ 1. USER / DOCTOR BYOK OVERRIDE                                         │
│    Scoped to (tenant_id + doctor_user_id)                              │
│    Use Case: Dr. Sara sending from her verified clinic WhatsApp line.   │
└───────────────────────────────────┬────────────────────────────────────┘
                                    │ (If not configured or disabled)
                                    ▼
┌────────────────────────────────────────────────────────────────────────┐
│ 2. TENANT / CLINIC SHARED ACCOUNT                                      │
│    Scoped to (tenant_id, is_default = true)                            │
│    Use Case: Clinic-wide SMS Misr or SendGrid account for marketing.   │
└───────────────────────────────────┬────────────────────────────────────┘
                                    │ (If not configured or disabled)
                                    ▼
┌────────────────────────────────────────────────────────────────────────┐
│ 3. PLATFORM SYSTEM GLOBAL FALLBACK                                     │
│    Scoped to (tenant_id IS NULL, is_default = true)                    │
│    Use Case: Platform central fallback for transactional system alerts. │
└────────────────────────────────────────────────────────────────────────┘
```

---

## 3. Cryptographic Security for BYOK Accounts

Provider credentials (passwords, tokens, bearer keys, private keys) are encrypted using authenticated symmetric encryption:
- **Algorithm**: `AES-256-GCM`.
- **Master Key**: 256-bit key from `COMMUNICATION_VAULT_KEY` environment variable.
- **Initialization Vector**: 12-byte cryptographically secure random bytes generated per encryption.
- **Additional Authenticated Data (AAD)**: `tenant_id` is supplied as AAD to prevent cross-tenant key forgery.
- **Storage Format**: `v1:{iv_hex}:{auth_tag_hex}:{ciphertext_hex}`.

---

## 4. Campaigns & Direct Messaging Engine Design

### 1. Mass Campaigns
- **Segmentation**: Queries patient lists by tag, chronic condition, or doctor assigned.
- **Batch Queuing**: Enqueues jobs in batches of 100 with Redis token-bucket throttling to stay strictly within carrier rate limits (e.g., Meta WhatsApp Tier 1 limit of 1,000 unique business-initiated conversations/day, 80 msgs/sec).
- **Template Compliance**: For WhatsApp, guarantees usage of pre-approved Meta HSM (Highly Structured Message) templates.

### 2. Direct 1-to-1 Messaging & Inbound Webhooks
- Webhook routes under `/api/webhooks/communications/[provider]` receive delivery receipts (`sent`, `delivered`, `read`, `failed`) and incoming patient replies.
- Delivery status updates are recorded in `communication_messages` and broadcasted via SSE to the chat UI or notification center.
