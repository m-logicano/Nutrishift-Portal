# Phase 1: Data Model & Schema Specification

**Feature**: 031-workflow-center (Workflow Center Native DAG Engine)  
**Date**: 2026-11-06  
**Status**: Specified  

---

## 1. Entity-Relationship Overview

```mermaid
erDiagram
    PORTAL_TENANTS ||--o{ WORKFLOW_DEFINITIONS : owns
    WORKFLOW_DEFINITIONS ||--o{ WORKFLOW_INSTANCES : executes
    WORKFLOW_INSTANCES ||--o{ WORKFLOW_STEP_LOGS : records
    WORKFLOW_INSTANCES ||--o{ WORKFLOW_PENDING_WEBHOOKS : awaits

    WORKFLOW_DEFINITIONS {
        string id PK
        string tenant_id FK
        string name
        string description
        string trigger_event
        json ast_definition
        boolean is_active
        int version
        datetime created_at
        datetime updated_at
    }

    WORKFLOW_INSTANCES {
        string id PK
        string workflow_id FK
        string tenant_id FK
        string status
        string trigger_event
        json initial_payload
        json current_context
        string current_node_id
        string error_message
        datetime started_at
        datetime completed_at
        datetime updated_at
    }

    WORKFLOW_STEP_LOGS {
        string id PK
        string instance_id FK
        string node_id
        string node_type
        string action_id
        string status
        json input_data
        json output_data
        string error_details
        int duration_ms
        int attempt_count
        datetime executed_at
    }

    WORKFLOW_PENDING_WEBHOOKS {
        string id PK
        string instance_id FK
        string node_id
        string tenant_id FK
        string correlation_key UK
        json received_payload
        string status
        datetime expires_at
        datetime created_at
        datetime resolved_at
    }
```

---

## 2. Table Schemas & Validation Rules

### Table 1: `workflow_definitions`
Stores the authoring definitions of workflows (both visual canvas and declarative AI JSON AST).

```sql
CREATE TABLE IF NOT EXISTS workflow_definitions (
  id VARCHAR(64) PRIMARY KEY,
  tenant_id VARCHAR(64) NOT NULL,
  name VARCHAR(128) NOT NULL,
  description TEXT NULL,
  trigger_event VARCHAR(128) NOT NULL,
  ast_definition JSON NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  version INT NOT NULL DEFAULT 1,
  created_by VARCHAR(64) NULL,
  created_at DATETIME NOT NULL,
  updated_at DATETIME NOT NULL,
  INDEX idx_wfd_tenant_trigger (tenant_id, trigger_event, is_active),
  INDEX idx_wfd_tenant_updated (tenant_id, updated_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
```

**Zod Validation Schema**:
```typescript
export const WorkflowDefinitionSchema = z.object({
  id: z.string().min(1).max(64),
  tenant_id: z.string().min(1).max(64),
  name: z.string().min(2).max(128),
  description: z.string().nullable().optional(),
  trigger_event: z.string().min(2).max(128),
  ast_definition: WorkflowAstSchema, // Node & Edge Graph
  is_active: z.boolean().default(true),
  version: z.number().int().min(1).default(1),
  created_by: z.string().max(64).nullable().optional(),
  created_at: z.string(),
  updated_at: z.string(),
});
```

---

### Table 2: `workflow_instances`
Represents an ongoing or completed execution run triggered by an event.

```sql
CREATE TABLE IF NOT EXISTS workflow_instances (
  id VARCHAR(64) PRIMARY KEY,
  workflow_id VARCHAR(64) NOT NULL,
  tenant_id VARCHAR(64) NOT NULL,
  status ENUM('PENDING', 'RUNNING', 'SUSPENDED', 'COMPLETED', 'FAILED', 'CANCELLED') NOT NULL DEFAULT 'PENDING',
  trigger_event VARCHAR(128) NOT NULL,
  initial_payload JSON NOT NULL,
  current_context JSON NOT NULL,
  current_node_id VARCHAR(64) NULL,
  error_message TEXT NULL,
  started_at DATETIME NOT NULL,
  completed_at DATETIME NULL,
  updated_at DATETIME NOT NULL,
  INDEX idx_wfi_tenant_status (tenant_id, status),
  INDEX idx_wfi_workflow_id (workflow_id),
  INDEX idx_wfi_started (tenant_id, started_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
```

**State Machine Transitions**:
* `PENDING` $\rightarrow$ `RUNNING`: Worker begins executing initial node.
* `RUNNING` $\rightarrow$ `SUSPENDED`: Execution reaches `wait_for_webhook` or scheduled `delay`.
* `SUSPENDED` $\rightarrow$ `RUNNING`: Webhook callback received or delay timer fires.
* `RUNNING` $\rightarrow$ `COMPLETED`: Terminal nodes successfully executed.
* `RUNNING` / `SUSPENDED` $\rightarrow$ `FAILED`: Terminal action failure after all BullMQ retries exhausted or TTL timeout without fallback.
* `RUNNING` / `SUSPENDED` $\rightarrow$ `CANCELLED`: Operator manually cancels run.

---

### Table 3: `workflow_step_logs`
Fine-grained audit trail of each node executed during an instance run.

```sql
CREATE TABLE IF NOT EXISTS workflow_step_logs (
  id VARCHAR(64) PRIMARY KEY,
  instance_id VARCHAR(64) NOT NULL,
  node_id VARCHAR(64) NOT NULL,
  node_type VARCHAR(32) NOT NULL,
  action_id VARCHAR(128) NULL,
  status ENUM('RUNNING', 'COMPLETED', 'FAILED', 'SKIPPED') NOT NULL,
  input_data JSON NULL,
  output_data JSON NULL,
  error_details TEXT NULL,
  duration_ms INT NOT NULL DEFAULT 0,
  attempt_count INT NOT NULL DEFAULT 1,
  executed_at DATETIME NOT NULL,
  INDEX idx_wsl_instance (instance_id),
  INDEX idx_wsl_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
```

---

### Table 4: `workflow_pending_webhooks`
Tracks suspended workflow nodes waiting for external webhook callbacks.

```sql
CREATE TABLE IF NOT EXISTS workflow_pending_webhooks (
  id VARCHAR(64) PRIMARY KEY,
  instance_id VARCHAR(64) NOT NULL,
  node_id VARCHAR(64) NOT NULL,
  tenant_id VARCHAR(64) NOT NULL,
  correlation_key VARCHAR(128) UNIQUE NOT NULL,
  received_payload JSON NULL,
  status ENUM('PENDING', 'RESOLVED', 'EXPIRED') NOT NULL DEFAULT 'PENDING',
  expires_at DATETIME NOT NULL,
  created_at DATETIME NOT NULL,
  resolved_at DATETIME NULL,
  INDEX idx_wpw_corr (correlation_key),
  INDEX idx_wpw_status_expires (status, expires_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
```
