# Implementation Plan: Scalable Automation, Notification & Communication Engine

**Feature**: `062-automation-notification-communication-engine`  
**Created**: 2026-11-13  
**Status**: Ready for Implementation  
**Architecture Model**: Three-Layer Clean Architecture (Infrastructure / Platform -> Domain Module Peers -> Composition Root)

---

## 1. System Architecture

```
┌─────────────────────────────────────────────────────────┐
│              INFRASTRUCTURE / PLATFORM LAYER            │
│              (Domain-Agnostic — No Business Logic)      │
│                                                         │
│  ┌──────────────┐  ┌──────────┐  ┌───────────────────┐  │
│  │ Workflow      │  │ Queue    │  │ Transactional     │  │
│  │ Engine + AST  │  │ (BullMQ) │  │ Outbox            │  │
│  └──────────────┘  └──────────┘  └───────────────────┘  │
│  ┌──────────────┐  ┌──────────┐  ┌───────────────────┐  │
│  │ Event Bus     │  │ Vault    │  │ Rate Limiter      │  │
│  └──────────────┘  └──────────┘  └───────────────────┘  │
└─────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────┐
│              DOMAIN MODULES (peers, not a chain)        │
│                                                         │
│  ┌────────────┐ ┌──────────────┐ ┌──────────┐          │
│  │ Patients   │ │ Appointments │ │ Roster   │          │
│  └────────────┘ └──────────────┘ └──────────┘          │
│  ┌────────────┐ ┌──────────────┐ ┌──────────┐          │
│  │ Billing    │ │ Assessments  │ │ Clinical │          │
│  └────────────┘ └──────────────┘ └──────────┘          │
│  ┌───────────────────┐  ┌────────────────────────────┐  │
│  │ Notifications     │──│ Communications (Transport) │  │
│  │ (User Intent)     │  │ (SMTP, WhatsApp, SMS, TG)  │  │
│  └───────────────────┘  └────────────────────────────┘  │
└─────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────┐
│              BOOTSTRAP / COMPOSITION ROOT               │
│  (Worker entry point: registers all module actions      │
│   into workflow registry — no module imports another)   │
└─────────────────────────────────────────────────────────┘
```

### Key Architectural Invariants
1. **Workflows is Platform Infrastructure**: Zero domain imports in `src/modules/workflows/`. Action registration happens exclusively in the Composition Root (`src/lib/bootstrap/register-workflow-actions.ts`).
2. **Only Directional Domain Dependency**: `Notifications -> Communications` (fan-out to transport). All other cross-module coordination is event-driven via the transactional outbox or action registry.
3. **Two Databases Only**: ERPNext MariaDB (clinical & financial SoR) + Nutrishift Portal MariaDB (operational data).
4. **Transactional Outbox Pattern**: MariaDB transaction commits domain mutation and outbox event atomically. A worker-process poller (500ms) feeds BullMQ.
5. **Monotonic Status Guards**: `communication_messages.status` updates enforce `WHERE status IN (...)` to prevent out-of-order webhook delivery receipt regressions.
6. **Dual-Mode Dispatch**: Priority-1 messages (OTP, receipts) dispatch synchronously; priority-5/10 defer via outbox. In-app notifications stay synchronous with sub-50ms SSE push.
7. **Fail-Loud Persistence**: Remove all `inMemoryStore` branches in production repositories.
8. **Compliance & Retention**: 30-day outbox purge, 90-day PHI message body redaction (`NULL`), 180-day step log purge.
