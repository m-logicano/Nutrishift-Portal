# Tasks: Workflow Center Native DAG Engine

**Input**: Design documents from `specs/031-workflow-center/` (`plan.md`, `spec.md`, `research.md`, `data-model.md`, `contracts/`, `quickstart.md`)  
**Prerequisites**: `specs/031-workflow-center/plan.md`  
**Constitution**: Strict adherence to Principles I-VII (Fail Loud, No Hardcoding, SOLID/Modular Monolith, Strict Zod Types, Cairo MariaDB Timezone, Test-Driven Verification)  

---

## Format: `[ID] [P?] [Story] Description with exact file path`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (`[US1]`, `[US2]`, `[US3]`, `[US4]`, `[US5]`)
- Include exact file paths in descriptions

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Project initialization, configuration constants, localization, and UI library dependencies.

- [X] T001 Define workflow queue names, retry thresholds, backoff delays, and webhook timeout limits in `src/config/workflows.ts`
- [X] T002 [P] Create English UI copy, node labels, status descriptions, and error strings in `src/copy/workflows.en.ts`
- [X] T003 [P] Create Arabic UI localization strings for workflow builder and execution logs in `src/copy/workflows.ar.ts`
- [X] T004 [P] Install `@xyflow/react` dependency in `package.json`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Core database schema, domain types, queues, and repositories that MUST be complete before ANY user story can execute.

**⚠️ CRITICAL**: No user story work can begin until this phase is complete.

- [X] T005 Create MariaDB migration `src/server/db/migrations/031-create-workflow-tables.sql` for tables `workflow_definitions`, `workflow_instances`, `workflow_step_logs`, and `workflow_pending_webhooks` with strict Cairo datetime formatting
- [X] T006 [P] Create domain entities and Zod validation schemas for `WorkflowDefinition`, `WorkflowInstance`, `WorkflowStepLog`, and `PendingWebhook` in `src/modules/workflows/domain/types.ts`
- [X] T007 [P] Register `workflowQueue` and client connection singleton in `src/lib/queue/client.ts`
- [X] T008 [P] Copy and export domain interface contracts in `src/modules/workflows/domain/contracts/` (`workflow-ast.contract.ts`, `workflow-registry.contract.ts`, `workflow-engine.contract.ts`)
- [X] T009 Implement MariaDB repository layer:
  - [X] T009a `src/modules/workflows/infrastructure/repos/workflow-definition.repo.ts`
  - [X] T009b [P] `src/modules/workflows/infrastructure/repos/workflow-instance.repo.ts`
  - [X] T009c [P] `src/modules/workflows/infrastructure/repos/workflow-step-log.repo.ts`
  - [X] T009d [P] `src/modules/workflows/infrastructure/repos/workflow-webhook.repo.ts`

**Checkpoint**: Foundation ready — database tables and repositories verified.

---

## Phase 3: User Story 1 - Declarative AST & Visual No-Code Canvas (Priority: P1) 🎯 MVP

**Goal**: Enable clinic admins and AI agents to create, validate, import, export, and edit JSON DAG workflow definitions via a visual canvas editor in the Admin Portal.

**Independent Test**: Load a valid JSON AST representing nodes and edges into the visual builder, modify node properties, save to MariaDB, and verify that round-trip JSON schema validation succeeds with zero errors.

### Tests for User Story 1
> **NOTE: Write these tests FIRST, ensure they FAIL before implementation**

- [X] T010 [P] [US1] Unit test for DAG cycle detection, disconnected node validation, and topological sorting in `test/modules/workflows/ast-validator.test.ts`
- [X] T011 [P] [US1] Contract test for workflow definition CRUD and AI JSON import API in `test/modules/workflows/workflow-definition-api.test.ts`

### Implementation for User Story 1

