# Phase 1: Data Model Specification (Updated)

**Feature**: `017-omnichannel-notifications`  
**Date**: 2026-11-04  
**Status**: Ready & Aligned with Independent Communications & Campaigns Engine  

---

## 1. Domain Separation & Entity-Relationship Diagram

```mermaid
erDiagram
    %% Independent Communications Domain
    TENANT ||--o{ COMMUNICATION_PROVIDER_ACCOUNT : owns
    USER ||--o{ COMMUNICATION_PROVIDER_ACCOUNT : "BYOK override"
    COMMUNICATION_PROVIDER_ACCOUNT ||--o{ COMMUNICATION_MESSAGE : "delivers via"
    COMMUNICATION_TEMPLATE ||--o{ COMMUNICATION_MESSAGE : formats
    
    TENANT ||--o{ COMMUNICATION_CAMPAIGN : creates
    COMMUNICATION_CAMPAIGN ||--o{ COMMUNICATION_CAMPAIGN_RECIPIENT : targets
    COMMUNICATION_CAMPAIGN_RECIPIENT ||--o| COMMUNICATION_MESSAGE : generates

    %% Notifications Domain (Autonomous In-App & Preferences)
    USER ||--o{ IN_APP_NOTIFICATION : receives
    USER ||--o{ USER_NOTIFICATION_PREFERENCE : configures
    IN_APP_NOTIFICATION ||--o| COMMUNICATION_MESSAGE : "optional external dispatch"

    COMMUNICATION_PROVIDER_ACCOUNT {
        string id PK
        string tenant_id FK "nullable for platform default"
        string user_id FK "nullable for tenant/platform default"
        string channel "email | sms | whatsapp | push"
        string provider_type "meta_whatsapp | twilio | resend | smtp etc."
        string account_name
        string sender_identity "phone / email / senderId"
        text credentials_encrypted "AES-256-GCM"
        boolean is_default
        boolean is_enabled
        int priority "1=highest"
        int rate_limit_per_minute
        string health_status "healthy | degraded | failing"
        datetime last_health_check_at
    }

    COMMUNICATION_CAMPAIGN {
        string id PK
        string tenant_id FK
        string name "e.g. Ramadan Nutrition Drive"
        string channel "whatsapp | email | sms"
        string template_id FK
        string status "draft | scheduled | processing | completed | canceled"
        int total_recipients
        int sent_count
        int failed_count
        datetime scheduled_at
        datetime completed_at
    }

    COMMUNICATION_CAMPAIGN_RECIPIENT {
        string id PK
        string campaign_id FK
        string recipient_id
        string destination "phone or email"
        string status "pending | sent | failed"
        string message_id FK "links to communication_messages"
    }

    COMMUNICATION_MESSAGE {
        string id PK
        string tenant_id FK
        string correlation_id "notification_id, campaign_id, or chat_id"
        string source_module "notifications | campaigns | chat | auth"
        string recipient_id
        string channel "email | sms | whatsapp | push"
        string provider_account_id FK
        string destination
        string status "queued | dispatched | delivered | failed | read"
        string provider_message_id "vendor external tracking ID"
        string error_code
        text error_message
        datetime dispatched_at
        datetime delivered_at
        datetime created_at
    }

    IN_APP_NOTIFICATION {
        string id PK
        string tenant_id FK
        string recipient_user_id FK
        string category "appointment | clinical | billing | system"
        string priority "low | normal | high | urgent"
        string title
        text message
        string action_url
        json metadata_json
        datetime read_at
        datetime dismissed_at
        datetime created_at
    }

    USER_NOTIFICATION_PREFERENCE {
        string id PK
        string tenant_id FK
        string user_id FK
        string category "appointments | billing | marketing"
        json enabled_channels "['in_app', 'whatsapp']"
        string quiet_hours_start "22:00"
        string quiet_hours_end "08:00"
    }
```

---

## 2. Table Schemas

### 2.1 Table: `communication_provider_accounts`
Zero hardcoding repository for external provider accounts across all 3 tiers.

