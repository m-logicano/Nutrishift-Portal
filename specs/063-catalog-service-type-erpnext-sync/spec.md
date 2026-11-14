# Feature Specification: 063-catalog-service-type-erpnext-sync

**Feature Branch**: `063-catalog-service-type-erpnext-sync`  
**Created**: 2026-11-14  
**Status**: Draft  
**Input**: Fix root causes of ERPNext Item custom service type, catalog service queries, and config-driven resolution.

---

## User Scenarios & Testing

### User Story 1 - ERPNext Item Custom Fields Provisioning & Backfill (Priority: P1) 🎯 MVP

As a clinic administrator and developer, I want the ERPNext `Item` DocType to possess authoritative custom fields (`custom_service_type` and `custom_duration_minutes`) so that clinical items store their service category natively in ERPNext rather than relying on application code guessing.

**Why this priority**: Without these fields existing on the `Item` DocType in ERPNext, the portal cannot query them, and clinic admins cannot set them in the ERPNext UI.

**Independent Test**: Execute `node scripts/erpnext-finance/08-setup-item-catalog-custom-fields.js` and verify that `GET /api/resource/Custom Field?filters=[["dt","=","Item"]]` returns `custom_service_type` and `custom_duration_minutes`, and that item `SRV-NUTRITION-PLAN` has `custom_service_type = 'package_session'`.

**Acceptance Scenarios**:
1. **Given** an ERPNext instance without `custom_service_type` on `Item`, **When** the provisioning script runs, **Then** `custom_service_type` (Select) and `custom_duration_minutes` (Int) are created under `Item`.
2. **Given** existing clinical items (e.g. `SRV-NUTRITION-PLAN`, `new_visit`, `1st_revisit`, `2nd_revisit`, `vip_visit`, `free_visit`), **When** the backfill script runs, **Then** their `custom_service_type` and `custom_duration_minutes` are populated accurately in ERPNext.
3. **Given** `scripts/erpnext-finance/setup-all.js`, **When** executed with `--execute` or dry run, **Then** step 7 executes the Item catalog custom fields setup.

---

### User Story 2 - Query Custom Catalog Fields in Portal Service (Priority: P2)

As a clinic operator viewing `/admin/queue` or `/admin/appointments`, I want the portal to fetch `custom_service_type` and `custom_duration_minutes` directly from ERPNext so that catalog items are classified according to the database Single Source of Truth (SSOT).

**Why this priority**: Now that the fields exist in ERPNext, the portal must explicitly request them in the REST API `fields` parameter.

**Independent Test**: Call `getCatalogItems()` in `src/modules/catalog/service.ts` and verify that the returned `CatalogItem` records receive `service_type` from `doc.custom_service_type` without falling back to string guessing or emitting warnings.

**Acceptance Scenarios**:
1. **Given** `getCatalogItems()` in `src/modules/catalog/service.ts`, **When** items are queried from `/api/resource/Item`, **Then** `custom_service_type` and `custom_duration_minutes` are included in the `fields` query parameter.
2. **Given** an item from ERPNext with `custom_service_type = 'package_session'`, **When** processed by `getCatalogItems()`, **Then** `CatalogItem.service_type` equals `'package_session'` and no warnings are emitted to `console.warn`.

---

### User Story 3 - Clean Configuration & Removal of Hardcoded String Heuristics (Priority: P3)

As a developer maintaining the portal, I want `resolveServiceType()` to eliminate inline magic strings (`srv-nutri-plan`, `srv-nutrition-plan`, etc.) and instead rely on the authoritative ERPNext field or centralized configuration in `clinic-settings.ts`, adhering to the "No Hardcoded Values" constitution principle.

**Why this priority**: Eliminates technical debt and prevents divergence between `clinic-settings.ts` and `service.ts`.

**Independent Test**: Run `pnpm test test/catalog-service-type.test.ts` to confirm that resolution correctly identifies types via explicit field, falls back to centralized config when missing, and only warns on truly unknown codes.

**Acceptance Scenarios**:
1. **Given** an item with `custom_service_type` defined, **When** `resolveServiceType` is evaluated, **Then** it returns that service type immediately.
2. **Given** an item without `custom_service_type`, **When** evaluated, **Then** it checks the centralized `subscriptionPackageItemCodes` list in `clinic-settings.ts` rather than hardcoded inline prefix substrings.
3. **Given** an unmapped item code, **When** evaluated, **Then** it logs a descriptive warning and defaults safely to `'consultation'`.
