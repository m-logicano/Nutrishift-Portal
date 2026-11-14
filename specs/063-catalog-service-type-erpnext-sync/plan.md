# Implementation Plan: 063-catalog-service-type-erpnext-sync

**Feature**: `063-catalog-service-type-erpnext-sync`  
**Created**: 2026-11-14  
**Status**: Ready for Implementation  
**Architecture Model**: Clean Data & Configuration Architecture (ERPNext SSOT -> Centralized Config -> Application Service)

---

## 1. System Architecture & Flow

```
┌────────────────────────────────────────────────────────┐
│                   ERPNext (SSOT)                       │
│                                                        │
│  DocType: Item                                         │
│  - custom_service_type: Select                         │
│    (consultation, follow_up, inbody_scan,              │
│     package_session, auxiliary,                        │
│     online_nutrition_program)                          │
│  - custom_duration_minutes: Int                        │
│                                                        │
│  Existing records backfilled:                          │
│  - SRV-NUTRITION-PLAN -> package_session               │
│  - new_visit -> consultation                           │
│  - 1st_revisit, 2nd_revisit -> follow_up               │
└──────────────────────────┬─────────────────────────────┘
                           │
                           │ REST GET /api/resource/Item
                           │ fields=["custom_service_type", "custom_duration_minutes", ...]
                           ▼
┌────────────────────────────────────────────────────────┐
│               Application Layer (Portal)               │
│                                                        │
│  src/modules/catalog/service.ts                        │
│  - getCatalogItems() queries custom fields directly    │
│  - resolveServiceType(doc.item_code, customType)       │
│    1. Primary: Use doc.custom_service_type             │
│    2. Fallback: Lookup against centralized config:     │
│       clinicSettings.catalogConfig.subscription...     │
│    3. Default: 'consultation' with console.warn        │
└────────────────────────────────────────────────────────┘
```

---

## 2. Technical Stack & File Changes

- **Runtime**: Node.js / TypeScript / Next.js 16
- **Validation**: Zod
- **External Integration**: Frappe / ERPNext REST API

### Files Impacted:
1. `scripts/erpnext-finance/08-setup-item-catalog-custom-fields.js` (NEW): Provisions `custom_service_type` and `custom_duration_minutes` on `Item` DocType in ERPNext, and updates existing item records.
2. `scripts/erpnext-finance/setup-all.js` (MODIFIED): Registers step 7 in master setup runner.
3. `src/modules/catalog/service.ts` (MODIFIED): Adds `custom_service_type` and `custom_duration_minutes` to `fields` query, and refactors `resolveServiceType` to remove inline magic string heuristics in favor of centralized config.
4. `test/catalog-service-type.test.ts` (MODIFIED): Updates unit tests to verify ERPNext-driven and config-driven service resolution.
