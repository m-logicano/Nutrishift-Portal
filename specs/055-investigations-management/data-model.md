# Data Model: Clinical Investigations Management & Scoped Upload Tokens

**Feature**: `055-investigations-management`  
**Date**: 2026-11-11

---

## 1. Entity Relationship Diagram

```mermaid
classDiagram
    class InvestigationOrder {
        +string id
        +string orderNumber
        +string patientId
        +string practitionerId
        +string appointmentId
        +string panelId
        +InvestigationOrderStatus status
        +string urgency
        +string clinicalNotes
        +number version
        +string createdAt
        +string updatedAt
    }

    class InvestigationOrderItem {
        +string id
        +string orderId
        +string catalogCode
        +string testNameEn
        +string testNameAr
        +InvestigationDomain domain
        +OrderItemStatus status
    }

    class InvestigationResult {
        +string id
        +string orderId
        +string patientId
        +InvestigationDomain domain
        +EntryOrigin entryOrigin
        +BillingStatus billingStatus
        +string linkedInvoiceId
        +InvestigationResultStatus status
        +number version
        +string[] documentIds
        +string performingCenter
        +string reportDate
        +JSON payloadJson
        +JSON verificationAuditJson
        +JSON extractionErrorJson
        +string createdAt
        +string updatedAt
    }

    class InvestigationObservation {
        +string id
        +string resultId
        +string patientId
        +string analyteCode
        +string analyteName
        +number numericValue
        +string textValue
        +string unit
        +number refLow
        +number refHigh
        +string refRangeText
        +AbnormalFlag flag
        +string observedAt
    }

    InvestigationOrder "1" --> "1..*" InvestigationOrderItem : contains
    InvestigationOrder "0..1" --> "*" InvestigationResult : fulfilled by
    InvestigationResult "1" --> "*" InvestigationObservation : normalizes (labs)
```

---

## 2. State Machines

### Order Lifecycle
```
ordered ──▶ awaiting_document ──▶ document_uploaded ──▶ in_review ──▶ completed
   │               │
   └───────────────┴──▶ cancelled
```

### Result Verification Lifecycle (FHIR-aligned)
```
awaiting_document ──▶ preliminary (AI extract or draft) ──▶ final (clinician verified) ──▶ amended
        │                  │
        ▼                  │
extraction_failed ─────────┘ (manual save or retry AI)

[*] ──▶ preliminary / awaiting_document  [ad_hoc_external: orderId=NULL, billingStatus='unbilled']
```

---

## 3. MariaDB Migration (`src/server/db/migrations/033-create-investigations-tables.sql`)

```sql
CREATE TABLE IF NOT EXISTS investigation_orders (
  id VARCHAR(36) PRIMARY KEY,
  order_number VARCHAR(32) NOT NULL UNIQUE,
  patient_id VARCHAR(64) NOT NULL,
  practitioner_id VARCHAR(64) NOT NULL,
  appointment_id VARCHAR(64) NULL,
  panel_id VARCHAR(64) NULL,
  urgency ENUM('routine', 'urgent', 'stat') NOT NULL DEFAULT 'routine',
  clinical_notes TEXT NULL,
  status ENUM('ordered', 'awaiting_document', 'document_uploaded', 'in_review', 'completed', 'cancelled') NOT NULL DEFAULT 'ordered',
  version INT NOT NULL DEFAULT 1,
  created_by VARCHAR(128) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_inv_order_patient (patient_id, status, created_at DESC),
  INDEX idx_inv_order_queue (status, urgency, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS investigation_order_items (
  id VARCHAR(36) PRIMARY KEY,
  order_id VARCHAR(36) NOT NULL,
  catalog_code VARCHAR(64) NOT NULL,
  test_name_en VARCHAR(128) NOT NULL,
  test_name_ar VARCHAR(128) NOT NULL,
  domain ENUM('laboratory', 'imaging', 'other') NOT NULL,
  status ENUM('pending', 'uploaded', 'verified', 'cancelled') NOT NULL DEFAULT 'pending',
  INDEX idx_inv_items_order (order_id),
  CONSTRAINT fk_inv_item_order FOREIGN KEY (order_id) REFERENCES investigation_orders(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS investigation_results (
  id VARCHAR(36) PRIMARY KEY,
  order_id VARCHAR(36) NULL,
  patient_id VARCHAR(64) NOT NULL,
  domain ENUM('laboratory', 'imaging', 'other') NOT NULL,
  entry_origin ENUM('clinic_order', 'ad_hoc_external') NOT NULL,
  billing_status ENUM('billed', 'unbilled', 'waived', 'retroactively_billed') NOT NULL DEFAULT 'unbilled',
  linked_invoice_id VARCHAR(64) NULL,
  status ENUM('awaiting_document', 'preliminary', 'extraction_failed', 'final', 'amended', 'cancelled') NOT NULL DEFAULT 'awaiting_document',
  version INT NOT NULL DEFAULT 1,
  document_ids_json JSON NOT NULL,
  performing_center VARCHAR(128) NULL,
  report_date DATE NULL,
  extracted_payload_json JSON NULL,
  verified_payload_json JSON NULL,
  verification_audit_json JSON NULL,
  extraction_error_json JSON NULL,
  abnormal_count INT NOT NULL DEFAULT 0,
  critical_count INT NOT NULL DEFAULT 0,
  created_by VARCHAR(128) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_inv_res_patient_domain (patient_id, domain, report_date DESC),
  INDEX idx_inv_res_order (order_id),
  INDEX idx_inv_res_alerts (patient_id, critical_count, status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS investigation_observations (
  id VARCHAR(36) PRIMARY KEY,
  result_id VARCHAR(36) NOT NULL,
  patient_id VARCHAR(64) NOT NULL,
  analyte_code VARCHAR(64) NOT NULL,
  analyte_name VARCHAR(128) NOT NULL,
  numeric_value DECIMAL(12,4) NULL,
  text_value VARCHAR(255) NULL,
  unit VARCHAR(32) NULL,
  ref_low DECIMAL(12,4) NULL,
  ref_high DECIMAL(12,4) NULL,
  ref_range_text VARCHAR(128) NULL,
  flag ENUM('normal', 'low', 'high', 'critical') NOT NULL DEFAULT 'normal',
  observed_at DATE NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_obs_trend (patient_id, analyte_code, observed_at DESC),
  INDEX idx_obs_result (result_id),
  CONSTRAINT fk_obs_result FOREIGN KEY (result_id) REFERENCES investigation_results(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
```