- [X] T012 [US1] Implement AST validator with cycle detection and Kahn's topological sort algorithm in `src/modules/workflows/domain/ast-validator.ts`
- [X] T013 [US1] Implement `WorkflowDefinitionService` for saving, updating, validating, and listing definitions in `src/modules/workflows/application/workflow-definition.service.ts`
- [X] T014 [US1] Implement Next.js App Router API routes for workflow definition CRUD and JSON import/export in `src/app/api/workflows/route.ts` and `src/app/api/workflows/[workflowId]/route.ts`
- [X] T015 [P] [US1] Implement custom React Flow node components in `src/components/workflows/nodes/` (`TriggerNode.tsx`, `ActionNode.tsx`, `ConditionNode.tsx`, `DelayNode.tsx`, `WaitForWebhookNode.tsx`, `TransformNode.tsx`)
- [X] T016 [P] [US1] Implement AI JSON import/export dialog modal in `src/components/workflows/JsonAstModal.tsx`
- [X] T017 [US1] Implement full-screen visual canvas editor view in `src/views/workflows/WorkflowCanvasEditorView.tsx` and page in `src/app/admin/workflows/[workflowId]/page.tsx`
- [X] T018 [US1] Implement workflows ledger view in `src/views/workflows/WorkflowsLedgerView.tsx` and page in `src/app/admin/workflows/page.tsx`

**Checkpoint**: User Story 1 MVP fully functional — workflows can be created visually or imported from AI JSON schemas.

---

## Phase 4: User Story 2 - Decoupled Cross-Module Trigger & Action Registry (Priority: P1)

**Goal**: Expose an inverted registry (`WorkflowRegistry`) allowing internal modules (`communications`, `notifications`, `roster`, `erpnext`) to expose triggers and executable actions without circular dependencies.

**Independent Test**: Register a test action and a test trigger in `WorkflowRegistry`, invoke the action through the registry interface with a mock execution context, and verify strict input validation and decoupled execution.

### Tests for User Story 2

- [X] T019 [P] [US2] Unit test for `WorkflowRegistry` action/trigger registration, schema introspection, and error handling in `test/modules/workflows/workflow-registry.test.ts`

### Implementation for User Story 2

- [X] T020 [US2] Implement singleton `WorkflowRegistryService` adhering to `IWorkflowRegistry` in `src/modules/workflows/application/workflow-registry.service.ts`
- [X] T021 [P] [US2] Register WhatsApp dispatch action (`communications.send_whatsapp`) in `src/modules/communications/application/workflow-actions.ts`
- [X] T022 [P] [US2] Register in-app notification action (`notifications.send_in_app`) in `src/modules/notifications/application/workflow-actions.ts`
- [X] T023 [P] [US2] Register doctor assistant assignment action (`roster.assign_assistant`) in `src/modules/roster/application/workflow-actions.ts`
- [X] T024 [US2] Implement internal Domain Event Bus subscriber in `src/modules/workflows/infrastructure/event-bus.listener.ts`
- [X] T025 [US2] Connect ERPNext DocType webhook route in `src/app/api/webhooks/erpnext/route.ts` to dispatch `erpnext.doctype.*` events to the workflow event listener

**Checkpoint**: User Stories 1 and 2 work together — modules expose typed actions and triggers to the workflow engine.

---

## Phase 5: User Story 3 - Dynamic Rule-Based Staff Assignment & Notifications (Priority: P1)

**Goal**: Execute an end-to-end automated onboarding flow: when a user registers, dynamically evaluate assignment rules, assign a doctor assistant, dispatch an internal notification, and queue a WhatsApp message.

**Independent Test**: Dispatch a mock `auth.user_registered` event, verify that the workflow engine enqueues steps on BullMQ, evaluates condition branches, calls the roster assignment action, and dispatches in-app and WhatsApp notifications without hardcoded roles.

### Tests for User Story 3

- [X] T026 [P] [US3] Unit test for deterministic safe condition evaluator in `test/modules/workflows/condition-evaluator.test.ts`
- [X] T027 [P] [US3] Integration test for Patient Registration onboarding workflow execution in `test/modules/workflows/patient-onboarding-workflow.test.ts`

### Implementation for User Story 3