| Column | Type | Nullable | Description |
|---|---|---|---|
| `id` | `VARCHAR(36)` | No | UUIDv4 Primary Key |
| `tenant_id` | `VARCHAR(64)` | Yes | NULL = System Global Fallback account |
| `user_id` | `VARCHAR(64)` | Yes | Doctor/User ID for BYOK override. NULL = Tenant-wide account |
| `channel` | `ENUM` | No | `'email'`, `'sms'`, `'whatsapp'`, `'push'` |
| `provider_type` | `VARCHAR(32)` | No | `'meta_whatsapp'`, `'twilio_whatsapp'`, `'twilio_sms'`, `'unifonic'`, `'infobip'`, `'resend'`, `'sendgrid'`, `'smtp'`, `'fcm'` |
| `account_name` | `VARCHAR(128)` | No | Descriptive label |
| `sender_identity` | `VARCHAR(128)` | No | Outgoing phone number, email, or sender ID |
| `credentials_encrypted`| `TEXT` | No | AES-256-GCM envelope (`v1:iv:tag:ciphertext`) |
| `is_default` | `BOOLEAN` | No | Default account flag within scope |
| `is_enabled` | `BOOLEAN` | No | Active state toggle |
| `priority` | `INT` | No | Failover priority (lower is higher priority) |
| `rate_limit_per_minute`| `INT` | Yes | Token bucket max rate |
| `health_status` | `ENUM` | No | `'healthy'`, `'degraded'`, `'failing'`, `'unconfigured'` |
| `last_health_check_at` | `DATETIME` | Yes | Timestamp of last health check probe |
| `created_at` | `DATETIME` | No | Creation timestamp |
| `updated_at` | `DATETIME` | No | Last update timestamp |

---

### 2.2 Table: `communication_campaigns`
Manages bulk marketing, educational, and patient broadcast campaigns.

| Column | Type | Nullable | Description |
|---|---|---|---|
| `id` | `VARCHAR(36)` | No | Primary Key |
| `tenant_id` | `VARCHAR(64)` | No | Clinic tenant boundary |
| `name` | `VARCHAR(255)` | No | Campaign display name |
| `channel` | `ENUM` | No | `'whatsapp'`, `'sms'`, `'email'` |
| `template_id` | `VARCHAR(36)` | No | FK to communication template |
| `status` | `ENUM` | No | `'draft'`, `'scheduled'`, `'processing'`, `'completed'`, `'canceled'` |
| `total_recipients` | `INT` | No | Total target count |
| `sent_count` | `INT` | No | Successfully dispatched count |
| `failed_count` | `INT` | No | Failed dispatches |
| `scheduled_at` | `DATETIME` | Yes | Scheduled execution time |
| `completed_at` | `DATETIME` | Yes | Completion time |
| `created_at` | `DATETIME` | No | Creation timestamp |

---

### 2.3 Table: `communication_messages`
Universal delivery audit trail for every message sent by any module.

| Column | Type | Nullable | Description |
|---|---|---|---|
| `id` | `VARCHAR(36)` | No | Primary Key |
| `tenant_id` | `VARCHAR(64)` | No | Clinic tenant boundary |
| `correlation_id` | `VARCHAR(64)` | Yes | ID linking back to caller (e.g. `notification_id`, `campaign_id`, or `chat_message_id`) |
| `source_module` | `VARCHAR(32)` | No | Origin: `'notifications'`, `'campaigns'`, `'chat'`, `'auth'`, `'billing'` |
| `recipient_id` | `VARCHAR(64)` | No | Target patient or user ID |
| `channel` | `ENUM` | No | `'email'`, `'sms'`, `'whatsapp'`, `'push'` |
| `provider_account_id` | `VARCHAR(36)` | Yes | FK to provider account used |
| `destination` | `VARCHAR(255)` | No | Target email, phone number, or token |
| `status` | `ENUM` | No | `'queued'`, `'dispatched'`, `'delivered'`, `'failed'`, `'bounced'`, `'read'` |
| `provider_message_id` | `VARCHAR(128)` | Yes | External vendor message tracking ID |
| `error_code` | `VARCHAR(64)` | Yes | Error classification if failed |
| `error_message` | `TEXT` | Yes | Detailed error string |
| `dispatched_at` | `DATETIME` | Yes | When sent to vendor |
| `delivered_at` | `DATETIME` | Yes | When carrier webhook reported delivery |
| `created_at` | `DATETIME` | No | Creation timestamp |

---

### 2.4 Table: `in_app_notifications`
Persistent store for internal in-app alerts and notifications.

| Column | Type | Nullable | Description |
|---|---|---|---|
| `id` | `VARCHAR(36)` | No | Primary Key (UUIDv4) |
| `tenant_id` | `VARCHAR(64)` | No | Tenant isolation boundary |
| `recipient_user_id` | `VARCHAR(64)` | No | Target user ID |
| `category` | `ENUM` | No | `'appointment'`, `'clinical'`, `'billing'`, `'system'`, `'general'` |
| `priority` | `ENUM` | No | `'low'`, `'normal'`, `'high'`, `'urgent'` |
| `title` | `VARCHAR(255)` | No | Header |
| `message` | `TEXT` | No | Markdown or plain text body |
| `action_url` | `VARCHAR(512)` | Yes | Clickable navigation target |
| `metadata_json` | `JSON` | Yes | Context payload |
| `read_at` | `DATETIME` | Yes | Read timestamp |
| `dismissed_at` | `DATETIME` | Yes | Dismissed timestamp |
| `created_at` | `DATETIME` | No | Creation timestamp |
