# Data Model: Dynamic Multi-Device Body Composition & Collective InBody Import

**Feature**: `090-inbody-collective-import`  
**Phase**: 1 (Design & Contracts)

---

## 1. Entity Relationship Diagram

```mermaid
erDiagram
    PATIENT ||--o{ PATIENT_INBODY_ASSESSMENT : "has historical scans"
    PATIENT ||--o| PINNED_INBODY_SNAPSHOT : "caches baseline in custom_pinned_inbody_json"
    SERVICE_REPORT ||--|| PATIENT_INBODY_ASSESSMENT : "governs clinical verification"
    BODY_COMPOSITION_DEVICE_SPEC ||--o{ PATIENT_INBODY_ASSESSMENT : "defines metric schema"

    PATIENT_INBODY_ASSESSMENT {
        varchar(36) id PK
        varchar(64) patient_id FK
        varchar(36) service_report_id FK, UK
        varchar(64) document_id "NULL for collective CSV imports"
        datetime assessed_at "Formatted YYYY-MM-DD HH:mm:ss"
        decimal(6,2) weight_kg
        decimal(5,2) height_cm
        decimal(5,2) bmi
        decimal(6,2) smm_kg
        decimal(6,2) bfm_kg
        decimal(6,2) ffm_kg
        decimal(5,2) pbf
        int visceral_fat_level
        int bmr_kcal
        decimal(4,2) whr
        int inbody_score
        decimal(5,2) tbw_liters
        enum capture_method "app_ai_ocr, hardware_lcd_derived, manual_full, device_file_import"
        varchar(32) device_model "H30, H40, etc."
        varchar(128) external_scan_id UK "Deterministic key: {deviceModel}-{rawTimestamp}"
        json extended_metrics_json "Model-specific: softLeanMassKg, legMuscleLevel, segmentalBalance"
        tinyint(1) is_pinned "1 if pinned baseline, 0 otherwise"
        datetime pinned_at "When pinned"
        varchar(128) pinned_by "Staff email"
        varchar(128) verified_by
        datetime created_at
        datetime updated_at
    }

    SERVICE_REPORT {
        varchar(36) id PK
        varchar(64) patient_id FK
        varchar(64) service_code "SRV-INBODY-BASIC or SRV-INBODY-H40"
        varchar(64) template_id "tpl-inbody-h30-basic or tpl-inbody-h40-basic"
        enum billing_source "direct_clinical, standalone_invoice, package_entitlement"
        enum capture_method "app_ai_ocr, hardware_lcd_derived, manual_full, device_file_import"
        enum status "registered, preliminary, final, extraction_failed, amended, cancelled"
        int version "Optimistic locking counter"
        json verified_data
        json sync_status
    }
```

---

## 2. MariaDB Schema DDL

```sql
-- 1. Extend capture_method ENUM on both tables
ALTER TABLE service_reports
  MODIFY COLUMN capture_method ENUM('app_ai_ocr', 'hardware_lcd_derived', 'manual_full', 'device_file_import') NULL;

ALTER TABLE patient_inbody_assessments
  MODIFY COLUMN capture_method ENUM('app_ai_ocr', 'hardware_lcd_derived', 'manual_full', 'device_file_import') NOT NULL;

-- 2. Add device scalability, deduplication, and pinning columns to patient_inbody_assessments
ALTER TABLE patient_inbody_assessments
  ADD COLUMN device_model VARCHAR(32) NOT NULL DEFAULT 'H30' AFTER capture_method,
  ADD COLUMN external_scan_id VARCHAR(128) NULL AFTER device_model,
  ADD COLUMN extended_metrics_json JSON NULL AFTER external_scan_id,
  ADD COLUMN is_pinned TINYINT(1) NOT NULL DEFAULT 0 AFTER extended_metrics_json,
  ADD COLUMN pinned_at DATETIME NULL AFTER is_pinned,
  ADD COLUMN pinned_by VARCHAR(128) NULL AFTER pinned_at,
  ADD UNIQUE INDEX uq_inbody_external_scan (external_scan_id),
  ADD INDEX idx_inbody_patient_pinned (patient_id, is_pinned);
```

---

## 3. Zod Schemas & Domain Types