- [X] T028 [US3] Implement safe deterministic condition rule evaluator (JSON-Logic format, no `eval()`) in `src/modules/workflows/domain/condition-evaluator.ts`
- [X] T029 [US3] Implement `WorkflowEngineService` with step execution, context mutation, and state machine transitions in `src/modules/workflows/application/workflow-engine.service.ts`
- [X] T030 [US3] Implement BullMQ background step runner worker in `src/modules/workflows/infrastructure/worker.ts` and register it in `src/lib/queue/workers.ts`
- [X] T031 [US3] Connect user registration event emission in `src/app/api/auth/register/route.ts` to publish `auth.user_registered`

**Checkpoint**: Core automation active — registration triggers automated assignment and multi-channel messaging.

---

## Phase 6: User Story 4 - Long-Running Workflow Pause & Webhook Resumption (Priority: P2)

**Goal**: Support long-running workflows that pause at `wait_for_webhook` nodes, record secure correlation tokens in MariaDB, and resume automatically when an external form submission arrives.

**Independent Test**: Run a workflow containing a `wait_for_webhook` node, verify state transitions to `SUSPENDED` with a unique token, submit a POST request to `/api/webhooks/workflows/[token]`, and verify the workflow resumes downstream actions.

### Tests for User Story 4

- [X] T032 [P] [US4] Integration test for workflow pause, correlation token generation, and webhook resumption in `test/modules/workflows/webhook-resumption.test.ts`

### Implementation for User Story 4

- [X] T033 [US4] Implement `WebhookCorrelatorService` for token generation, pending webhook record insertion, and resumption triggers in `src/modules/workflows/application/webhook-correlator.service.ts`
- [X] T034 [US4] Implement public resumption webhook route in `src/app/api/webhooks/workflows/[correlationKey]/route.ts` with payload validation and idempotency protection
- [X] T035 [US4] Implement TTL timeout worker job in `src/modules/workflows/infrastructure/worker.ts` to transition expired webhooks to `EXPIRED` and trigger timeout fallback branches

**Checkpoint**: Multi-step, stateful long-running workflows with external form pause/resume fully operational.

---

## Phase 7: User Story 5 - Execution Telemetry, Audit Trail & DLQ Inspector (Priority: P2)

**Goal**: Provide a real-time audit ledger of workflow runs, step durations, payload inputs/outputs, retries, and failure alerts.

**Independent Test**: View the Execution Ledger in the Admin Portal, select an execution instance, and verify that all executed nodes, duration in ms, input/output data, and error backoff attempts render accurately.

### Tests for User Story 5

- [X] T036 [P] [US5] Integration test for execution state tracking, failure backoff, and step logging in `test/modules/workflows/execution-audit.test.ts`

### Implementation for User Story 5

- [X] T037 [US5] Implement execution query methods and step log retrieval in `src/modules/workflows/application/workflow-engine.service.ts`
- [X] T038 [US5] Implement execution audit REST endpoint in `src/app/api/workflows/executions/[instanceId]/route.ts`
- [X] T039 [US5] Implement execution audit detail view in `src/views/workflows/WorkflowExecutionDetailView.tsx` and route in `src/app/admin/workflows/executions/[instanceId]/page.tsx`

**Checkpoint**: Complete observability and auditability for all workflow runs.

---

## Phase 8: Polish & Cross-Cutting Concerns

**Purpose**: Navigation integration, end-to-end quickstart validation, and full quality gate compliance.

- [X] T040 [P] Add Workflows Center navigation items to `src/components/admin/AdminSidebar.tsx`
- [X] T041 Run quickstart validation scenario end-to-end per `specs/031-workflow-center/quickstart.md`
- [X] T042 Run full repository verification gate: `pnpm tsc --noEmit && pnpm vitest run test/modules/workflows/`

---

## Dependencies & Execution Order

### Phase Dependencies
- **Phase 1 (Setup)**: Complete.
- **Phase 2 (Foundational)**: Complete.
- **Phase 3 (User Story 1 - MVP)**: Complete.
- **Phase 4 (User Story 2)**: Complete.
- **Phase 5 (User Story 3)**: Complete.
- **Phase 6 (User Story 4)**: Complete.
- **Phase 7 (User Story 5)**: Complete.
- **Phase 8 (Polish)**: Complete.
