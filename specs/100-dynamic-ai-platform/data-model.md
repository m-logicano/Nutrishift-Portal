# Phase 1 Data Model: Dynamic Multi-Tenant AI Platform

**Feature**: `100-dynamic-ai-platform` | **Date**: 2026-12-06 | **Spec**: [spec.md](spec.md)

---

## 1. Entity Relationship Overview

```text
ai_providers (1) ─────────────────────< (N) ai_provider_accounts (1)
   │                                              │               │
   │                                              │               ├──< (N) ai_provider_account_assignments >── portal_tenants
   │                                              │               └──< (N) ai_user_account_access
   │                                              │
   └──< (N) ai_routing_profile_routes >───────────┘ (optional pinned account_id)
                 ▲
                 │ (N) ordered by route_order
ai_routing_profiles (1)   [UNIQUE(scope_tenant_key, profile_key)]

ai_usage_stats ──> hourly atomic rollup per (bucket_hour, tenant_id, account_id, provider_id, model_name, scope_profile_key, scope_user_key)
```

Migration `src/server/db/migrations/054-create-dynamic-ai-platform.sql` creates all 7 InnoDB (`utf8mb4_unicode_ci`) tables using standard DDL statements and drops legacy `ai_extraction_profiles` (`DROP TABLE IF EXISTS ai_extraction_profiles;`).

---

## 2. Database Entities & Zod Validation Schemas

### 2.1 `ai_providers` (Provider Blueprints & Dynamic Schemas)

Stores declarative AI provider blueprints, dynamic field schemas (`credential_schema_json`, `model_config_schema_json`), request/response/error/discovery mappings (`mapping_config_json`), model catalog (`available_models_json`), and provider capabilities (`capabilities_json`).

```sql
CREATE TABLE IF NOT EXISTS ai_providers (
  id VARCHAR(64) PRIMARY KEY,
  provider_key VARCHAR(64) NOT NULL UNIQUE,
  display_name VARCHAR(120) NOT NULL,
  display_name_ar VARCHAR(120) NOT NULL,
  protocol_family ENUM('google_gemini', 'openai_compatible', 'anthropic_messages', 'custom_http') NOT NULL,
  description VARCHAR(500) NULL,
  is_built_in BOOLEAN NOT NULL DEFAULT FALSE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  credential_schema_json JSON NOT NULL,
  model_config_schema_json JSON NOT NULL,
  mapping_config_json JSON NOT NULL,
  available_models_json JSON NOT NULL,
  capabilities_json JSON NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_ai_provider_active (is_active, protocol_family)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
```

- **Key Validation Rules**:
  - `provider_key`: lowercase slug `^[a-z0-9_]{2,64}$`; rows with `is_built_in = true` cannot be deleted.
  - `credential_schema_json` & `model_config_schema_json`: arrays (max `AI_CONFIG.security.maxSchemaFields = 25`) of `AIProviderFieldDescriptor` validated against prototype-pollution keys (`__proto__`, `constructor`, `prototype`).
  - `mapping_config_json.endpointPaths`: custom URLs verified by `validateAiEndpointUrl()` against SSRF rules unless `AI_ALLOW_PRIVATE_ENDPOINTS === 'true'`.
  - `available_models_json`: non-empty model catalog with optional per-model `capabilities` subset (`text_completion`, `chat_stream`, `structured_json`, `vision`, `pdf`), `contextWindow`, `maxOutputTokens`, and `inputCostPer1M` / `outputCostPer1M`.

---

### 2.2 `ai_provider_accounts` (Encrypted Multi-Tenant Account Vault)

Stores AES-256-GCM encrypted credentials paired with ownership scope, optional branch/user affinity, health status, HTTP 429 cooldown state, and global account limits.

