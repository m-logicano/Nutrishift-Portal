# Implementation Plan: 064-crm-marley-workflow

**Feature**: `064-crm-marley-workflow`  
**Created**: 2026-11-14  
**Status**: Ready for Implementation  
**Architecture Model**: Clean Decoupled Integration (ERPNext SSOT Server-Side Assignment & Workflow + Robust Data Plumbing in n8n/Portal)

---

## 1. System Architecture & Flow

```mermaid
flowchart TD
    subgraph Webhook_Ingress["Webhook Ingress (Sheets / Zite)"]
        ZiteWebhook["Zite Lead Webhook"] --> NormLead["Normalize Lead Phone<br/>(cleanPhone)"]
        NormLead --> SyncLead["Sync Lead: Status 'Lead'"]
        
        SheetWebhook["Marley Sheet Assessment Webhook"] --> NormAssess["Normalize Assessment Data<br/>(cleanPhone: E.164 + raw local)<br/>(calc dedup hash: MD5)"]
    end

    subgraph Pipeline["Intake & Resolution Pipeline"]
        NormAssess --> IdempotencyCheck{"custom_intake_hash<br/>already exists?"}
        IdempotencyCheck -->|Yes: Duplicate| ReturnExisting["Bypass creation, return existing Patient ID"]
        IdempotencyCheck -->|No: Fresh| MarkLead["Update Lead status -> 'Interested'"]
        
        MarkLead --> DedupPatient{"Patient Exists?<br/>(phone in [E.164, raw] OR email)"}
        
        DedupPatient -->|Yes: Existing| UpdatePatient["PUT /api/resource/Patient/{id}<br/>(medical_history, allergies, occupation)"]
        DedupPatient -->|No: New| CreateCustomer["Check/Create Customer Doc"]
        CreateCustomer --> CreatePatient["POST /api/resource/Patient<br/>(status: 'Active', workflow_state: 'New',<br/>custom_intake_hash: hash)"]
        
        UpdatePatient --> CreateNote["POST /api/resource/Clinical Note<br/>(assessment questions, vitals)"]
        CreatePatient --> CreateNote
        CreateNote --> UpdateSheet["Write back Patient_ID & Customer_ID to Sheet"]
        UpdateSheet --> ConvertLead["Update Lead status -> 'Converted'"]
    end

    subgraph ERPNext_Server["ERPNext Healthcare Server-Side (SSOT)"]
        CreatePatient -.->|on_save| AssignRule["Assignment Rule: 'Assign Dietitian'<br/>(Round Robin across dr.nada & 0101286655)"]
        AssignRule -.-> DocAssign["_assign field updated"]
        DocAssign -.-> EmailNotify["Notification: 'New Patient Assigned'<br/>(Email alert to assigned doctor with Desk URL)"]
        
        LifecycleState["Workflow: 'Online Nutrition Patient Lifecycle'<br/>(New -> Intake Sent -> Under Follow-up -> Graduated/Paused)"]
    end
```

---

## 2. Technical Stack & Component Mapping

- **Platform & Runtime**:
  - ERPNext v15 (Healthcare Module, MariaDB)
  - Next.js 16 / TypeScript 5.x (`Nutrishift-Portal`)
  - n8n Workflow Automation Engine
