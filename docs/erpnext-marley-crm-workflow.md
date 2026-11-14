# NutriShift Healthcare CRM & Marley Workflow Integration Guide

**Feature**: `064-crm-marley-workflow`  
**Architecture Model**: Clean Decoupled Integration (ERPNext SSOT Server-Side Assignment & Workflow + Robust Data Plumbing in n8n/Portal)

---

## 1. Overview & Architecture (v2 Improvements)

The v2 workflow architecture eliminates fragile client-side routing and replaces brittle n8n hardcoding with native ERPNext server-side automation:

1. **Native ERPNext Assignment Rule**:
   - DocType: `Patient`
   - Rule Name: `Assign Dietitian`
   - Method: `Round Robin`
   - Users: `dr.nada.ahmed@nutri-shift.com`, `0101286655@portal.nutri-shift.com`
   - Trigger: Fires on `doc.status == 'Active'` upon Patient record creation.
   - Benefit: Adding or removing dietitians is done in ERPNext Desk without touching automation workflows.

2. **Patient Lifecycle State Machine**:
   - DocType: `Patient`
   - Workflow Name: `Online Nutrition Patient Lifecycle`
   - Role: `Physician` / `Healthcare Administrator`
   - States:
     - `New` (Initial state on creation)
     - `Intake Sent` (Action: `Start Intake`)
     - `Under Follow-up` (Action: `Begin Follow-up`, or `Resume` from Paused)
     - `Graduated` (Action: `Graduate` when program finishes)
     - `Paused` (Action: `Pause` on client freeze or subscription lapse)

3. **Doctor Email Notifications**:
   - Notification Name: `New Patient Assigned`
   - Channel: `Email`
   - Event: `New` with `send_to_all_assignees: 1`
   - Includes direct Desk link to the patient file.

4. **Multi-Country Phone Normalizer & Dual Deduplication**:
   - Normalizer module: `src/modules/patients/domain/phone-normalizer.ts`
   - Formats handled: Egyptian local (`01x` → `+201x`), Saudi local (`05x` → `+9665x`), international E.164, double-zero (`00...`), and Eastern Arabic numerals (`٠-٩`).
   - Dual search query: queries both canonical E.164 (`+2010...`) and local format (`010...`) using Frappe's `in` filter so formatting differences never produce duplicate patient records.

5. **Webhook Idempotency & Dedup Hash**:
   - Custom field: `custom_intake_hash` on `Patient` (Data, unique, hidden).
   - Key calculation: `MD5(phone + email + submissionDate)`.
   - Before patient creation, the pipeline verifies whether `custom_intake_hash` exists. Replays and duplicate webhook deliveries are safely bypassed.

6. **Lead Lifecycle Progression**:
   - Standard Frappe Lead stages: `Lead` (on Zite registration) → `Interested` (after Sheet assessment) → `Converted` (once Marley Patient and Customer are created/linked).
   - Deprecated status `'Qualified'` removed to eliminate HTTP 400 Bad Request errors.

7. **Patient Medical History Update**:
   - When an existing patient submits a re-assessment, the workflow executes `PUT /api/resource/Patient/{id}` with latest `medical_history`, `allergies`, and `occupation` without resetting the patient's identity.

---

## 2. ERPNext Setup & Master Bootstrap

To apply or verify all server-side CRM customizations on any ERPNext instance:

```bash
# Preview changes (Dry Run)
node scripts/erpnext-finance/09-setup-marley-crm-assignment-and-workflow.js

# Live execution against ERPNEXT_URL
node scripts/erpnext-finance/09-setup-marley-crm-assignment-and-workflow.js --execute
```

This step is also registered as Step 8 in the centralized master runner:
```bash
node scripts/erpnext-finance/setup-all.js --execute
```

---

## 3. Phone Migration Script

To scan and normalize existing legacy numbers in ERPNext:

```bash
# Dry run: outputs preview audit to scripts/erpnext/migration-dryrun-report.json
npx tsx scripts/erpnext/migrate-legacy-patient-mobile.ts

# Live migration: normalizes Patient.mobile and Lead.mobile_no to E.164
npx tsx scripts/erpnext/migrate-legacy-patient-mobile.ts --execute
```

---

## 4. n8n Workflow Deployment

The refactored workflow definition is version-controlled at:
`specs/064-crm-marley-workflow/contracts/marley-assessment-workflow.json`

Key changes:
- Node `Assign_Patient_to_Doctor_Desk` deleted.
- Node `Update_Existing_Patient_Medical_Data` added on `Patient_Exists == true` branch.
- Node `Mark_Lead_Interested` replaces `Mark_Lead_Qualified`.
- Node `Mark_Lead_Converted` added after sheet write-back.
- `custom_intake_hash` and `workflow_state: 'New'` added to `Create_Marley_Patient`.
