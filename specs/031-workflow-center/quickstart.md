# Quickstart & Verification Guide: Workflow Center Native DAG

**Feature**: 031-workflow-center  
**Date**: 2026-11-06  

---

## Prerequisites

1. MariaDB running with database `nutrishift_portal` (or local test database).
2. Redis running on `127.0.0.1:6379`.
3. Valid `.env` configuration file with database credentials.

---

## 1. Setup & Migration

Run the database migration to create the workflow tables:

```bash
# Execute workflow schema migration
pnpm tsx src/server/db/migrations/031-create-workflow-tables.ts
```

Verify tables created in MariaDB:
- `workflow_definitions`
- `workflow_instances`
- `workflow_step_logs`
- `workflow_pending_webhooks`

---

## 2. Automated Test Suite Execution

Run the co-located unit and integration tests:

```bash
# Run workflow DAG validation, AST cycle detection, and Registry tests
pnpm test test/modules/workflows/workflow-ast.test.ts
pnpm test test/modules/workflows/workflow-registry.test.ts
pnpm test test/modules/workflows/workflow-engine.test.ts
```

---

## 3. End-to-End Scenario: Patient Registration $\rightarrow$ Assistant Assignment $\rightarrow$ WhatsApp $\rightarrow$ Intake Form Webhook Resume

### Scenario Steps:
1. **Define the Workflow**:
   A workflow is seeded in `workflow_definitions` for event `auth.user_registered`:
   * **Node 1 (Trigger)**: `auth.user_registered`
   * **Node 2 (Action)**: `roster.assign_assistant` (rule: round-robin or branch-based)
   * **Node 3 (Action)**: `communications.send_whatsapp` (sends intake form link containing generated correlation token `cor_xyz123`)
   * **Node 4 (WaitForWebhook)**: Pauses execution until `POST /api/webhooks/workflows/cor_xyz123` is received.
   * **Node 5 (Action)**: `notifications.send_in_app` (alerts assistant that the form was completed).

2. **Trigger the Event**:
   Simulate patient registration via the domain event publisher or test script:
   ```bash
   pnpm tsx scripts/test-trigger-workflow.ts --event "auth.user_registered" --patientId "PAT-0099" --branch "Downtown"
   ```

3. **Verify Suspension**:
   * Inspect `workflow_instances`: status must be `SUSPENDED`, `current_node_id` = `node_4`.
   * Inspect `workflow_pending_webhooks`: `correlation_key` exists and status is `PENDING`.

4. **Simulate Form Submission Webhook**:
   Send a mock webhook simulating Google Forms / Typeform:
   ```bash
   curl -X POST http://localhost:3000/api/webhooks/workflows/cor_xyz123 \
     -H "Content-Type: application/json" \
     -d '{"blood_type": "O+", "allergies": ["Penicillin"], "height_cm": 178, "weight_kg": 75}'
   ```

5. **Verify Completion**:
   * Inspect `workflow_instances`: status transitions to `COMPLETED`.
   * Inspect `workflow_step_logs`: Node 5 completed with success, and in-app notification is delivered to the assigned assistant.