```sql
CREATE TABLE IF NOT EXISTS ai_provider_accounts (
  id VARCHAR(64) PRIMARY KEY,
  provider_id VARCHAR(64) NOT NULL,
  account_name VARCHAR(140) NOT NULL,
  ownership_scope ENUM('tenant', 'shared_assigned', 'platform_global', 'user_byok') NOT NULL,
  owner_tenant_id VARCHAR(64) NULL,
  branch_id VARCHAR(64) NULL,
  owner_user_id VARCHAR(64) NULL,
  credentials_encrypted TEXT NOT NULL,
  credential_hints_json JSON NOT NULL,
  model_config_overrides_json JSON NULL,
  default_model VARCHAR(140) NULL,
  allowed_models_json JSON NULL,
  priority INT NOT NULL DEFAULT 100,
  daily_request_limit INT NULL,
  daily_token_limit BIGINT NULL,
  monthly_token_limit BIGINT NULL,
  is_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  health_status ENUM('healthy', 'degraded', 'failing', 'unconfigured') NOT NULL DEFAULT 'unconfigured',
  last_health_check_at DATETIME NULL,
  last_health_error VARCHAR(500) NULL,
  cooldown_until DATETIME NULL,
  created_by VARCHAR(64) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_ai_acct_scope (ownership_scope, owner_tenant_id, branch_id, owner_user_id),
  INDEX idx_ai_acct_provider (provider_id, is_enabled, health_status),
  INDEX idx_ai_acct_cooldown (cooldown_until),
  CONSTRAINT fk_ai_acct_provider FOREIGN KEY (provider_id) REFERENCES ai_providers(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
```

- **Key Validation & Security Invariants**:
  - **Scope Ownership Invariants**:
    - `'tenant'`: requires non-empty `owner_tenant_id`, optional `branch_id`, `owner_user_id = NULL`.
    - `'user_byok'`: requires non-empty `owner_tenant_id` AND `owner_user_id`.
    - `'shared_assigned'` / `'platform_global'`: requires `owner_tenant_id = NULL`, `branch_id = NULL`, `owner_user_id = NULL`, and mutation permission `admin:ai:manage_shared_vault`.
  - **AAD Immutability**: Encryption AAD is `ownership_scope` -> `owner_tenant_id` (`tenant` / `user_byok`) or `'system_global'` (`shared_assigned` / `platform_global`). `ownership_scope` and `owner_tenant_id` are immutable on account update.
  - **Masked Output**: API/UI DTO (`AIAccountDTO`) exposes only `credential_hints_json` (e.g. `AIza••••9x2Q`) and never returns `credentials_encrypted` or raw plaintext.

---

### 2.3 `ai_provider_account_assignments` (Shared Pool <-> Tenant Assignments)

Explicitly authorizes specific `portal_tenants` to consume a `shared_assigned` account with per-tenant priority, model allowlists, and token/request budgets.

```sql
CREATE TABLE IF NOT EXISTS ai_provider_account_assignments (
  id VARCHAR(64) PRIMARY KEY,
  account_id VARCHAR(64) NOT NULL,
  tenant_id VARCHAR(64) NOT NULL,
  priority INT NOT NULL DEFAULT 100,
  allowed_models_json JSON NULL,
  daily_request_limit INT NULL,
  daily_token_limit BIGINT NULL,
  monthly_token_limit BIGINT NULL,
  is_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  assigned_by VARCHAR(64) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_ai_account_tenant (account_id, tenant_id),
  INDEX idx_ai_assign_tenant (tenant_id, is_enabled, priority),
  CONSTRAINT fk_ai_assign_account FOREIGN KEY (account_id) REFERENCES ai_provider_accounts(id) ON DELETE CASCADE,
  CONSTRAINT fk_ai_assign_tenant FOREIGN KEY (tenant_id) REFERENCES portal_tenants(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
```

---

### 2.4 `ai_user_account_access` (Granular User Access & Quotas)

Optional per-user enablement or token budget override on a tenant or shared account.

```sql
CREATE TABLE IF NOT EXISTS ai_user_account_access (
  id VARCHAR(64) PRIMARY KEY,
  account_id VARCHAR(64) NOT NULL,
  tenant_id VARCHAR(64) NOT NULL,
  user_id VARCHAR(64) NOT NULL,
  is_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  daily_token_limit BIGINT NULL,
  monthly_token_limit BIGINT NULL,
  granted_by VARCHAR(64) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_ai_account_user (account_id, tenant_id, user_id),
  INDEX idx_ai_user_lookup (tenant_id, user_id, is_enabled),
  CONSTRAINT fk_ai_user_access_account FOREIGN KEY (account_id) REFERENCES ai_provider_accounts(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
```

