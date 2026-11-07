# Phase 0: Technical Research & Architectural Decisions

**Feature**: 031-workflow-center (Workflow Center Native DAG Engine)  
**Date**: 2026-11-06  
**Status**: Completed  

---

## Decision 1: Visual Canvas & Graph AST Schema

### Decision: `@xyflow/react` (React Flow v12) with a Unified Zod Graph AST
* **Rationale**:
  * React Flow is the standard in React 19 / Next.js for interactive node-based editors. It offers first-class custom nodes, edge handles, and layout algorithms.
  * The canvas state serializes directly to a canonical JSON schema:
    ```json
    {
      "nodes": [
        { "id": "node_1", "type": "trigger", "data": { "event": "auth.user_registered" } },
        { "id": "node_2", "type": "action", "data": { "actionId": "roster.assign_assistant", "config": { ... } } }
      ],
      "edges": [
        { "id": "e1-2", "source": "node_1", "target": "node_2" }
      ]
    }
    ```
  * AI agents can easily emit, validate, and parse this schema because it separates Node configurations from Edge connections.
* **Alternatives Considered**:
  * *Mermaid or textual DSL*: Great for read-only documentation, but inadequate for drag-and-drop clinic admin configuration.
  * *Linear block builder only (no DAG)*: Simpler, but limits parallel operations (e.g., sending WhatsApp and notifying assistant simultaneously). A DAG schema supports both linear and parallel flows.

---

## Decision 2: Decoupled Registry Pattern for Modular Monolith (SOLID & DRY)

### Decision: Inverted Action & Trigger Registry (`WorkflowRegistry`)
* **Rationale**:
  * In a Modular Monolith, the `workflows` module must never directly import internal services from `communications`, `roster`, or `clinical`. Doing so causes circular dependencies and tight coupling.
  * Instead, `workflows` defines standard TypeScript contracts:
    * `WorkflowTriggerDefinition`: defines the event type, parameter schema, and description.
    * `WorkflowActionDefinition`: defines the action ID, input Zod schema, output Zod schema, and execution handler `(params, context) => Promise<ActionResult>`.
  * During system bootstrap, other modules register their exported capabilities into `WorkflowRegistry`:
    * `communications` registers `communications.send_whatsapp`, `communications.send_email`.
    * `notifications` registers `notifications.send_in_app`.
    * `roster` registers `roster.assign_assistant`, `roster.find_on_duty_staff`.
    * `erpnext` registers `erpnext.create_patient`, `erpnext.update_doc_status`.
* **Alternatives Considered**:
  * *Hardcoded switch-statements in the engine*: Violates the Open/Closed Principle (every new action requires modifying workflow engine code).
  * *HTTP microservice calls*: Adds unnecessary network latency, serialization overhead, and auth complexity inside the same monolith.

---

## Decision 3: Dynamic Rule & Condition Evaluation Engine

### Decision: Safe AST Expression Evaluator (JSON-Logic / Tokenized AST)
* **Rationale**:
  * Clinic admins need to express conditional routing: e.g., `user.branch == 'Downtown' && user.age >= 18`.
  * Using JavaScript `eval()` or `new Function()` violates Principle VI (Security & Sandboxing) and introduces high-risk Remote Code Execution (RCE) vulnerabilities.
  * We adopt a deterministic, sandboxed rule evaluator (`json-logic-engine` or typed AST condition evaluator) that resolves context paths safely and executes standard operators (`==`, `!=`, `>`, `<`, `in`, `contains`, `and`, `or`).
* **Alternatives Considered**:
  * *Custom Regex parsing*: Too brittle and prone to injection errors.
  * *Full Lua / JS Sandbox (e.g. vm2)*: Heavyweight and known for sandbox escape CVEs. JSON-Logic is pure data and completely unexploitable.

---

## Decision 4: Asynchronous Pause & Webhook Resumption Strategy

### Decision: MariaDB Correlation Table + BullMQ Resumption Worker
* **Rationale**:
  * Healthcare workflows frequently wait for human or external machine actions (e.g., patient filling out a form, doctor signing an order, payment gateway callback).
  * When a workflow reaches a `wait_for_webhook` node:
    1. The step generates a cryptographically secure `correlation_key` (UUIDv4 or random 32-char token).
    2. A record is inserted into `workflow_pending_webhooks` containing `instance_id`, `node_id`, `correlation_key`, `tenant_id`, and `expires_at`.
    3. The workflow instance in `workflow_instances` transitions to status `SUSPENDED`.
    4. An optional delayed BullMQ job is scheduled for the timeout (TTL fallback).
  * When the external form service submits a response to `/api/webhooks/workflows/[correlationKey]`:
    1. The webhook verifies the key, records the payload, and deletes/marks the pending key as resolved.
    2. A resume job is dispatched to BullMQ: `getWorkflowQueue().add('resume-step', { instanceId, nodeId, payload })`.
    3. The execution engine resumes downstream edges seamlessly.
* **Alternatives Considered**:
  * *Long polling or sleep in worker*: Extremely expensive, ties up BullMQ workers, and fails if the node restarts.
  * *Cron polling external APIs*: Inefficient, high API quota consumption, and introduces latency.

---

## Decision 5: Multi-Tenancy & Data Storage Invariants

### Decision: Tenant-Scoped MariaDB Tables + Strict Cairo Timezone Formatting
* **Rationale**:
  * Follows Nutrishift's centralized `portal_tenants` model: every workflow definition and instance is scoped by `tenant_id`.
  * Conforms strictly to Constitution Principle II & MariaDB datetime format: `formatMariaDbDateTime` (`YYYY-MM-DD HH:mm:ss`, Africa/Cairo).
* **Alternatives Considered**:
  * Storing workflows in Redis: Loss of relational integrity, no structured audit queryability, and memory bloat over time.
