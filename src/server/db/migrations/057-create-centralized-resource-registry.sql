-- Migration: 057-create-centralized-resource-registry.sql
-- Centralized Resource & Asset Registry: categories, registered assets (books/guides/videos/links),
-- dynamic audience variants (sex/goal/locale/plan_tier/custom), and bilingual message templates.

CREATE TABLE IF NOT EXISTS app_resource_categories (
  id VARCHAR(64) PRIMARY KEY,
  tenant_id VARCHAR(64) NOT NULL,
  parent_id VARCHAR(64) NULL,
  slug VARCHAR(64) NOT NULL,
  name_ar VARCHAR(120) NOT NULL,
  name_en VARCHAR(120) NOT NULL,
  description_ar VARCHAR(500) NULL,
  description_en VARCHAR(500) NULL,
  icon_key VARCHAR(40) NOT NULL DEFAULT 'folder',
  color_tone VARCHAR(32) NOT NULL DEFAULT 'forest',
  sort_order INT NOT NULL DEFAULT 100,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_by VARCHAR(120) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_res_cat_tenant_slug (tenant_id, slug),
  INDEX idx_res_cat_tenant_active (tenant_id, is_active, sort_order)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS app_resources (
  id VARCHAR(64) PRIMARY KEY,
  tenant_id VARCHAR(64) NOT NULL,
  category_id VARCHAR(64) NOT NULL,
  slug VARCHAR(96) NOT NULL,
  resource_kind ENUM('book', 'guide', 'video', 'handout', 'external_link', 'file') NOT NULL DEFAULT 'guide',
  title_ar VARCHAR(180) NOT NULL,
  title_en VARCHAR(180) NOT NULL,
  description_ar TEXT NULL,
  description_en TEXT NULL,
  tags_json JSON NULL,
  default_url VARCHAR(1024) NULL,
  storage_file_id VARCHAR(128) NULL,
  delivery_mode ENUM('direct_download', 'inline_link', 'document_attachment') NOT NULL DEFAULT 'direct_download',
  auto_convert_drive_url TINYINT(1) NOT NULL DEFAULT 1,
  default_template_id VARCHAR(64) NULL,
  metadata_json JSON NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  version INT NOT NULL DEFAULT 1,
  created_by VARCHAR(120) NULL,
  updated_by VARCHAR(120) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_app_res_tenant_slug (tenant_id, slug),
  INDEX idx_app_res_tenant_cat (tenant_id, category_id, is_active),
  INDEX idx_app_res_tenant_kind (tenant_id, resource_kind, is_active),
  CONSTRAINT fk_app_res_category
    FOREIGN KEY (category_id) REFERENCES app_resource_categories(id)
    ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS app_resource_variants (
  id VARCHAR(64) PRIMARY KEY,
  resource_id VARCHAR(64) NOT NULL,
  tenant_id VARCHAR(64) NOT NULL,
  variant_key VARCHAR(64) NOT NULL,
  label_ar VARCHAR(120) NOT NULL,
  label_en VARCHAR(120) NOT NULL,
  match_dimension ENUM('sex', 'goal', 'locale', 'plan_tier', 'custom') NOT NULL DEFAULT 'sex',
  match_value VARCHAR(120) NOT NULL,
  url VARCHAR(1024) NULL,
  storage_file_id VARCHAR(128) NULL,
  priority INT NOT NULL DEFAULT 10,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_res_variant_key (resource_id, variant_key),
  INDEX idx_res_variant_lookup (tenant_id, resource_id, is_active, priority),
  CONSTRAINT fk_res_variant_resource
    FOREIGN KEY (resource_id) REFERENCES app_resources(id)
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS communication_message_templates (
  id VARCHAR(64) PRIMARY KEY,
  tenant_id VARCHAR(64) NOT NULL,
  category_id VARCHAR(64) NULL,
  slug VARCHAR(96) NOT NULL,
  title_ar VARCHAR(180) NOT NULL,
  title_en VARCHAR(180) NOT NULL,
  supported_channels_json JSON NOT NULL,
  subject_ar VARCHAR(255) NULL,
  subject_en VARCHAR(255) NULL,
  body_ar TEXT NOT NULL,
  body_en TEXT NOT NULL,
  meta_template_name VARCHAR(128) NULL,
  default_resource_provider_key VARCHAR(64) NULL,
  default_resource_id VARCHAR(128) NULL,
  variables_hint_json JSON NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  version INT NOT NULL DEFAULT 1,
  created_by VARCHAR(120) NULL,
  updated_by VARCHAR(120) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_comm_tpl_tenant_slug (tenant_id, slug),
  INDEX idx_comm_tpl_tenant_active (tenant_id, is_active),
  INDEX idx_comm_tpl_category (tenant_id, category_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
