# Feature Specification: Clinical Investigations Management & Patient Scoped Upload Portal

**Feature Branch**: `055-investigations-management`  
**Feature Number**: `055`  
**Created**: 2026-11-11  
**Status**: Ready for Planning Verification (`/speckit-tasks`)  
**Depends On**: `054-service-reports-inbody` (Shared `structured-extractor.ts`, `DocumentExtractionReview.tsx`, `PatientProfileLayout`)  
**Input**: Reviewed Two-Module Clinical Architecture (`architectural-review.md` F-01..F-14)

---

## 1. Executive Summary & Architectural Scope

Nutrition clinicians routinely order external diagnostic investigations across three clinical modalities — **Laboratory Panels** (HbA1c, Lipid Profile, TSH, Vitamin D, CBC, Iron/Ferritin, HOMA-IR), **Imaging / Radiology** (Abdominal Ultrasound, DEXA Bone Density, MRI, X-Ray), and **Other Investigations** (ECG, Echocardiography, Sleep Study, Endoscopy, Spirometry) — which patients complete externally and return via paper, PDF, or WhatsApp photos.

This feature builds:
1. **Module 2 — Clinical Investigations Management (`src/modules/investigations/`)**: Extensible investigation catalog, reusable multi-test order panel templates (e.g. *Obesity Baseline Panel*), FHIR-aligned order-to-result lifecycle, AI analyte & radiology extraction reusing Feature `054`'s schema-driven extractor, deterministic abnormal/critical flag evaluation, optimistic-locked human verification with diff audits, explicit **ad-hoc upload billing/ownership invariants (F-13)**, and Doctor Cockpit critical alerts.
2. **Patient Profile & Clinic Operations Routes**: Dedicated nested App Router views under `/admin/patients/[id]/investigations/{labs,imaging,other}` and `/admin/investigations` follow-up queue.
3. **Shared Scoped Patient Upload Portal (`src/modules/upload-tokens/` + `/upload/[token]`)**: Single-use / expiring cryptographic upload tokens persisted in Redis so patients can upload PDFs or camera photos for either an `InvestigationOrder` (`055`) or a `ServiceReport` (`054`) directly from WhatsApp/SMS links without exposing admin portal sessions.

---

## 2. User Scenarios & Testing *(mandatory)*

### User Story 1 - Order Single Tests or Multi-Test Clinical Panels (Priority: P1)

As a physician or clinical nutritionist during a consultation,  
I want to select individual diagnostic tests or a one-click reusable Panel Template (e.g., *Obesity Baseline Panel = CBC + FBS + HbA1c + Fasting Insulin + Lipid Profile + TSH + Abdominal Ultrasound*) and generate a structured `InvestigationOrder`,  
So that external diagnostic requests are tracked cleanly instead of getting lost in free-text appointment notes.

**Independent Test**: Open a patient's profile, launch "Order Investigations", select *Obesity Baseline Panel*, verify 7 child `InvestigationOrderItem` records spawn across `laboratory` and `imaging` domains, and the order appears in `/admin/investigations` in `ordered` state.

**Acceptance Scenarios**:
1. **Given** a multi-domain panel containing 6 lab tests and 1 imaging study, **When** ordered, **Then** the system assigns unique order number `INV-YYYY-NNNN` and groups requested items cleanly by domain (`laboratory`, `imaging`, `other`).
2. **Given** an active order, **When** dispatched to the patient, **Then** its status transitions to `awaiting_document` and an expiring patient upload link can optionally be queued via BullMQ WhatsApp/SMS notifications.

---

### User Story 2 - Ad-Hoc External Result Upload & Invariant Linkage (Priority: P1)

As a patient arriving for an initial consultation with prior external blood work or as a nurse scanning external lab sheets without a prior clinic order,  
I want to upload and extract an investigation result directly with explicit ad-hoc linkage rules,  
So that external diagnostic history enters the patient's chart cleanly while billing/order status remains explicit and auditable (**Fix F-13**).

**Independent Test**: Upload an external HbA1c PDF directly on `/admin/patients/[id]/investigations/labs`. Verify `InvestigationResult` creates cleanly with `orderId = null`, `entryOrigin = 'ad_hoc_external'`, `billingStatus = 'unbilled'`, and supports later retroactive linking to an order if needed.

---

### User Story 3 - AI Analyte/Finding Extraction, Split-Screen Verification & Abnormal Alerts (Priority: P1)

As a clinician reviewing uploaded Lab PDFs or Radiology reports,  
I want Gemini Vision AI to extract structured analytes (`value`, `unit`, `refRange`, `abnormalFlag`) or imaging (`modality`, `bodyRegion`, `findings`, `conclusion`) into a `preliminary` draft, highlight uncertain extractions alongside the private PDF viewer, and verify with conflict/audit protection,  
So that longitudinal biomarker charts (HbA1c, TSH, LDL trends) populate rapidly and critical values alert the care team automatically.

**Independent Test**: Upload a multi-analyte PDF. Run AI extraction (`preliminary`), inspect normalized `investigation_observations` rows generated after `final` verification, verify `flag = 'critical'` for `HbA1c = 10.4%` surfaces a critical clinical alert badge via `AlertSinkRegistry`.

---

### User Story 4 - Scoped Patient Upload Portal (`/upload/[token]`) (Priority: P2)

As a patient receiving a clinic WhatsApp message requesting lab or InBody results,  
I want to tap a secure short-lived link (`/upload/[token]`), see my first name and only the requested test/service names (zero full chart exposure), upload my PDF/photo, and see instant confirmation,  
So that clinic staff receive private `ClinicalDocument` files automatically attached to the right order or service report without manual WhatsApp file downloading.