---

### 2.5 `ai_routing_profiles` & `ai_routing_profile_routes` (Capability Profiles & Fallback Chains)

Replaces `ai_extraction_profiles`. Uses non-nullable `scope_tenant_key` (`tenant_id` or `'__platform__'`) to avoid MariaDB nullable unique duplicate rows.

```sql
CREATE TABLE IF NOT EXISTS ai_routing_profiles (
  id VARCHAR(64) PRIMARY KEY,
  scope_tenant_key VARCHAR(64) NOT NULL,
  tenant_id VARCHAR(64) NULL,
  profile_key VARCHAR(80) NOT NULL,
  display_name VARCHAR(140) NOT NULL,
  display_name_ar VARCHAR(140) NULL,
  capability ENUM('chat_stream', 'structured_extraction', 'multimodal_extraction', 'text_completion') NOT NULL,
  system_prompt TEXT NULL,
  temperature DECIMAL(3,2) NOT NULL DEFAULT 0.10,
  max_output_tokens INT NULL,
  timeout_ms INT NOT NULL DEFAULT 35000,
  max_retries INT NOT NULL DEFAULT 2,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_ai_routing_profile (scope_tenant_key, profile_key),
  INDEX idx_ai_profile_lookup (profile_key, is_active)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS ai_routing_profile_routes (
  id VARCHAR(64) PRIMARY KEY,
  profile_id VARCHAR(64) NOT NULL,
  route_order INT NOT NULL,
  provider_id VARCHAR(64) NOT NULL,
  account_id VARCHAR(64) NULL,
  model_name VARCHAR(140) NOT NULL,
  model_config_json JSON NULL,
  is_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_ai_profile_route_order (profile_id, route_order),
  INDEX idx_ai_route_profile (profile_id, is_enabled, route_order),
  CONSTRAINT fk_ai_route_profile FOREIGN KEY (profile_id) REFERENCES ai_routing_profiles(id) ON DELETE CASCADE,
  CONSTRAINT fk_ai_route_provider FOREIGN KEY (provider_id) REFERENCES ai_providers(id) ON DELETE RESTRICT,
  CONSTRAINT fk_ai_route_account FOREIGN KEY (account_id) REFERENCES ai_provider_accounts(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
```

- **Pre-seeded Platform Profiles** (`scope_tenant_key = '__platform__'`):
  1. `clinical_consult_chat` (`chat_stream`)
  2. `clinical_investigations_default` (`multimodal_extraction`)
  3. `service_reports_inbody_ocr` (`multimodal_extraction`)
  4. `workflow_default_text` (`text_completion`)
  5. `workflow_structured_extraction` (`structured_extraction`)
  6. `workflow_ast_generator` (`structured_extraction`)

---

### 2.6 `ai_usage_stats` (Hourly Token & Cost Telemetry)

Aggregates usage hourly per `(bucket_hour, tenant_id, account_id, provider_id, model_name, scope_profile_key, scope_user_key)` with non-nullable normalized scope keys (`'__none__'` / `'__all__'`) so atomic `INSERT ... ON DUPLICATE KEY UPDATE` never creates duplicate NULL rows.

