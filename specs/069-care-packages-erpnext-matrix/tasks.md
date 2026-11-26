# Tasks: Dynamic ERPNext Care Packages Pricing Matrix, Multi-Duration & Checkout

**Branch**: `069-care-packages-erpnext-matrix`  
**Input**: Design documents from `/specs/069-care-packages-erpnext-matrix/`  
**Prerequisites**: plan.md (required), spec.md (required), research.md, data-model.md, contracts/

---

## Phase 1: Setup & Foundational (Shared Infrastructure)

**Purpose**: Establish ERPNext master data as SSOT and define domain types

- [x] T001 Execute maintenance script to populate ERPNext `Item.page_content` on the 4 care package items (`prod_VGuLgXBRxzwktA`, `prod_VGuLgsySQx2YWO`, `prod_VGuLKzWMT9TVVE`, `prod_VGuLP2wWqCwfU4`) with the multi-duration pricing matrix (1, 3, 6, 12 months) and clinical features
- [x] T002 Define `DurationPricingRateSchema`, `ERPNextItemPageContentPricingSchema`, `PortalCarePackageSchema`, and types in `src/lib/erpnext/types.ts`
- [x] T003 [P] Centralize duration definitions (`1, 3, 6, 12`), duration keys, and default badge translations in `src/config/care-pricing.ts`

**Checkpoint**: Foundation ready — ERPNext has live SSOT data and domain types are strictly defined.

---

## Phase 2: User Story 1 - Dynamic ERPNext Packages Master Data & SSOT (Priority: P1) 🎯 MVP

**Goal**: Fetch and normalize care packages dynamically from ERPNext without hardcoded prices or fake IDs

- [x] T004 [US1] Write unit and integration tests in `src/lib/erpnext/__tests__/care-packages.test.ts` verifying ERPNext item & price list fetching, rate normalization, multi-currency formatting, and fail-loud validations
- [x] T005 [US1] Implement `getPortalCarePackages(lang?: 'ar' | 'en')` in `src/lib/erpnext/services.ts` fetching `Item` with `page_content` and cross-validating 1-month rates with ERPNext `Item Price` using Next.js caching (`tags: ['doctype-item', 'doctype-item-price', 'care-packages']`, revalidate: 300)
- [x] T006 [US1] Update `src/app/page.tsx` to fetch `getPortalCarePackages()` on the server side and pass `carePackages` prop to `<UnifiedPortalApp />`

**Checkpoint**: User Story 1 functional — Server loads verified ERPNext packages and passes them to portal client.

---

## Phase 3: User Story 2 & 3 - Multi-Duration Selector & Multi-Currency Dynamic Display (Priority: P1)

**Goal**: Render duration selector (`1`, `3`, `6`, `12` months) with savings badges and dynamic multi-currency display matching Nutrishift-Business-Website

- [x] T007 [P] [US2] Update `src/lib/i18n/dictionaries.ts` to localize duration tabs (`شهر واحد`, `3 شهور`, `6 شهور`, `12 شهر`), duration savings badges (`توفير إضافي`, `أفضل قيمة`), and clinical package descriptions across Arabic and English
- [x] T008 [US2] Update `src/components/portal/UnifiedPortalApp.tsx`:
  - Add state `duration: 1 | 3 | 6 | 12`
  - Render duration selector pill bar matching `Nutrishift-Business-Website` design above package cards
  - Render dynamic total prices, strike-through baseline prices, discount percentage pills, and monthly equivalent pills based on the active duration and currency
  - Eliminate hardcoded `packagesList` and fake `pkg1`-`pkg4` IDs

**Checkpoint**: User Stories 1, 2, and 3 functional — Patients can switch durations and currencies with instant dynamic recalculations.

---

## Phase 4: User Story 4 - Unified Checkout & Payment Flow (Priority: P2)

**Goal**: Wire "اشترك في الباقة" to Manual Payment Modal for EGP and WhatsApp / Stripe for SAR, AED, USD

- [x] T009 [US4] Update `src/components/portal/ManualPaymentModal.tsx` to accept dynamic package selection, duration (1, 3, 6, 12), and exact ERPNext total price. Add direct "تأكيد عبر واتساب" button with pre-filled receipt details
- [x] T010 [US4] Wire the "اشترك في الباقة" button in `UnifiedPortalApp.tsx`:
  - For `EGP`: opens `ManualPaymentModal` pre-populated with package, duration, and EGP price
  - For `SAR / AED / USD`: opens WhatsApp concierge booking / online checkout pre-filled with package, duration, and converted currency price

**Checkpoint**: Complete end-to-end checkout flow functional across all currencies and payment methods.

---

## Phase 5: Polish & Quality Gate

**Purpose**: End-to-end verification and compliance check

- [x] T011 Run quickstart verification scenarios in `specs/069-care-packages-erpnext-matrix/quickstart.md`
- [x] T012 Run full verification gate: `pnpm lint && pnpm type-check && pnpm test && pnpm build`