**Independent Test**: Mint a scoped Redis token targeting either `{ targetType: 'investigation_order', targetId }` or `{ targetType: 'service_report', targetId }`. Upload a valid PDF before expiry → file saves via `uploadDocumentService` (`isPrivate = true`), target transitions to `document_uploaded` / `preliminary` (queued), and reusing or submitting an expired token fails loudly with HTTP 401/410.

---

### User Story 5 - Nested Patient Investigation Views & Biomarker Trends (Priority: P1)

As a doctor comparing lab trends alongside radiology impressions across clinic monitors,  
I want dedicated nested routes `/admin/patients/[id]/investigations/labs`, `/imaging`, and `/other`,  
So that Lab analyte trend charts, Imaging impressions, and Other studies render independently in Server Components with zero cross-domain query tabs (`engineering-principles.md §8`).

---

### Edge Cases

- **Unparseable Scan / Handwritten External Lab Note**: AI extractor emits `domain` failure (`UNREADABLE_DOCUMENT` → `extraction_failed`), preserving stored private document for manual entry.
- **Qualitative vs Quantitative Analytes**: Reference range evaluator distinguishes numeric inequalities (`70–99 mg/dL`, `< 5.7%`, `> 40 mg/dL`) from qualitative results (`Negative` / `Positive` / `Reactive`) without throwing `NaN`.
- **Token Brute Force / Replay / Wrong MIME Type**: Redis token uses >= 256-bit random CSPRNG hex, rate-limited per IP, strictly validated via `detectMimeTypeFromBuffer`, and enforces `maxUses` (default 5 uploads per session window, revocable on completion).
- **Concurrent Draft Verification**: `expectedVersion` mismatch throws `ConflictError` (**F-09**).

---

## 3. Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: System MUST support three strongly discriminated investigation domains: `laboratory` (structured `AnalyteObservation[]`), `imaging` (modality, body region, findings, radiologist conclusion), and `other` (study type, performing center, summary findings, conclusion).
- **FR-002**: System MUST maintain an extensible catalog (`InvestigationCatalogRegistry`) and multi-test panel definitions (`InvestigationPanelTemplate`) validated with Zod at registration time.
- **FR-003**: System MUST enforce explicit ad-hoc entry invariants (**Fix F-13**): results entered without a prior order carry `orderId: null`, `entryOrigin: 'ad_hoc_external'`, and `billingStatus: 'unbilled' | 'waived' | 'retroactively_billed'` with explicit retroactive order linking action.
- **FR-004**: System MUST reuse `IStructuredExtractor` (`src/modules/ai/structured-extractor.ts`) with domain-specific Zod schemas for Lab Analytes, Imaging Reports, and Other Studies, preserving three-category failure classification (`F-06`).
- **FR-005**: System MUST include deterministic reference-range parsing & abnormal flag classification (`normal | low | high | critical`) in `abnormal-flag-evaluator.ts` driven by threshold config (`src/config/investigations.ts`).
- **FR-006**: System MUST enforce optimistic locking (`version`), separate verify vs alert/projection orchestration (`F-04`), and persist immutable `VerificationAudit` diff snapshots (`F-08`) on promotion to `final`.
- **FR-007**: System MUST persist normalized Lab analytes into `investigation_observations` MariaDB table (`033`) indexed by `(patient_id, analyte_code, observed_at DESC)` so biomarker trends query directly via SQL without scanning JSON arrays.
- **FR-008**: System MUST expose a reusable Scoped Patient Upload Token service (`src/modules/upload-tokens/`) backed by Redis TTL keys and CSPRNG hashes targeting `{ targetType: 'investigation_order' | 'service_report', targetId, patientId }` plus public portal route `/upload/[token]`.
- **FR-009**: System MUST publish abnormal/critical investigation flags through a self-registering `IInvestigationAlertSink` port (`AlertSinkRegistry`) for Doctor Cockpit & Patient Overview banner rendering.
- **FR-010**: System MUST provide nested App Router routes `/admin/investigations`, `/admin/investigations/results/[resultId]/review`, and `/admin/patients/[id]/investigations/{labs,imaging,other}` integrated into Feature `054`'s `PatientProfileLayout`.

---

## 4. Success Criteria *(mandatory)*

- **SC-001**: Clinicians can create a multi-test obesity baseline panel order in 1 click (< 5 seconds).
- **SC-002**: AI extraction + clinician split-screen verification of a standard multi-analyte blood panel completes in under 45 seconds and populates indexed `investigation_observations` trend data.
- **SC-003**: Biomarker trend query for `HbA1c` across 20 scans returns in < 20ms using indexed MariaDB SQL queries.
- **SC-004**: Scoped patient upload links never reveal PII beyond patient first name + requested study titles, reject expired/revoked tokens with 401/410, and attach files strictly as `isPrivate: true`.
- **SC-005**: `pnpm lint && pnpm type-check && pnpm test && pnpm build` pass with zero errors and zero warnings.

---

## 5. Assumptions

- **Prerequisite Feature**: Depends on `054-service-reports-inbody` having established `src/modules/ai/structured-extractor.ts`, `src/components/diagnostics/DocumentExtractionReview.tsx`, and `/admin/patients/[id]/layout.tsx` (`PatientProfileLayout`).
- **Privacy on Public Upload Route `/upload/[token]`**: Per `security.md` ("No patient data in URLs"), the URL contains ONLY an opaque 256-bit cryptographically random token (`/upload/<token>`) resolved server-side against Redis, never patient IDs, phone numbers, or test names in query strings. Public UI displays only masked/first name + requested test labels.
- **Billing Boundary**: External labs/radiology centers bill the patient externally; internal billing for NutriShift physician interpretation or follow-up panels (when configured billable) integrates cleanly via explicit `billingStatus` rather than forcing fake zero-value invoices.
