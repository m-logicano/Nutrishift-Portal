# Implementation Plan: Workflow Center Native DAG Engine

**Branch**: `031-workflow-center` | **Date**: 2026-11-06 | **Spec**: [specs/031-workflow-center/spec.md](specs/031-workflow-center/spec.md)

---

## Summary

The Workflow Center is an event-driven DAG execution engine embedded directly inside the Nutrishift Modular Monolith (`src/modules/workflows`). It connects internal domain events (`auth.user_registered`), ERPNext DocType lifecycle webhooks, and external third-party form webhooks. Workflows are defined via a unified JSON AST validated by Zod, enabling dual-mode authoring: a visual drag-and-drop canvas (`@xyflow/react`) in the Admin Portal and direct declarative schema authoring by AI agents. Workflows execute asynchronously via BullMQ and MariaDB, supporting rule-based staff assignment, automated notifications/WhatsApp, and stateful workflow suspension awaiting external webhook callbacks with correlation tokens.

---

## Technical Context

**Language/Version**: TypeScript 5.x (`strict: true`), Next.js 16 (App Router), React 19  
**Primary Dependencies**: `@xyflow/react` (React Flow v12 for visual DAG builder), `bullmq` (asynchronous step execution & queues), `zod` (AST and boundary validation), `mysql2` (MariaDB pool)  
**Storage**: MariaDB (`workflow_definitions`, `workflow_instances`, `workflow_step_logs`, `workflow_pending_webhooks`), Redis (BullMQ queue orchestration)  
**Testing**: Vitest (`pnpm test`), unit and integration tests co-located in `test/modules/workflows/`  
**Target Platform**: Node.js 20+ / Windows WAMP development, Linux production  
**Project Type**: Healthcare Clinical SaaS Modular Monolith  
**Performance Goals**: Event-to-execution dispatch latency < 50ms; resilient to 100+ concurrent workflow step jobs without memory degradation  
**Constraints**: Zero hardcoding (all thresholds in `src/config/workflows.ts`, copy in `src/copy/workflows.*.ts`); zero circular dependencies between modules; strict MariaDB Cairo timezone formatting (`YYYY-MM-DD HH:mm:ss`)  
**Scale/Scope**: Multi-tenant aware (`portal_tenants`); supports 500+ active workflow definitions with unbounded execution history  

---

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-evaluated post-design.*

| Principle | Status | Evaluation & Mitigations |
|---|---|---|
| **I. Fail Loud** | ✅ PASS | Every failed step transition or missing handler throws an explicit error, logs context, and updates `workflow_step_logs` with the exact error details. No silent fallbacks. |
| **II. No Hardcoded Values** | ✅ PASS | Configuration (queue names, default retries, backoff delays, webhook timeouts) extracted to `src/config/workflows.ts`. All UI labels, node types, and error strings placed in `src/copy/workflows.en.ts` and `src/copy/workflows.ar.ts`. |
| **III. Plan Before Act** | ✅ PASS | Complete design artifacts (`spec.md`, `research.md`, `data-model.md`, `contracts/`, `quickstart.md`, `plan.md`) created and aligned before implementation. |
| **IV. Non-Destructive External Integration** | ✅ PASS | ERPNext webhooks are consumed via standard HMAC-authenticated webhook ingestion without altering vendor core schemas or patching upstream DocTypes. |
| **V. SOLID & View-Component Separation** | ✅ PASS | `src/modules/workflows` is segregated into `domain`, `application`, and `infrastructure`. Visual canvas views are housed in `src/views/workflows/`, with reusable node UI components in `src/components/workflows/`. Modules register via inverted `IWorkflowRegistry`. |
| **VI. Strict Type Safety & Boundary Validation** | ✅ PASS | Strict Zod validation on graph AST, node payloads, and external webhook payloads. No `any` used; dynamic evaluations use a sandboxed AST rule evaluator without `eval()`. |
| **VII. Test-Driven Verification & Quality Gate** | ✅ PASS | Comprehensive test suite covering graph cycle detection, action execution, state transitions, and webhook resumption. Gate: `pnpm lint && pnpm type-check && pnpm test && pnpm build`. |

---

## Project Structure

### Documentation (this feature)

```text
specs/031-workflow-center/
├── spec.md              # Feature specification & user stories
├── research.md          # Architectural research & technology decisions
├── data-model.md        # MariaDB schemas, ERD, and state machine
├── quickstart.md        # Validation scenarios & end-to-end testing guide
├── contracts/           # TypeScript interfaces & Zod schemas
│   ├── workflow-ast.contract.ts
│   ├── workflow-registry.contract.ts
│   └── workflow-engine.contract.ts
└── plan.md              # Implementation roadmap & technical context
```

### Source Code Architecture

