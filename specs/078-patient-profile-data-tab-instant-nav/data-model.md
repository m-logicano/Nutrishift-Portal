# Data Model: Patient Profile Data Tab Separation & Instant Navigation

**Feature**: `078-patient-profile-data-tab-instant-nav`  
**Date**: 2026-11-18  
**Spec**: [spec.md](spec.md)

---

## Route-to-Data Isolation Matrix

No new database tables or ERPNext DocType mutations are introduced. This feature refines the route-level data ownership boundary across the 8 nested patient profile routes:

| Tab # | Label (AR / EN) | App Router Route | Server Queries Executed | Client Cache Behavior |
|---|---|---|---|---|
| **Shared** | Executive Header & Nav | `layout.tsx` | `getPatientProfile(id)` only | Persisted across sibling navigations (never refetched on soft nav) |
| **Fallback** | Transition Skeleton | `loading.tsx` | None (pure static skeleton) | Reusable instantly on any cold transition |
| **1** | `البيانات` / `Patient Data` | `/admin/patients/[id]` (`page.tsx`) | `getPatientProfile(id)` (deduped with layout) | Prefetched (`prefetch={true}`), cached 180s static / 30s dynamic |
| **2** | `المواعيد` / `Appointments` | `/admin/patients/[id]/appointments` | `getPatientProfile(id)` (cached) + `getPatientAppointments(id)` + `assessmentDispatchRepository.findSummariesByAppointmentIds` | Prefetched (`prefetch={true}`), cached 180s static / 30s dynamic |
| **3** | `المستندات` / `Documents` | `/admin/patients/[id]/documents` | `getPatientFiles(id)` | Prefetched (`prefetch={true}`), cached 180s static / 30s dynamic |
| **4** | `التقييمات الطبية` / `Clinical Assessments` | `/admin/patients/[id]/assessments` | `assessmentLedgerRepository` + `assessmentDispatchRepository` + `getPatientProfile(id)` | Prefetched (`prefetch={true}`), cached 180s static / 30s dynamic |
| **5** | `المؤشرات الحيوية` / `Vital Signs` | `/admin/patients/[id]/vitals` | `getPatientVitalSigns(id)` | Prefetched (`prefetch={true}`), cached 180s static / 30s dynamic |
| **6** | `قياسات InBody` / `InBody Composition` | `/admin/patients/[id]/inbody` | `inBodyAssessmentRepository.listByPatientId(id)` | Prefetched (`prefetch={true}`), cached 180s static / 30s dynamic |
| **7** | `الفواتير والمدفوعات` / `Billing & Invoices` | `/admin/patients/[id]/invoices` | `getPatientProfile(id)` + `getPatientInvoices(customer)` | Prefetched (`prefetch={true}`), cached 180s static / 30s dynamic |
| **8** | `سجل التدقيق` / `Audit Log` | `/admin/patients/[id]/audit` | `getPatientAuditLogs(id, 30)` | Prefetched (`prefetch={true}`), cached 180s static / 30s dynamic |
