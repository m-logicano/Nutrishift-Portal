# Implementation Plan: Clinical Investigations Management & Patient Scoped Upload Portal

**Branch**: `055-investigations-management` | **Date**: 2026-11-11 | **Spec**: [specs/055-investigations-management/spec.md](./spec.md)

**Input**: Reviewed Two-Module Clinical Architecture (`architectural-review.md` F-01..F-14) + `specs/055-investigations-management/spec.md`

---

## Summary

Deliver Milestones 2 & 3 of NutriShift's diagnostic clinical platform, building directly atop Feature `054`'s shared AI extractor, split-screen review component, and decomposed `PatientProfileLayout`:
1. **Module 2 — Clinical Investigations Management (`src/modules/investigations/`)**:
   - Strongly discriminated domain payloads (`laboratory`, `imaging`, `other`) validated with Zod at boundaries.
   - Reusable `InvestigationCatalogRegistry` & `InvestigationPanelRegistry` (one-click Doctor order panels).
   - Explicit ad-hoc external upload invariants (`orderId: null`, `entryOrigin: 'ad_hoc_external'`, `billingStatus: 'unbilled'`, Fix `F-13`).
   - Deterministic `abnormal-flag-evaluator.ts` comparing values against parsed lab reference ranges and configured critical cutoffs.
   - Transactional sync on verification to indexed `investigation_observations` MariaDB rows (`033`) for instant longitudinal biomarker trends (FHIR `Observation` alignment).
   - Optimistic locking (`F-09`), immutable `VerificationAudit` (`F-08`), separated alert sink dispatch via `IInvestigationAlertSink` Registry (`F-03`, `F-04`, `F-05`).
2. **Nested Investigation Routes & Alert Banners**: `/admin/investigations`, `/admin/investigations/results/[resultId]/review`, `/admin/patients/[id]/investigations/{labs,imaging,other}`, plus `PatientClinicalAlertsBanner` inside `PatientProfileLayout` and shift cockpit alert strip in `LiveQueueBoard` / `ShiftMetricsCockpit`.
3. **Shared Scoped Patient Upload Portal (`src/modules/upload-tokens/` + `/upload/[token]`)**: Cryptographically hashed Redis tokens, IP rate-limiting, magic-byte upload proxy (`uploadDocumentService`), self-registering `IUploadTargetHandler` supporting both Feature `054` (`service_report`) and Feature `055` (`investigation_order`), plus BullMQ WhatsApp dispatch hooks.

---

## Technical Context

**Language/Version**: TypeScript 5.x (`strict: true`, zero `any`)  
**Primary Dependencies**: Next.js 16 (App Router), React 19, `@google/genai` `^2.31.0`, Zod `^4.6.7`, BullMQ `^6.5.0`, `ioredis` `^6.0.0`, Tailwind CSS 4, shadcn/ui, Sentry  
**Storage**: MariaDB 10.6+ (`nutrishift_portal`, migration `033`, `formatMariaDbDateTime` Cairo timestamps); ERPNext (`File`, `isPrivate = 1`); Redis (CSPRNG SHA-256 hashed upload tokens + rate limits)  
**Testing**: Vitest (`pnpm test`), Testing Library  
**Target Platform**: Admin Clinical Portal (`/admin/investigations*`, `/admin/patients/[id]/investigations/*`) + Unauthenticated Token-Gated Upload Portal (`/upload/[token]`)  
**Performance Goals**: < 20ms indexed SQL biomarker trend queries on `investigation_observations`; strict O(1) Redis token lookups  
**Constraints**:
- Zero patient PII in URLs or public `/upload/[token]` responses (`security.md`)
- Strict `detectMimeTypeFromBuffer` validation & IP rate limiting on public upload endpoints
- Constants, clinical critical thresholds & catalog/panels in `src/config/investigations.ts`; shared upload-token TTL/entropy/rate-limit bounds in `src/config/diagnostics.ts`; all copy in `src/copy/`

---

## Constitution Check

*GATE: Passed pre-design AND post-Phase 1 design.*

| Principle | Compliance Strategy | Status |
|---|---|---|
| **I. Fail Loud** | Invalid/expired upload tokens throw explicit 401/410; malformed reference ranges log & flag explicitly; optimistic `version` conflicts throw `ConflictError`. | ✅ PASS |
| **II. No Hardcoded Values** | Panel catalogs, critical cutoffs, token TTLs, and upload limits live in `src/config/investigations.ts`; bilingual UI copy in `src/copy/`. | ✅ PASS |
| **III. Plan Before Act** | Complete Spec, Research, Data Model, Contracts, Quickstart, and Plan documented before implementation. | ✅ PASS |
| **IV. Non-Destructive External Integration** | All investigation tables localized to portal MariaDB (`033`); private files uploaded through existing `uploadDocumentService`. | ✅ PASS |
| **V. SOLID & View Separation** | Reuses `DocumentExtractionReview` widget; domain alert & upload target routing use self-registering `IInvestigationAlertSink` & `IUploadTargetHandler` ports (`OCP` + `DIP`); Labs/Imaging/Other are dedicated nested Server Routes. | ✅ PASS |
| **VI. Strict Type Safety & Boundary Validation** | `DiscriminatedInvestigationPayloadSchema` & `UploadTokenTargetSchema` enforce strict compile-time + runtime checks. | ✅ PASS |
| **VII. Test-Driven Verification** | Comprehensive tests for range parser/flag evaluator, normalized observation sync, token expiry/revocation/rate-limit, and ad-hoc billing invariants + full gate. | ✅ PASS |

