-- Migration 037: Clinical Action Rules Engine (Feature 082)
-- Stores admin-configurable condition-to-action dietary guidance rules evaluated in real-time during patient consultations.

CREATE TABLE IF NOT EXISTS clinical_action_rules (
  id VARCHAR(64) PRIMARY KEY,
  rule_name VARCHAR(160) NOT NULL,
  category ENUM('medical_condition', 'eating_behavior', 'anthropometry', 'lifestyle', 'allergy') NOT NULL,
  target_condition_code VARCHAR(64) NOT NULL,
  condition_logic_json JSON NOT NULL,
  action_type ENUM('dietary_protocol', 'allergen_exclusion', 'caloric_density', 'lifestyle_modification') NOT NULL,
  action_title_ar VARCHAR(255) NOT NULL,
  action_title_en VARCHAR(255) NOT NULL,
  action_description_ar TEXT NOT NULL,
  action_description_en TEXT NOT NULL,
  dietary_tags_json JSON NOT NULL,
  severity ENUM('advisory', 'important', 'critical') NOT NULL DEFAULT 'advisory',
  priority INT NOT NULL DEFAULT 100,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  updated_by VARCHAR(140) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_rule_active_prio (is_active, priority),
  INDEX idx_rule_category (category)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