```sql
CREATE TABLE IF NOT EXISTS ai_usage_stats (
  id VARCHAR(64) PRIMARY KEY,
  bucket_hour DATETIME NOT NULL,
  tenant_id VARCHAR(64) NOT NULL,
  account_id VARCHAR(64) NOT NULL,
  provider_id VARCHAR(64) NOT NULL,
  model_name VARCHAR(140) NOT NULL,
  scope_profile_key VARCHAR(80) NOT NULL DEFAULT '__none__',
  profile_key VARCHAR(80) NULL,
  scope_user_key VARCHAR(64) NOT NULL DEFAULT '__all__',
  user_id VARCHAR(64) NULL,
  request_count INT NOT NULL DEFAULT 0,
  error_count INT NOT NULL DEFAULT 0,
  prompt_tokens BIGINT NOT NULL DEFAULT 0,
  completion_tokens BIGINT NOT NULL DEFAULT 0,
  total_tokens BIGINT NOT NULL DEFAULT 0,
  total_latency_ms BIGINT NOT NULL DEFAULT 0,
  estimated_cost_usd DECIMAL(12,6) NOT NULL DEFAULT 0.000000,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_ai_usage_bucket (bucket_hour, tenant_id, account_id, provider_id, model_name, scope_profile_key, scope_user_key),
  INDEX idx_ai_usage_tenant_hour (tenant_id, bucket_hour),
  INDEX idx_ai_usage_account_hour (account_id, bucket_hour)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
```

- **MariaDB Datetime Rule**: `bucket_hour` and `cooldown_until` / `last_health_check_at` MUST always be formatted as `YYYY-MM-DD HH:mm:ss` (`formatMariaDbDatetime`), never ISO-8601 strings with `'T'` or `'Z'`.

---

## 3. State Transitions & Resolution Flow

### 3.1 Account Health & Cooldown Lifecycle

```text
  [unconfigured] ──(save + test success)──> [healthy]
        ▲                                      │   ▲
        │ (credentials rotated)                │   │ (health check / exec OK)
        └──────────────────────────────────────┤   │
                                               ▼   │
                 (HTTP 429) ──> cooldown_until = now + 60s (stays enabled; skipped during window)
                                               │
                 (HTTP 401/403 or health fail) ▼
                                          [failing] / [degraded] ──> emits ai.account_health_degraded
```

### 3.2 5-Tier Account Resolution & Capability Intersection

Given `(tenantId, providerId, modelName, requiredCapabilities, userId?, branchId?, explicitAccountId?)`:
1. **Capability Intersection**: `provider.capabilities ∩ (modelCatalogEntry?.capabilities ?? provider.capabilities)` MUST include every item in `requiredCapabilities` (e.g., `pdf`, `vision`, `structured_json`, `chat_stream`). Routes that fail capability intersection are skipped cleanly before credential resolution.
2. **Pinned Account Validation (`explicitAccountId != null`)**: Load account; verify `is_enabled === true`, `cooldown_until` elapsed, `modelName` allowed, AND `tenantId` is authorized (`owner_tenant_id === tenantId` OR `ownership_scope === 'platform_global'` OR active assignment in `ai_provider_account_assignments` with `tenant_id === tenantId`). Unauthorized tenant pins throw `AccountAuthorizationError`.
3. **Dynamic Tier Precedence (`explicitAccountId == null`)**:
   - Tier 1 (`user_byok`): `ownership_scope = 'user_byok'`, `owner_tenant_id = tenantId`, `owner_user_id = userId`.
   - Tier 2 (`tenant` branch): `ownership_scope = 'tenant'`, `owner_tenant_id = tenantId`, `branch_id = branchId`.
   - Tier 3 (`tenant` dedicated): `ownership_scope = 'tenant'`, `owner_tenant_id = tenantId`, `branch_id IS NULL`.
   - Tier 4 (`shared_assigned`): `ownership_scope = 'shared_assigned'` joined with active `ai_provider_account_assignments` (`tenant_id = tenantId`, `is_enabled = true`), ordered by `assignment.priority ASC`.
   - Tier 5 (`platform_global`): `ownership_scope = 'platform_global'`, `is_enabled = true`, ordered by `account.priority ASC`.
4. **Quota & Model Filters**: Candidate is skipped if `modelName` is missing from effective `allowed_models_json` or if daily/monthly usage meets or exceeds account, assignment, or `ai_user_account_access` caps (`AccountQuotaExceededError` if no candidates remain).
5. **Cooldown & Execution Failover**: Accounts with active `cooldown_until > now` are deprioritized/skipped. On HTTP `429`, `AIGatewayService` sets `cooldown_until`, emits `ai.account_rate_limited`, and fails over immediately to the next candidate/route without retrying the throttled key.