---

## Project Structure

### Documentation (`specs/055-investigations-management/`)

```text
specs/055-investigations-management/
├── spec.md
├── research.md
├── data-model.md
├── quickstart.md
├── checklists/
│   └── requirements.md
├── contracts/
│   ├── investigation-order.contract.ts
│   ├── investigation-result.contract.ts
│   └── upload-token.contract.ts
└── plan.md
```

### Source Code Layout (Repository Root)

```text
src/
├── config/
│   └── investigations.ts                         # Clinical critical analyte cutoffs, catalog/panel bounds & trend limits (shared uploadTokens live in diagnostics.ts)
├── copy/
│   ├── investigations.ar.ts
│   └── investigations.en.ts
├── server/db/
│   ├── schema.ts                                 # Add order, item, result, observation Zod & SQL defs
│   └── migrations/
│       └── 033-create-investigations-tables.sql
├── modules/
│   ├── upload-tokens/                            # Shared Patient Scoped Upload Portal (usable by 054 & 055)
│   │   ├── domain/
│   │   │   ├── upload-token.types.ts
│   │   │   └── upload-target-handler.port.ts     # IUploadTargetHandler (OCP + DIP)
│   │   ├── application/
│   │   │   ├── scoped-upload-token.service.ts
│   │   │   └── process-patient-upload.service.ts
│   │   └── infrastructure/
│   │       ├── redis-upload-token.repo.ts        # SHA-256 keyed Redis store + atomic decrement
│   │       └── upload-target-registry.ts         # Registers 'service_report' & 'investigation_order'
│   └── investigations/
│       ├── domain/
│       │   ├── investigation.enums.ts
│       │   ├── investigation-order.types.ts
│       │   ├── investigation-result.types.ts     # Discriminated union + F-13 billing invariants
│       │   ├── alert-sink.port.ts                # IInvestigationAlertSink port
│       │   ├── abnormal-flag-evaluator.ts        # Deterministic reference parser & critical cutoffs
│       │   └── abnormal-flag-evaluator.test.ts
│       ├── application/
│       │   ├── create-investigation-order.service.ts
│       │   ├── attach-investigation-document.service.ts
│       │   ├── extract-investigation-ai.service.ts # Reuses src/modules/ai/structured-extractor.ts
│       │   ├── verify-investigation-result.service.ts # Optimistic lock + audit + observation projection
│       │   └── dispatch-investigation-alerts.service.ts
│       ├── infrastructure/
│       │   ├── investigation-catalog.registry.ts
│       │   ├── investigation-order.repo.ts       # MariaDB orders/items/results/observations
│       │   └── alert-sink-registry.ts
│       └── templates/
│           ├── default-catalog.ts
│           └── default-panels.ts
├── actions/
│   └── investigations.ts                         # Auth-guarded Zod server actions
├── app/
│   ├── upload/[token]/                           # Public token-scoped patient portal UI + route
│   │   ├── page.tsx
│   │   └── upload-action/route.ts                # Rate-limited magic-byte private upload endpoint
│   └── admin/
│       ├── investigations/
│       │   ├── page.tsx                          # Clinic Investigations Follow-up Queue
│       │   └── results/[resultId]/review/page.tsx # Split-screen Lab/Imaging/Other AI Review (supports clinic orders & ad_hoc_external)
│       └── patients/[id]/investigations/
│           ├── labs/page.tsx                     # Indexed biomarker trends + analyte tables
│           ├── imaging/page.tsx                  # Radiology modality findings & previews
│           └── other/page.tsx                    # ECG, Echo, Sleep studies, etc.
└── components/diagnostics/
    ├── InvestigationOrderDialog.tsx              # Single/Panel order builder widget
    ├── PatientClinicalAlertsBanner.tsx           # Active abnormal/critical investigation alert strip (layout & cockpit)
    └── BiomarkerTrendChart.tsx                   # Longitudinal HbA1c / Lipid / TSH visualization widget
```

---

## Complexity Tracking

*Zero constitution violations. Shared extractor & layout investments from `054` are reused without duplication.*
