# Data Model: Clinical Labs & Investigations Platform

**Feature**: `093-clinical-investigations`  
**Date**: 2026-11-25  
**Target Migration**: `src/server/db/migrations/047-create-investigations-tables.sql` (following existing head `046`)

---

## 1. Entity Relationship Diagram

```mermaid
erDiagram
    INVESTIGATION_CATEGORIES ||--o{ INVESTIGATION_CATALOG_ITEMS : classifies
    INVESTIGATION_CATALOG_ITEMS ||--o{ INVESTIGATION_ANALYTE_DEFINITIONS : owns_analytes
    INVESTIGATION_CATALOG_ITEMS ||--o{ INVESTIGATION_ALIASES : matched_by
    INVESTIGATION_ANALYTE_DEFINITIONS ||--o{ INVESTIGATION_REFERENCE_RANGES : defines_bounds
    INVESTIGATION_ANALYTE_DEFINITIONS ||--o{ INVESTIGATION_ALIASES : matched_by
    INVESTIGATION_PANEL_TEMPLATES ||--|{ INVESTIGATION_PANEL_ITEMS : bundles
    INVESTIGATION_CATALOG_ITEMS ||--o{ INVESTIGATION_PANEL_ITEMS : included_in

    INVESTIGATION_ORDERS ||--|{ INVESTIGATION_ORDER_ITEMS : contains
    INVESTIGATION_ORDERS ||--o{ INVESTIGATION_RESULTS : fulfilled_by
    INVESTIGATION_RESULTS ||--|{ INVESTIGATION_RESULT_DOCUMENTS : attaches
    INVESTIGATION_RESULTS ||--o{ INVESTIGATION_OBSERVATIONS : normalizes_into

    AI_EXTRACTION_PROFILES ||--o{ INVESTIGATION_RESULTS : configures_extraction
```

---

## 2. Lifecycle State Machines

### 2.1 Order Lifecycle (`investigation_orders.status`)
```
ordered ──▶ awaiting_document ──▶ document_uploaded ──▶ in_review ──▶ completed
   │               │                    │
   └───────────────┴────────────────────┴──▶ cancelled
```
- `ordered`: Created by practitioner during consultation or quick-order action.
- `awaiting_document`: Requisition exported and/or upload link dispatched via workflow (`wait_for_webhook` active).
- `document_uploaded`: External lab PDF/images received via `/upload/[token]` or staff upload; queued for Gemini extraction.
- `in_review`: Extraction completed (`preliminary` or `extraction_failed`); awaiting clinician review.
- `completed`: All associated result items verified (`final` / `amended`).

### 2.2 Result Verification Lifecycle (`investigation_results.status`)
```
awaiting_document ──▶ preliminary (AI draft or manual save) ──▶ final (clinician signed off) ──▶ amended
        │                     │
        ▼                     │
extraction_failed ────────────┘ (manual entry or deferred workflow retry)

[*] ──▶ preliminary | extraction_failed   [ad_hoc_external: order_id = NULL, entry_origin = 'ad_hoc_external']
```
- Only `final` and `amended` results write into `investigation_observations`, fire `IInvestigationAlertSink`, trigger Marely HMS EHR sync, or appear in on-demand clinical report PDF exports.

### 2.3 Per-Target EHR Sync Lifecycle (`investigation_results.ehr_sync_status_json`)
```
not_applicable (before final) ──▶ pending ──▶ synced
                                     │
                                     └──▶ failed (retryable via idempotency key = resultId)
```

---

## 3. MariaDB Schema Design (`047-create-investigations-tables.sql`)

All operational tables enforce:
- Multi-tenancy (`tenant_id VARCHAR(64) NOT NULL` + tenant-scoped indexes)
- Clinic-local `DATETIME` formatted strictly via `formatMariaDbDateTime` (`Africa/Cairo`, zero ISO `'T'` / `'Z'`)
- `ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`

### 3.1 Dynamic Catalog & Configuration Tables

