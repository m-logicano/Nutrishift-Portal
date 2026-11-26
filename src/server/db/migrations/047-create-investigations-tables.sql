-- Migration 047: Dynamic Clinical Labs & Investigations Platform (Feature 093)
-- Strictly normalized multi-tenant schema with Africa/Cairo DATETIME, optimistic locking,
-- demographic age/sex reference ranges, unit conversions, dynamic panels, AI extraction profiles,
-- and indexed longitudinal biomarker observations.

-- 1. Dynamic Investigation Categories
CREATE TABLE IF NOT EXISTS investigation_categories (
  id VARCHAR(36) PRIMARY KEY,
  tenant_id VARCHAR(64) NOT NULL,
  code VARCHAR(64) NOT NULL,
  domain ENUM('laboratory', 'imaging', 'other') NOT NULL,
  name_en VARCHAR(160) NOT NULL,
  name_ar VARCHAR(160) NOT NULL,
  erpnext_group_name VARCHAR(140) NULL,
  sort_order INT NOT NULL DEFAULT 100,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at DATETIME NOT NULL,
  updated_at DATETIME NOT NULL,
  UNIQUE KEY uq_inv_cat_tenant_code (tenant_id, code),
  INDEX idx_inv_cat_domain (tenant_id, domain, is_active, sort_order)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. Dynamic Catalog Items (Single, Compound, Descriptive)
CREATE TABLE IF NOT EXISTS investigation_catalog_items (
  id VARCHAR(36) PRIMARY KEY,
  tenant_id VARCHAR(64) NOT NULL,
  category_id VARCHAR(36) NOT NULL,
  code VARCHAR(64) NOT NULL,
  domain ENUM('laboratory', 'imaging', 'other') NOT NULL,
  result_structure ENUM('single', 'compound', 'descriptive') NOT NULL DEFAULT 'single',
  name_en VARCHAR(160) NOT NULL,
  name_ar VARCHAR(160) NOT NULL,
  short_code VARCHAR(32) NULL,
  erpnext_template_doctype ENUM('Lab Test Template', 'Clinical Procedure Template') NULL,
  erpnext_template_name VARCHAR(140) NULL,
  prep_instructions_en TEXT NULL,
  prep_instructions_ar TEXT NULL,
  popularity_score INT NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at DATETIME NOT NULL,
  updated_at DATETIME NOT NULL,
  UNIQUE KEY uq_inv_item_tenant_code (tenant_id, code),
  INDEX idx_inv_item_lookup (tenant_id, domain, is_active, popularity_score DESC),
  CONSTRAINT fk_inv_item_cat FOREIGN KEY (category_id) REFERENCES investigation_categories(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. Canonical Analyte Definitions & Unit Conversion Registry
CREATE TABLE IF NOT EXISTS investigation_analyte_definitions (
  id VARCHAR(36) PRIMARY KEY,
  tenant_id VARCHAR(64) NOT NULL,
  catalog_item_id VARCHAR(36) NOT NULL,
  analyte_code VARCHAR(64) NOT NULL,
  name_en VARCHAR(160) NOT NULL,
  name_ar VARCHAR(160) NOT NULL,
  scalar_kind ENUM('integer', 'decimal', 'percentage', 'ratio', 'qualitative_enum', 'text') NOT NULL DEFAULT 'decimal',
  canonical_unit VARCHAR(32) NULL,
  allowed_conversions_json JSON NOT NULL,
  qualitative_normal_values_json JSON NOT NULL,
  sort_order INT NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at DATETIME NOT NULL,
  updated_at DATETIME NOT NULL,
  UNIQUE KEY uq_inv_analyte_item_code (tenant_id, catalog_item_id, analyte_code),
  INDEX idx_inv_analyte_code (tenant_id, analyte_code),
  CONSTRAINT fk_inv_analyte_item FOREIGN KEY (catalog_item_id) REFERENCES investigation_catalog_items(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. Demographic Age/Sex Reference Ranges & Critical Panic Cutoffs
CREATE TABLE IF NOT EXISTS investigation_reference_ranges (
  id VARCHAR(36) PRIMARY KEY,
  tenant_id VARCHAR(64) NOT NULL,
  analyte_def_id VARCHAR(36) NOT NULL,
  sex ENUM('any', 'male', 'female') NOT NULL DEFAULT 'any',
  age_min_years DECIMAL(5,2) NULL,
  age_max_years DECIMAL(5,2) NULL,
  condition_tag VARCHAR(64) NULL,
  normal_low DECIMAL(12,4) NULL,
  normal_high DECIMAL(12,4) NULL,
  critical_low DECIMAL(12,4) NULL,
  critical_high DECIMAL(12,4) NULL,
  unit VARCHAR(32) NOT NULL,
  notes VARCHAR(500) NULL,
  created_at DATETIME NOT NULL,
  updated_at DATETIME NOT NULL,
  INDEX idx_inv_range_lookup (analyte_def_id, sex, age_min_years, age_max_years),
  CONSTRAINT fk_inv_range_analyte FOREIGN KEY (analyte_def_id) REFERENCES investigation_analyte_definitions(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. Dynamic Multilingual Lab Aliases (Arabic/English/Abbreviations)
CREATE TABLE IF NOT EXISTS investigation_aliases (
  id VARCHAR(36) PRIMARY KEY,
  tenant_id VARCHAR(64) NOT NULL,
  target_kind ENUM('catalog_item', 'analyte') NOT NULL,
  target_id VARCHAR(64) NOT NULL,
  alias_text VARCHAR(160) NOT NULL,
  normalized_key VARCHAR(160) NOT NULL,
  locale ENUM('en', 'ar', 'mixed') NOT NULL DEFAULT 'en',
  match_priority INT NOT NULL DEFAULT 50,
  created_by VARCHAR(128) NOT NULL,
  created_at DATETIME NOT NULL,
  UNIQUE KEY uq_inv_alias_key (tenant_id, target_kind, target_id, normalized_key),
  INDEX idx_inv_alias_norm (tenant_id, normalized_key)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 6. Multi-Scope Clinical Order Panel Templates (Global + Practitioner Personal)
CREATE TABLE IF NOT EXISTS investigation_panel_templates (
  id VARCHAR(36) PRIMARY KEY,
  tenant_id VARCHAR(64) NOT NULL,
  code VARCHAR(64) NOT NULL,
  scope ENUM('clinic_global', 'practitioner_personal') NOT NULL DEFAULT 'clinic_global',
  owner_practitioner_id VARCHAR(64) NULL,
  name_en VARCHAR(160) NOT NULL,
  name_ar VARCHAR(160) NOT NULL,
  description_en VARCHAR(500) NULL,
  description_ar VARCHAR(500) NULL,
  specialty VARCHAR(64) NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_by VARCHAR(128) NOT NULL,
  created_at DATETIME NOT NULL,
  updated_at DATETIME NOT NULL,
  UNIQUE KEY uq_inv_panel_code (tenant_id, code),
  INDEX idx_inv_panel_scope (tenant_id, scope, owner_practitioner_id, is_active)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS investigation_panel_items (
  panel_id VARCHAR(36) NOT NULL,
  catalog_item_id VARCHAR(36) NOT NULL,
  sort_order INT NOT NULL DEFAULT 0,
  PRIMARY KEY (panel_id, catalog_item_id),
  CONSTRAINT fk_inv_panel_item_panel FOREIGN KEY (panel_id) REFERENCES investigation_panel_templates(id) ON DELETE CASCADE,
  CONSTRAINT fk_inv_panel_item_cat FOREIGN KEY (catalog_item_id) REFERENCES investigation_catalog_items(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 7. Dynamic AI Extraction Profiles (Zero Hardcoded Model Strings)
CREATE TABLE IF NOT EXISTS ai_extraction_profiles (
  id VARCHAR(36) PRIMARY KEY,
  tenant_id VARCHAR(64) NOT NULL,
  profile_key VARCHAR(64) NOT NULL,
  provider ENUM('google_gemini') NOT NULL DEFAULT 'google_gemini',
  model_name VARCHAR(96) NOT NULL,
  temperature DECIMAL(3,2) NOT NULL DEFAULT 0.10,
  timeout_ms INT NOT NULL DEFAULT 35000,
  max_transient_retries INT NOT NULL DEFAULT 2,
  is_default BOOLEAN NOT NULL DEFAULT FALSE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at DATETIME NOT NULL,
  updated_at DATETIME NOT NULL,
  UNIQUE KEY uq_ai_profile_key (tenant_id, profile_key),
  INDEX idx_ai_profile_default (tenant_id, is_default, is_active)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 8. External Investigation Orders & Order Items
CREATE TABLE IF NOT EXISTS investigation_orders (
  id VARCHAR(36) PRIMARY KEY,
  tenant_id VARCHAR(64) NOT NULL,
  order_number VARCHAR(32) NOT NULL,
  patient_id VARCHAR(64) NOT NULL,
  practitioner_id VARCHAR(64) NOT NULL,
  appointment_id VARCHAR(64) NULL,
  panel_id VARCHAR(36) NULL,
  urgency ENUM('routine', 'urgent', 'stat') NOT NULL DEFAULT 'routine',
  clinical_notes TEXT NULL,
  prep_summary_en TEXT NULL,
  prep_summary_ar TEXT NULL,
  status ENUM('ordered', 'awaiting_document', 'document_uploaded', 'in_review', 'completed', 'cancelled') NOT NULL DEFAULT 'ordered',
  version INT NOT NULL DEFAULT 1,
  created_by VARCHAR(128) NOT NULL,
  created_at DATETIME NOT NULL,
  updated_at DATETIME NOT NULL,
  UNIQUE KEY uq_inv_order_number (tenant_id, order_number),
  INDEX idx_inv_order_patient (tenant_id, patient_id, status, created_at DESC),
  INDEX idx_inv_order_queue (tenant_id, status, urgency, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS investigation_order_items (
  id VARCHAR(36) PRIMARY KEY,
  order_id VARCHAR(36) NOT NULL,
  catalog_item_id VARCHAR(36) NOT NULL,
  catalog_code VARCHAR(64) NOT NULL,
  test_name_en VARCHAR(160) NOT NULL,
  test_name_ar VARCHAR(160) NOT NULL,
  domain ENUM('laboratory', 'imaging', 'other') NOT NULL,
  status ENUM('pending', 'uploaded', 'verified', 'cancelled') NOT NULL DEFAULT 'pending',
  INDEX idx_inv_order_items (order_id),
  CONSTRAINT fk_inv_order_item_order FOREIGN KEY (order_id) REFERENCES investigation_orders(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 9. Investigation Results Aggregate (Optimistic Lock + Immutable Audit + EHR Sync State)
CREATE TABLE IF NOT EXISTS investigation_results (
  id VARCHAR(36) PRIMARY KEY,
  tenant_id VARCHAR(64) NOT NULL,
  order_id VARCHAR(36) NULL,
  patient_id VARCHAR(64) NOT NULL,
  domain ENUM('laboratory', 'imaging', 'other') NOT NULL,
  entry_origin ENUM('clinic_order', 'ad_hoc_external') NOT NULL,
  status ENUM('awaiting_document', 'preliminary', 'extraction_failed', 'final', 'amended', 'cancelled') NOT NULL DEFAULT 'awaiting_document',
  version INT NOT NULL DEFAULT 1,
  ai_profile_key VARCHAR(64) NULL,
  performing_center VARCHAR(160) NULL,
  report_date DATE NULL,
  extracted_payload_json JSON NULL,
  verified_payload_json JSON NULL,
  verification_audit_json JSON NULL,
  extraction_error_json JSON NULL,
  ehr_sync_status_json JSON NOT NULL,
  abnormal_count INT NOT NULL DEFAULT 0,
  critical_count INT NOT NULL DEFAULT 0,
  ambiguous_count INT NOT NULL DEFAULT 0,
  unit_mismatch_count INT NOT NULL DEFAULT 0,
  created_by VARCHAR(128) NOT NULL,
  verified_by VARCHAR(128) NULL,
  verified_at DATETIME NULL,
  created_at DATETIME NOT NULL,
  updated_at DATETIME NOT NULL,
  INDEX idx_inv_res_patient (tenant_id, patient_id, domain, report_date DESC),
  INDEX idx_inv_res_order (order_id),
  INDEX idx_inv_res_queue (tenant_id, status, critical_count, updated_at DESC)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 10. Multi-File Attachments & SHA-256 Deduplication Ledger
CREATE TABLE IF NOT EXISTS investigation_result_documents (
  id VARCHAR(36) PRIMARY KEY,
  tenant_id VARCHAR(64) NOT NULL,
  result_id VARCHAR(36) NOT NULL,
  patient_id VARCHAR(64) NOT NULL,
  document_id VARCHAR(128) NOT NULL,
  file_name VARCHAR(255) NOT NULL,
  mime_type VARCHAR(128) NOT NULL,
  file_size_bytes BIGINT NOT NULL,
  content_sha256 CHAR(64) NOT NULL,
  page_order INT NOT NULL DEFAULT 0,
  uploaded_by VARCHAR(128) NOT NULL,
  created_at DATETIME NOT NULL,
  UNIQUE KEY uq_inv_doc_dedup (tenant_id, patient_id, content_sha256),
  INDEX idx_inv_doc_result (result_id, page_order),
  CONSTRAINT fk_inv_doc_result FOREIGN KEY (result_id) REFERENCES investigation_results(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 11. Normalized Indexed Lab Observations (Sub-20ms Trend Queries)
CREATE TABLE IF NOT EXISTS investigation_observations (
  id VARCHAR(36) PRIMARY KEY,
  tenant_id VARCHAR(64) NOT NULL,
  result_id VARCHAR(36) NOT NULL,
  patient_id VARCHAR(64) NOT NULL,
  catalog_item_id VARCHAR(36) NULL,
  analyte_code VARCHAR(64) NOT NULL,
  analyte_name_en VARCHAR(160) NOT NULL,
  analyte_name_ar VARCHAR(160) NULL,
  scalar_kind ENUM('integer', 'decimal', 'percentage', 'ratio', 'qualitative_enum', 'text') NOT NULL DEFAULT 'decimal',
  reported_value VARCHAR(255) NULL,
  reported_unit VARCHAR(32) NULL,
  numeric_value DECIMAL(12,4) NULL,
  text_value VARCHAR(255) NULL,
  unit VARCHAR(32) NULL,
  conversion_applied BOOLEAN NOT NULL DEFAULT FALSE,
  ref_low DECIMAL(12,4) NULL,
  ref_high DECIMAL(12,4) NULL,
  ref_range_text VARCHAR(128) NULL,
  flag ENUM('normal', 'low', 'high', 'critical', 'unevaluated', 'unit_mismatch') NOT NULL DEFAULT 'unevaluated',
  lab_printed_flag VARCHAR(32) NULL,
  flag_discrepancy BOOLEAN NOT NULL DEFAULT FALSE,
  observed_at DATE NOT NULL,
  created_at DATETIME NOT NULL,
  INDEX idx_inv_obs_trend (tenant_id, patient_id, analyte_code, observed_at DESC),
  INDEX idx_inv_obs_result (result_id),
  CONSTRAINT fk_inv_obs_result FOREIGN KEY (result_id) REFERENCES investigation_results(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