### 3.1 Pinned InBody Snapshot (`PinnedInBodySnapshotSchema`)
```typescript
export const PinnedInBodySnapshotSchema = z.object({
  assessmentId: z.string().uuid(),
  assessedAt: z.string(),
  weightKg: z.number().finite().positive(),
  smmKg: z.number().finite().nullable(),
  pbf: z.number().finite().nullable(),
  bmi: z.number().finite().nullable(),
  visceralFatLevel: z.number().int().nullable(),
  bmrKcal: z.number().int().nullable(),
  deviceModel: z.string().min(1),
  pinnedAt: z.string(),
  pinnedBy: z.string().min(1),
});
export type PinnedInBodySnapshot = z.infer<typeof PinnedInBodySnapshotSchema>;
```

### 3.2 Candidate Scan (`CandidateScanSchema`)
```typescript
export const CandidateScanDuplicateStatusSchema = z.enum([
  'available',
  'already_imported_same_patient',
  'already_imported_other_patient',
]);
export type CandidateScanDuplicateStatus = z.infer<typeof CandidateScanDuplicateStatusSchema>;

export const CandidateScanSchema = z.object({
  externalScanId: z.string().min(1),
  rawTimestamp: z.string().min(1),
  assessedAt: z.string(),
  deviceModel: z.string().min(1),
  metrics: z.object({
    weightKg: z.number().finite().positive(),
    heightCm: z.number().finite().nullable().optional(),
    bmi: z.number().finite().nullable().optional(),
    smmKg: z.number().finite().nullable().optional(),
    bfmKg: z.number().finite().nullable().optional(),
    ffmKg: z.number().finite().nullable().optional(),
    pbf: z.number().finite().nullable().optional(),
    visceralFatLevel: z.number().int().nullable().optional(),
    bmrKcal: z.number().int().nullable().optional(),
    whr: z.number().finite().nullable().optional(),
    inbodyScore: z.number().int().nullable().optional(),
    tbwLiters: z.number().finite().nullable().optional(),
  }),
  extendedMetrics: z.record(z.string(), z.unknown()).nullable().optional(),
  duplicateStatus: CandidateScanDuplicateStatusSchema,
  assignedPatientId: z.string().nullable().optional(),
});
export type CandidateScan = z.infer<typeof CandidateScanSchema>;
```

### 3.3 Batch Import Input (`BatchImportInBodyInputSchema`)
```typescript
export const BatchImportScanItemSchema = z.object({
  externalScanId: z.string().min(1),
  assessedAt: z.string(),
  deviceModel: z.string().min(1),
  metrics: z.object({
    weightKg: z.number().finite().positive(),
    heightCm: z.number().finite().nullable().optional(),
    bmi: z.number().finite().nullable().optional(),
    smmKg: z.number().finite().nullable().optional(),
    bfmKg: z.number().finite().nullable().optional(),
    ffmKg: z.number().finite().nullable().optional(),
    pbf: z.number().finite().nullable().optional(),
    visceralFatLevel: z.number().int().nullable().optional(),
    bmrKcal: z.number().int().nullable().optional(),
    whr: z.number().finite().nullable().optional(),
    inbodyScore: z.number().int().nullable().optional(),
    tbwLiters: z.number().finite().nullable().optional(),
  }),
  extendedMetrics: z.record(z.string(), z.unknown()).nullable().optional(),
  notes: z.string().max(1000).nullable().optional(),
});

export const BatchImportInBodyInputSchema = z.object({
  patientId: z.string().min(1),
  scans: z.array(BatchImportScanItemSchema).min(1).max(50),
});
export type BatchImportInBodyInput = z.infer<typeof BatchImportInBodyInputSchema>;
```

---

## 4. State Transitions

```mermaid
stateDiagram-v2
    [*] --> CollectiveCSV: Machine Exports InBody-*.csv
    CollectiveCSV --> ParsedCandidates: POST /api/admin/inbody/parse-csv
    
    state ParsedCandidates {
        [*] --> FilterPresets: Last 1 / Last 5 / All Unimported
        FilterPresets --> SelectedCandidates: Staff Checks / Adjusts
    }

    SelectedCandidates --> ReviewSlider: Flow into Review Carousel
    state ReviewSlider {
        [*] --> EditMetrics: Verify / Adjust Height & Notes
        EditMetrics --> DiscardRow: Remove unwanted scans
    }

    ReviewSlider --> PersistedAssessments: batchImportPatientInBodyAction()
    
    state PersistedAssessments {
        VerifiedInBody: Status = final
        VerifiedInBody --> PinnedBaseline: pinPatientInBodyAction()
        PinnedBaseline --> VerifiedInBody: unpinPatientInBodyAction()
    }
```