- **Target Files & Locations**:
  - ERPNext Migration & Setup Scripts:
    - `scripts/erpnext-finance/09-setup-marley-crm-assignment-and-workflow.js`: Setup script for Assignment Rule, Workflow States, Workflow, Notification, and `custom_intake_hash` field.
    - `scripts/erpnext/migrate-legacy-patient-mobile.ts`: One-time migration script for existing phone numbers.
    - `scripts/erpnext-finance/setup-all.js`: Register step 09 in centralized ERPNext orchestrator.
  - Portal Domain & Application Services:
    - `src/lib/phoneUtils.ts`: Multi-country phone normalizer returning both canonical E.164 and raw local variants.
    - `src/modules/patients/domain/phone-normalizer.ts`: Pure domain wrapper for phone dual-format generation.
    - `src/modules/patients/domain/__tests__/phone-normalizer.test.ts`: Unit tests for multi-country phone normalization.
    - `src/modules/patients/application/resolve-patient-identity.ts`: Incorporate dual-format phone search queries.
    - `src/modules/patients/infrastructure/erpnext-patient.gateway.ts`: Add `updatePatientMedicalData()` and `findPatientByIntakeHash()`.
    - `src/modules/online-care/contracts/online-care.contract.ts`: Type contracts for patient lifecycle workflow states and transitions.
  - n8n Automation Workflows:
    - `specs/064-crm-marley-workflow/contracts/marley-assessment-workflow.json`: Exported / updated n8n workflow definition removing hardcoded doctor assignment and adding the update branch and idempotency check.

---

## 3. Detailed Architectural Implementation Steps

### Step 1: ERPNext Server-Side Setup
1. **Assignment Rule `Assign Dietitian`**:
   - `users`: `dr.nada.ahmed@nutri-shift.com`, `0101286655@portal.nutri-shift.com`
   - `rule`: `Round Robin`
   - `assign_condition`: `doc.status == 'Active'`
2. **Workflow States**:
   - Register states if missing: `New`, `Intake Sent`, `Under Follow-up`, `Graduated`, `Paused`
3. **Workflow `Online Nutrition Patient Lifecycle`**:
   - Target DocType: `Patient`
   - Transitions:
     - `New` + `Start Intake` → `Intake Sent`
     - `Intake Sent` + `Begin Follow-up` → `Under Follow-up`
     - `Under Follow-up` + `Graduate` → `Graduated`
     - `Under Follow-up` + `Pause` → `Paused`
     - `Paused` + `Resume` → `Under Follow-up`
4. **Notification `New Patient Assigned`**:
   - Trigger: `Value Change` on `_assign`
   - Channel: `Email`
   - Recipient: `_assign` field
   - Dynamic message with patient name, mobile, tier, and link.
5. **Custom Field `custom_intake_hash`**:
   - DocType: `Patient`, fieldname: `custom_intake_hash`, fieldtype: `Data`, unique: 1, hidden: 1.

### Step 2: Phone Normalization & Dual Query
1. Normalize inputs to canonical E.164:
   - Egyptian (`01x`, 11 digits) → `+201...`
   - Saudi (`05x`, 10 digits) → `+9665...`
   - International leading `00` → `+`
   - Dashes, spaces, parentheses stripped
2. Build dual-format lookup query in `ERPNextPatientGateway`:
   - `[["mobile", "in", [canonicalE164, rawLocal, digitsOnly]]]`

### Step 3: Webhook Pipeline & Existing Patient Update
1. Calculate MD5 hash: `MD5(normalized_phone + email + submission_date)`
2. Query `Patient` with `custom_intake_hash`. If found, halt with duplicate bypass.
3. If patient exists, execute `PUT /api/resource/Patient/{id}` with latest `medical_history`, `allergies`, and `occupation`.
4. Create `Clinical Note` DocType record linked to the patient.
5. Write back `Patient_ID` and `Customer_ID` to Google Sheets.
6. Advance Lead status: `Lead` → `Interested` → `Converted`.

### Step 4: Data Migration Script
1. Query all `Patient` and `Lead` records where `mobile` does not start with `+`.
2. Compute normalized E.164 representation.
3. Update record via REST API with dry-run support and structured logging.

---

## 4. Verification & Quality Gates

- Unit tests for phone normalizer with 100% boundary coverage.
- Gateway tests for `custom_intake_hash` lookup and `updatePatientMedicalData`.
- Verification command:
  ```bash
  pnpm lint && pnpm type-check && pnpm test && pnpm build
  ```
