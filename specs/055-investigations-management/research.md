# Research & Architectural Decisions: Clinical Investigations & Upload Portal

**Feature**: `055-investigations-management`  
**Date**: 2026-11-11  

---

## 1. Decision: Normalized `investigation_observations` Table for Lab Biomarker Trends (FHIR Alignment)

### Context
In our architectural review (`architectural-review.md`), storing Lab analytes strictly inside flat JSON arrays makes longitudinal biomarker queries (e.g., *"Plot this patient's HbA1c and LDL over the last 12 months"*) slow and fragile across MariaDB versions. Meanwhile, FHIR models `DiagnosticReport` cleanly as owning normalized `Observation` records.

### Decision
Persist BOTH:
1. `investigation_results`: The domain result container (`laboratory` | `imaging` | `other`), findings/conclusion, audit snapshot, `version`, `billingStatus`, `entryOrigin`, and attached `documentIds`.
2. `investigation_observations`: Normalized indexed rows per verified lab analyte (`patient_id`, `result_id`, `analyte_code`, `analyte_name`, `numeric_value`, `text_value`, `unit`, `ref_low`, `ref_high`, `flag`, `observed_at`) synced transactionally on promotion to `final`.

### Rationale
O(log N) composite index `(patient_id, analyte_code, observed_at DESC)` yields instant sub-20ms chart series queries while preserving full document context on `investigation_results`.

---

## 2. Decision: Shared Cryptographic Scoped Upload Tokens (Redis + HMAC/CSPRNG)

### Context
Patients frequently receive WhatsApp reminders to send in lab PDFs or InBody screenshots before appointments. Exposing `/admin/*` endpoints or placing `?patientId=...` in URLs violates `security.md` ("No patient data in URLs" & default-deny RBAC).

### Decision
Implement `src/modules/upload-tokens/` backed by Redis:
- Token generation creates a 32-byte (`crypto.randomBytes(32).toString('base64url')`) opaque token stored under `upload_token:{sha256(token)}` with configurable TTL (`DIAGNOSTICS_CONFIG.uploadTokens.ttlSeconds`, e.g., 72h).
- Only the **SHA-256 hash** of the token is stored in Redis (so Redis inspection never leaks usable links).
- Payload stores discriminated target union:
  `{ targetType: 'investigation_order' | 'service_report', targetId: string, patientId: string, displayFirstName: string, requestedItemsSummary: string[], remainingUploads: number }`.
- Public API upload validates magic bytes via `detectMimeTypeFromBuffer`, rate-limits by IP (`checkRateLimit`), delegates upload strictly to `uploadDocumentService` (`isPrivate: true`, `actor: { role: 'patient', email: 'patient-portal-token' }`), decrements `remainingUploads` atomically via Lua/Redis transaction, and notifies the owning module dispatcher (`ServiceReport` or `InvestigationOrder`).

---

## 3. Decision: Deterministic Abnormal Flag Evaluation (`abnormal-flag-evaluator.ts`)

### Context
External Egyptian/GCC labs return varying reference string formats (`70-99`, `< 5.7`, `> 40`, `<= 150`, `Negative`). AI-extracted flags alone must never be trusted blindly.

### Decision
Evaluate numeric results deterministically against parsed `refRange` AND critical clinical cutoffs configured in `src/config/investigations.ts` (e.g., critical HbA1c, fasting glucose hypoglycemia/hyperglycemia, serum potassium):
- Parse `min–max`, `< max`, `<= max`, `> min`, `>= min` safely without `eval()`.
- Recompute flag cleanly (`normal | low | high | critical`) whenever operator edits `numericValue` or `refRange` in split-screen UI, flagging any disagreement between AI-reported flag and computed flag visually for clinician attention.

---

## 4. Decision: Ad-Hoc External Result Billing & Linkage Invariants (**Fix F-13**)

### Context
Walk-in or new online patients frequently bring external lab PDFs before any clinic order exists (`[*] --> DOCUMENT_UPLOADED`). Leaving billing state implicit causes financial ambiguity.

### Decision
Explicitly model two separate fields on `InvestigationResult`:
- `orderId: string | null` (`null` when ad-hoc external)
- `entryOrigin: 'clinic_order' | 'ad_hoc_external'`
- `billingStatus: 'billed' | 'unbilled' | 'waived' | 'retroactively_billed'`

When a result arrives ad-hoc, `orderId = null`, `entryOrigin = 'ad_hoc_external'`, `billingStatus = 'unbilled'`. A clinic admin can retroactively attach `orderId` / `invoiceId` if an internal interpretation package applies, or keep `'unbilled'` for free patient-provided medical records.
