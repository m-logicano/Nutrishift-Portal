# Implementation Plan: Automated WhatsApp Outbox Dispatch and Queue Worker Fix

**Branch**: `065-automated-whatsapp-fix` | **Date**: 2026-11-14 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/065-automated-whatsapp-fix/spec.md`

---

## Summary

Resolve automated WhatsApp dispatch failures across Nutrishift Portal by replacing colon-containing BullMQ queue names with clean hyphenated identifiers, establishing a strongly-typed `CommunicationOutboxPayload` schema, implementing an idempotent `dispatchOutboxMessage` method in `CommunicationService`, wiring dedicated communication workers in `src/lib/queue/workers.ts`, and correcting audit status mapping in `AssessmentDispatcherService`.

---

## Technical Context

**Language/Version**: TypeScript 5.x (`strict: true`), Node.js 24+  
**Primary Dependencies**: Next.js 16 (App Router), BullMQ 6.5, ioredis 6.0, mysql2 3.24, Zod 3.x  
**Storage**: MariaDB 10.11+ (`nutrishift-portal`), Redis 7+ (`127.0.0.1:6379`)  
**Testing**: Vitest (`pnpm exec vitest run`)  
**Target Platform**: Linux VPS (production via PM2/systemd) / Windows local development  
**Project Type**: Healthcare Clinic SaaS Portal & Background Queue System  
**Performance Goals**: Sub-500ms outbox polling loop; sub-2s WhatsApp dispatch latency; max 10 concurrent requests per provider  
**Constraints**: Zero hardcoded strings (Principle II); No false status masking (Principle I); Fail loud on unhandled exceptions  
**Scale/Scope**: 7 files modified / created across `src/config/`, `src/lib/`, and `src/modules/`  

---

## Constitution Check

*GATE: Evaluated against `.specify/memory/constitution.md`*

- [x] **Principle I: Fail Loud (Never Silent Fallbacks)**: Eliminates false "Sent" assertions in `AssessmentDispatcherService` when messages are merely queued. Throws loud errors on unrecoverable adapter failures.
- [x] **Principle II: No Hardcoded Values**: All queue names centrally declared in `COMMUNICATION_QUEUES` in `src/config/communications.ts`. No raw `'comm-standard'` strings scattered in code.
- [x] **Principle III: Plan Before Act**: Documented plan verified with `/speckit-analyze` and `superpowers:writing-plans`.
- [x] **Principle IV: Non-Destructive External Integration**: Uses Evolution API's documented endpoints; no modifications to vendor core schemas.
- [x] **Principle V: SOLID Architecture**: Workers delegate to application services (`CommunicationService.dispatchOutboxMessage`); business services remain decoupled from BullMQ job primitives.
- [x] **Principle VI: Strict Type Safety & Boundary Validation**: Zod parsing of outbox payloads before execution via `CommunicationOutboxPayloadSchema`.
- [x] **Principle VII: Test-Driven Verification & Quality Gate**: Full test suite verifying queue naming, payload validation, idempotency, and worker execution before completion.

---

## Project Structure

### Documentation (this feature)

```text
specs/065-automated-whatsapp-fix/
├── plan.md              # This file
├── research.md          # Phase 0: Queue naming, worker payload, idempotency
├── data-model.md        # Phase 1: Schemas and state transitions
├── quickstart.md        # Phase 1: Validation commands & runbook
├── contracts/           # Phase 1: Outbox consumer contract
│   └── outbox-consumer.contract.ts
└── tasks.md             # Phase 2: Actionable task list
```

### Source Code Changes

```text
src/
├── config/
│   └── communications.ts                      # Hyphenated queue names
├── lib/
│   ├── outbox/
│   │   └── outbox-poller.service.ts          # Batch queue routing
│   └── queue/
│       ├── client.ts                          # Lazy queue exports
│       └── workers.ts                         # Wire communication workers
└── modules/
    ├── assessments/
    │   └── application/
    │       └── dispatch-assessment-link.service.ts # True status mapping
    └── communications/
        ├── domain/
        │   └── outbox-payload.types.ts       # Zod boundary schema
        ├── application/
        │   └── communication.service.ts       # dispatchOutboxMessage()
        └── infrastructure/
            └── worker.ts                      # Outbox worker consumer

scripts/
└── maintenance/
    └── flush-pending-outbox.ts                # Draining utility

test/
├── lib/
│   └── queue/
│       ├── queue-client-names.test.ts
│       └── workers-bootstrap.test.ts
├── modules/
│   ├── assessments/
│   │   └── assessment-dispatch-status.test.ts
│   └── communications/
│       ├── outbox-payload-schema.test.ts
│       ├── outbox-dispatch.test.ts
│       └── communication-worker.test.ts
└── integration/
    └── automated-whatsapp-pipeline.test.ts
```
