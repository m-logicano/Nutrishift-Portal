# Data Model: Dynamic Service Reports & InBody Dial H30

**Feature**: `054-service-reports-inbody`  
**Date**: 2026-11-11  

---

## 1. Domain Entity Diagram

```mermaid
classDiagram
    class ServiceReportTemplate {
        +string templateId
        +string serviceCode
        +string nameAr
        +string nameEn
        +DocumentCategory documentCategory
        +ServiceReportFieldDef[] fields
        +string supplementaryExtractionHint
        +SyncRule[] syncRules
    }

    class ServiceReportFieldDef {
        +string key
        +string labelAr
        +string labelEn
        +FieldDataType dataType
        +string unit
        +boolean required
        +boolean aiExtractable
        +FormulaId computedFormula
        +number min
        +number max
        +string[] enumOptions
    }

    class ServiceReport {
        +string id
        +string patientId
        +string serviceCode
        +string templateId
        +string billingSource
        +string invoiceId
        +string entitlementId
        +string appointmentId
        +string documentId
        +ServiceReportStatus status
        +number version
        +Record~string, ExtractedFieldValue~ extractedData
        +Record~string, unknown~ verifiedData
        +VerificationAudit verificationAudit
        +Record~string, TargetSyncState~ syncStatus
        +string createdBy
        +string createdAt
        +string updatedAt
    }

    class PatientInBodyAssessment {
        +string id
        +string patientId
        +string serviceReportId
        +string documentId
        +string assessedAt
        +number weightKg
        +number heightCm
        +number bmi
        +number skeletalMuscleMassKg
        +number bodyFatMassKg
        +number fatFreeMassKg
        +number percentBodyFat
        +number visceralFatLevel
        +number basalMetabolicRateKcal
        +number waistHipRatio
        +number inbodyScore
        +number totalBodyWaterL
        +string captureMethod
        +string verifiedBy
        +string createdAt
        +string updatedAt
    }

    ServiceReportTemplate "1" --> "*" ServiceReport : instantiates
    ServiceReport "1" --> "0..1" PatientInBodyAssessment : projects idempotently
```

---

## 2. FHIR-Aligned State Machine (`ServiceReportStatus`)

```mermaid
stateDiagram-v2
    [*] --> registered : Created from Invoice / Package / Manual
    registered --> awaiting_document : Awaiting capture / scan upload
    awaiting_document --> preliminary : AI extraction succeeded OR draft saved
    registered --> preliminary : Direct manual / LCD quick-entry saved
    awaiting_document --> extraction_failed : AI error (unreadable, 429, schema fail)
    extraction_failed --> preliminary : Operator saves manual values OR retries AI
    preliminary --> final : Clinician verifies (optimistic lock + VerificationAudit)
    final --> amended : Audited post-verification correction
    registered --> cancelled : Service cancelled / refunded
    awaiting_document --> cancelled : Service cancelled
    extraction_failed --> cancelled : Service cancelled
```

---

## 3. Semantic Scalar Types (`FieldDataType` — Fix F-07)

| Type | Validation Constraint | UI Control Behavior | Formula / Unit Handling |
|---|---|---|---|
| `integer` | `Number.isInteger(v)` + `[min, max]` | `step="1"`, numeric keypad | Exact whole numbers (Visceral Fat Level, InBody Score, BMR kcal) |
| `decimal` | Finite float + `[min, max]` | `step="0.1"`, 1–2 decimals | Anthropometrics (Weight kg, SMM kg, BFM kg, TBW L) |
| `percentage` | Finite float in `0..100` (or narrower `[min, max]`) | `%` suffix badge | PBF%, segmental muscle % |
| `ratio` | Finite float in `0..5` | `step="0.01"` | WHR, ECW/TBW |
| `string` | Trimmed non-empty if required | Text / Textarea | Clinical impressions / notes |
| `enum` | `z.enum(enumOptions)` | Select dropdown | Capture source / body type classification |
| `date` | Strict `YYYY-MM-DD` regex | Canonical `<DateInput />` | Measurement date |

---

## 4. MariaDB Migration (`src/server/db/migrations/032-create-service-reports-tables.sql`)

```sql
CREATE TABLE IF NOT EXISTS service_reports (
  id VARCHAR(36) PRIMARY KEY,
  patient_id VARCHAR(64) NOT NULL,
  service_code VARCHAR(64) NOT NULL,
  template_id VARCHAR(64) NOT NULL,
  billing_source ENUM('standalone_invoice', 'package_entitlement', 'direct_clinical') NOT NULL,
  invoice_id VARCHAR(64) NULL,
  entitlement_id VARCHAR(64) NULL,
  appointment_id VARCHAR(64) NULL,
  document_id VARCHAR(64) NULL,
  capture_method ENUM('app_ai_ocr', 'hardware_lcd_derived', 'manual_full') NULL,
  status ENUM(
    'registered',
    'awaiting_document',
    'preliminary',
    'extraction_failed',
    'final',
    'amended',
    'cancelled'
  ) NOT NULL DEFAULT 'registered',
  version INT NOT NULL DEFAULT 1,
  extracted_json JSON NULL,
  verified_json JSON NULL,
  verification_audit_json JSON NULL,
  sync_status_json JSON NOT NULL,
  extraction_error_json JSON NULL,
  created_by VARCHAR(128) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_srv_rep_patient (patient_id, status, created_at),
  INDEX idx_srv_rep_queue (status, updated_at),
  INDEX idx_srv_rep_service (service_code, status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS patient_inbody_assessments (
  id VARCHAR(36) PRIMARY KEY,
  patient_id VARCHAR(64) NOT NULL,
  service_report_id VARCHAR(36) NOT NULL UNIQUE,
  document_id VARCHAR(64) NULL,
  assessed_at DATETIME NOT NULL,
  weight_kg DECIMAL(6,2) NOT NULL,
  height_cm DECIMAL(5,2) NULL,
  bmi DECIMAL(5,2) NULL,
  smm_kg DECIMAL(6,2) NULL,
  bfm_kg DECIMAL(6,2) NULL,
  ffm_kg DECIMAL(6,2) NULL,
  pbf DECIMAL(5,2) NULL,
  visceral_fat_level INT NULL,
  bmr_kcal INT NULL,
  whr DECIMAL(4,2) NULL,
  inbody_score INT NULL,
  tbw_liters DECIMAL(5,2) NULL,
  capture_method ENUM('app_ai_ocr', 'hardware_lcd_derived', 'manual_full') NOT NULL,
  verified_by VARCHAR(128) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_inbody_patient_date (patient_id, assessed_at DESC)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
```

### Invariants Verified Against Constitution & Review:
- **MariaDB Datetimes**: `assessed_at`, `created_at`, `updated_at` serialized using `formatMariaDbDateTime` (Cairo timezone, `YYYY-MM-DD HH:mm:ss`).
- **Optimistic Locking (F-09)**: `version INT NOT NULL DEFAULT 1` incremented on every state/draft/verify update via `WHERE id = ? AND version = ?`.
- **Idempotency Key (F-14)**: `service_report_id VARCHAR(36) NOT NULL UNIQUE` guarantees `INSERT ... ON DUPLICATE KEY UPDATE` never creates duplicate InBody snapshots if sync is retried.
- **Provenance Audit (F-08)**: `verification_audit_json` preserves `aiOriginalValues`, `humanCorrectedFields`, `finalValues`, `confidenceReport`, `verifiedBy`, `verifiedAt`.
- **Error Context (F-06)**: `extraction_error_json` records categorized failure (`category`, `code`, `message`, `occurredAt`) for loud staff UI display.