```text
src/
├── config/
│   └── workflows.ts                         # Queue names, timeouts, retry limits, defaults
├── copy/
│   ├── workflows.en.ts                      # English UI copy, node labels, error messages
│   └── workflows.ar.ts                      # Arabic UI localization
├── modules/
│   └── workflows/
│       ├── domain/
│       │   ├── contracts/
│       │   │   ├── workflow-ast.ts          # Zod AST schema & node types
│       │   │   ├── workflow-registry.ts     # Action and Trigger registration contracts
│       │   │   └── workflow-engine.ts       # Orchestration service contract
│       │   ├── ast-validator.ts             # Topological sort, cycle detector, disconnected node checker
│       │   ├── condition-evaluator.ts       # Safe deterministic rule evaluator (JSON-Logic)
│       │   └── types.ts                     # Domain entity types
│       ├── application/
│       │   ├── workflow-engine.service.ts   # Core step execution & state machine
│       │   ├── workflow-registry.service.ts # Inverted action & trigger container singleton
│       │   ├── workflow-definition.service.ts # CRUD for workflow ASTs
│       │   └── webhook-correlator.service.ts # Pause & resume token manager
│       └── infrastructure/
│           ├── repos/
│           │   ├── workflow-definition.repo.ts # MariaDB access for definitions
│           │   ├── workflow-instance.repo.ts   # MariaDB access for execution runs
│           │   ├── workflow-step-log.repo.ts   # Audit logging repo
│           │   └── workflow-webhook.repo.ts    # Correlation key token repo
│           ├── worker.ts                    # BullMQ step runner worker
│           └── event-bus.listener.ts        # Internal domain event subscriber
├── server/
│   └── db/
│       └── migrations/
│           └── 031-create-workflow-tables.sql # MariaDB table definitions
├── app/
│   ├── admin/
│   │   └── workflows/
│   │       ├── page.tsx                     # Workflows list & ledger route
│   │       ├── [workflowId]/
│   │       │   └── page.tsx                 # Visual Canvas Editor route
│   │       └── executions/
│   │           └── [instanceId]/
│   │               └── page.tsx             # Step-by-step Execution Audit view
│   └── api/
│       ├── workflows/
│       │   ├── route.ts                     # CRUD & AI JSON import API
│       │   └── [workflowId]/route.ts
│       └── webhooks/
│           └── workflows/
│               └── [correlationKey]/
│                   └── route.ts             # Webhook callback receiver for resumption
├── components/
│   └── workflows/                           # Reusable canvas nodes & controls
│       ├── CanvasToolbar.tsx
│       ├── nodes/
│       │   ├── TriggerNode.tsx
│       │   ├── ActionNode.tsx
│       │   ├── ConditionNode.tsx
│       │   ├── DelayNode.tsx
│       │   └── WaitForWebhookNode.tsx
│       └── JsonAstModal.tsx                 # AI JSON import/export modal
└── views/
    └── workflows/                           # Full-screen view implementations
        ├── WorkflowCanvasEditorView.tsx
        ├── WorkflowsLedgerView.tsx
        └── WorkflowExecutionDetailView.tsx
```

---

## Implementation Roadmap

1. **Phase 1: Database & Domain Layer**
   * Write SQL migration `031-create-workflow-tables.sql` and run on MariaDB.
   * Implement domain AST cycle detection and topological sorting in `src/modules/workflows/domain/ast-validator.ts`.
   * Implement safe condition evaluator in `src/modules/workflows/domain/condition-evaluator.ts`.
   * Implement `WorkflowRegistry` in `src/modules/workflows/application/workflow-registry.service.ts`.

2. **Phase 2: Execution Engine & Asynchronous Workers**
   * Create BullMQ queue `workflow-step-queue` in `src/config/workflows.ts` and `src/lib/queue/client.ts`.
   * Implement `WorkflowEngineService` with step execution, context mutation, and error backoff.
   * Implement `WebhookCorrelatorService` with secure correlation tokens and resume trigger.
   * Wire existing modules (`communications`, `notifications`, `roster`) to register default actions into `WorkflowRegistry`.

3. **Phase 3: Visual Builder & Admin Canvas**
   * Install and configure `@xyflow/react`.
   * Build custom node components (`TriggerNode`, `ActionNode`, `ConditionNode`, `DelayNode`, `WaitForWebhookNode`).
   * Build `WorkflowCanvasEditorView` with seamless AI JSON AST import/export and validation feedback.
   * Implement execution history viewer (`WorkflowExecutionDetailView`).

4. **Phase 4: Quality Gate & End-to-End Verification**
   * Implement unit tests in `test/modules/workflows/`.
   * Run end-to-end user story verification (Registration $\rightarrow$ Assignment $\rightarrow$ WhatsApp $\rightarrow$ Webhook Resume).
   * Verify verification gate: `pnpm lint && pnpm type-check && pnpm test && pnpm build`.
