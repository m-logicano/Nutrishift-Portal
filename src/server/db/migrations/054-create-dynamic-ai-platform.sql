-- Migration 054: Dynamic Schema- & Config-Driven Multi-Tenant AI Platform
-- Replaces ai_extraction_profiles with normalized provider blueprints, encrypted accounts,
-- shared pool tenant assignments, granular user access, capability routing profiles, and usage telemetry.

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

DROP TABLE IF EXISTS ai_extraction_profiles;