| Table | Key Columns | Purpose & Constraints |
|---|---|---|
| `investigation_categories` | `id`, `tenant_id`, `code`, `domain` (`laboratory\|imaging\|other`), `name_en`, `name_ar`, `erpnext_group_name`, `sort_order`, `is_active`, `created_at`, `updated_at` | `UNIQUE(tenant_id, code)`. Dynamic taxonomy synced from `Lab Test Template.lab_test_group` (`Item Group`) / `Radiology` categories. |
| `investigation_catalog_items` | `id`, `tenant_id`, `category_id`, `code`, `domain`, `result_structure` (`single\|compound\|descriptive`), `name_en`, `name_ar`, `short_code`, `erpnext_template_doctype` (`Lab Test Template\|Clinical Procedure Template\|NULL`), `erpnext_template_name`, `prep_instructions_en`, `prep_instructions_ar`, `popularity_score`, `is_active`, `created_at`, `updated_at` | `UNIQUE(tenant_id, code)`. Index on `(tenant_id, domain, is_active, popularity_score DESC)`. |
| `investigation_analyte_definitions` | `id`, `tenant_id`, `catalog_item_id`, `analyte_code`, `name_en`, `name_ar`, `scalar_kind` (`integer\|decimal\|percentage\|ratio\|qualitative_enum\|text`), `canonical_unit`, `allowed_conversions_json`, `qualitative_normal_values_json`, `sort_order`, `is_active` | `UNIQUE(tenant_id, catalog_item_id, analyte_code)`. `allowed_conversions_json` stores exact deterministic unit factors (`{ fromUnit, multiplier, offset }`). |
| `investigation_reference_ranges` | `id`, `tenant_id`, `analyte_def_id`, `sex` (`any\|male\|female`), `age_min_years`, `age_max_years`, `condition_tag`, `normal_low`, `normal_high`, `critical_low`, `critical_high`, `unit`, `notes` | Index `(analyte_def_id, sex, age_min_years, age_max_years)`. Drives deterministic demographic & panic evaluation. |
| `investigation_aliases` | `id`, `tenant_id`, `target_kind` (`catalog_item\|analyte`), `target_id`, `alias_text`, `normalized_key`, `locale` (`en\|ar\|mixed`), `match_priority`, `created_by`, `created_at` | `UNIQUE(tenant_id, target_kind, target_id, normalized_key)`. Updated dynamically from UI & Split-Screen Review. |
| `investigation_panel_templates` | `id`, `tenant_id`, `code`, `scope` (`clinic_global\|practitioner_personal`), `owner_practitioner_id`, `name_en`, `name_ar`, `description_en`, `description_ar`, `specialty`, `is_active`, `created_at`, `updated_at` | `UNIQUE(tenant_id, code)`. Bundles multi-domain tests (`investigation_panel_items` join table with `panel_id`, `catalog_item_id`, `sort_order`). |
| `ai_extraction_profiles` | `id`, `tenant_id`, `profile_key`, `provider` (`google_gemini`), `model_name`, `temperature`, `timeout_ms`, `max_transient_retries`, `is_default`, `is_active`, `updated_at` | `UNIQUE(tenant_id, profile_key)`. Parameterizes Gemini extraction per modality/workflow with zero hardcoded model literals. |

### 3.2 Clinical Operations & Normalized Biomarker Tables

| Table | Key Columns | Purpose & Constraints |
|---|---|---|
| `investigation_orders` | `id`, `tenant_id`, `order_number`, `patient_id`, `practitioner_id`, `appointment_id`, `panel_id`, `urgency` (`routine\|urgent\|stat`), `clinical_notes`, `prep_summary_ar`, `prep_summary_en`, `status`, `version`, `created_by`, `created_at`, `updated_at` | `UNIQUE(tenant_id, order_number)`. Indexes: `(tenant_id, patient_id, status, created_at DESC)` and `(tenant_id, status, urgency, created_at)`. |
| `investigation_order_items` | `id`, `order_id`, `catalog_item_id`, `catalog_code`, `test_name_en`, `test_name_ar`, `domain`, `status` (`pending\|uploaded\|verified\|cancelled`) | FK `order_id -> investigation_orders.id ON DELETE CASCADE`. |
| `investigation_results` | `id`, `tenant_id`, `order_id` (NULL allowed), `patient_id`, `domain`, `entry_origin` (`clinic_order\|ad_hoc_external`), `status`, `version`, `ai_profile_key`, `performing_center`, `report_date`, `extracted_payload_json`, `verified_payload_json`, `verification_audit_json`, `extraction_error_json`, `ehr_sync_status_json`, `abnormal_count`, `critical_count`, `ambiguous_count`, `unit_mismatch_count`, `created_by`, `verified_by`, `verified_at`, `created_at`, `updated_at` | Indexes: `(tenant_id, patient_id, domain, report_date DESC)`, `(order_id)`, `(tenant_id, status, critical_count)`. Optimistic locking enforced via `WHERE id = ? AND tenant_id = ? AND version = ?`. |
| `investigation_result_documents` | `id`, `tenant_id`, `result_id`, `patient_id`, `document_id` (ERPNext File ID), `file_name`, `mime_type`, `file_size_bytes`, `content_sha256`, `page_order`, `uploaded_by`, `created_at` | `UNIQUE(tenant_id, patient_id, content_sha256)` (or scoped duplicate check index `(tenant_id, patient_id, content_sha256)` preventing duplicate report ingestion across orders/ad-hoc uploads). |
| `investigation_observations` | `id`, `tenant_id`, `result_id`, `patient_id`, `catalog_item_id`, `analyte_code`, `analyte_name_en`, `analyte_name_ar`, `scalar_kind`, `reported_value`, `reported_unit`, `numeric_value`, `text_value`, `unit`, `conversion_applied`, `ref_low`, `ref_high`, `ref_range_text`, `flag` (`normal\|low\|high\|critical\|unevaluated\|unit_mismatch`), `lab_printed_flag`, `flag_discrepancy`, `observed_at`, `created_at` | FK `result_id -> investigation_results.id ON DELETE CASCADE`. Composite trend index: `(tenant_id, patient_id, analyte_code, observed_at DESC)`. |

---

## 4. Scoped Patient Upload Tokens (Redis Key Layout)

- **Key**: `upload_token:{sha256(rawToken)}`
- **TTL**: Configured in `DIAGNOSTICS_CONFIG.uploadTokens.ttlSeconds` (default 72h; configurable per clinic workflow).
- **Payload Fields**: `tokenHash`, `tenantId`, `patientId`, `displayFirstName` (masked — zero PII), `requestedItemsSummary` (test names + prep instructions), `target` (`{ targetType: 'investigation_order' | 'service_report', targetId, orderNumber | serviceCode }`), `remainingUploads` (atomically decremented), `expiresAtIso`, `createdBy`.
- **Rate Limiting**: `ratelimit:upload_token:{ip}` enforcing strict sliding-window caps via `checkRateLimit`.
