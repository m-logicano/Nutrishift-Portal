# Implementation Plan: Dynamic ERPNext Care Packages Pricing Matrix, Multi-Duration & Checkout

**Branch**: `069-care-packages-erpnext-matrix` | **Date**: 2026-11-15 | **Spec**: [specs/069-care-packages-erpnext-matrix/spec.md](specs/069-care-packages-erpnext-matrix/spec.md)

---

## Summary

Eliminate hardcoded and incorrect package pricing from the Portal by establishing ERPNext as the Single Source of Truth (SSOT). Store the multi-duration pricing matrix (1, 3, 6, 12 months) and promotional metadata in the ERPNext `Item.page_content` JSON field on the 4 care package items (`prod_VGuLgXBRxzwktA`, `prod_VGuLgsySQx2YWO`, `prod_VGuLKzWMT9TVVE`, `prod_VGuLP2wWqCwfU4`). Implement server-side fetching via `getPortalCarePackages()` cross-validating 1-month rates with ERPNext `Item Price`. Render the multi-duration selector (`شهر واحد`, `3 شهور`, `6 شهور توفير إضافي`, `12 شهر أفضل قيمة`) matching `Nutrishift-Business-Website` with dynamic calculations for totals, strike-through original rates, discount badges, and monthly equivalents. Wire the "اشترك في الباقة" payment action to the Manual Payment Modal for EGP (InstaPay & Vodafone Cash + WhatsApp confirmation) and online checkout / WhatsApp concierge for SAR, AED, and USD.

---

## Technical Context

- **Language/Version**: TypeScript 5.x, Node.js 20+
- **Primary Dependencies**: Next.js 16 (App Router), React 19, Zod, Lucide-react
- **Storage**: ERPNext Healthcare v15 REST API (`Item` DocType with `page_content` JSON & `Item Price` DocType across `Standard Selling`, `Standard Selling SAR`, `Standard Selling AED`, `Standard Selling USD` price lists)
- **Testing**: Vitest (`pnpm test`), React Testing Library
- **Target Platform**: Responsive Web (Desktop & Mobile Arabic RTL / English LTR)
- **Constraints**:
  - Fail Loud (Never silent fallbacks; validate all external ERPNext payloads with Zod)
  - No Hardcoded Values (All rates and clinical copy originate from ERPNext and centralized dictionaries)
  - Non-Destructive External Integration (Operates over standard ERPNext `Item` and `Item Price` without modifying core DocType schemas)
  - View/Component Separation (Presentational duration tabs and package cards operate over pre-fetched props)

---

## Constitution Check

*GATE: Pre-Design and Post-Design Review*

| Principle | Compliance Assessment | Status |
|---|---|---|
| **I. Fail Loud** | Zod schemas validate ERPNext `Item` and `Item Price` responses. If an item or rate is missing or malformed, `getPortalCarePackages()` logs detailed diagnostic context and throws rather than rendering fake zero or fallback prices. | ✅ PASS |
| **II. No Hardcoded Values** | All package codes, prices, duration tiers, and currency labels originate from ERPNext master data or centralized constants in `src/config/care-pricing.ts`. | ✅ PASS |
| **III. Plan Before Act** | Documented `spec.md`, `research.md`, `data-model.md`, `contracts/`, and `plan.md` created prior to code modification. | ✅ PASS |
| **IV. Non-Destructive External Integration** | Uses the existing `page_content` JSON field on the standard `Item` DocType in ERPNext without modifying core DocType definitions or MariaDB tables. | ✅ PASS |
| **V. SOLID Architecture** | Clear separation between data retrieval (`getPortalCarePackages`), presentation (`UnifiedPortalApp`), and manual payment workflow (`ManualPaymentModal`). | ✅ PASS |
| **VI. Strict Type Safety** | Full TypeScript strictness with strict Zod parsing at the API boundary; zero `any` types. | ✅ PASS |
| **VII. Quality Gate** | Vitest unit and integration tests written to verify parsing, currency conversions, duration multipliers, and fail-loud behaviors. All must pass: `pnpm lint && pnpm type-check && pnpm test && pnpm build`. | ✅ PASS |

---

## Project Structure

### Documentation (this feature)

```text
specs/069-care-packages-erpnext-matrix/
├── spec.md              # Requirements and prioritized user stories
├── plan.md              # Architectural implementation plan (this file)
├── research.md          # Technical decisions and ERPNext SSOT rationale
├── data-model.md        # Schemas, duration multipliers, and view models
├── contracts/           # Service contracts & Zod schemas
└── quickstart.md        # End-to-end verification scenarios
```

### Source Code Changes

```text
src/
├── config/
│   └── care-pricing.ts                             # Duration multipliers & fallback config
├── lib/
│   ├── erpnext/
│   │   ├── types.ts                                # PortalCarePackage and PageContent schemas
│   │   ├── services.ts                             # getPortalCarePackages() fetcher & normalizer
│   │   └── __tests__/
│   │       └── care-packages.test.ts               # Unit & integration tests for ERPNext packages
│   └── i18n/
│       └── dictionaries.ts                         # Localized duration tabs & package copy
├── components/
│   └── portal/
│       ├── UnifiedPortalApp.tsx                    # Multi-duration pill selector & dynamic cards
│       └── ManualPaymentModal.tsx                  # Duration-aware manual payment & WhatsApp text
└── app/
    └── page.tsx                                    # Server-side fetch & pass carePackages prop
scripts/
└── maintenance/
    └── seed-erpnext-packages-pricing.ts            # One-time maintenance script to populate ERPNext page_content
```

---

## Implementation Steps

### Phase 1: Populate ERPNext Master Data (SSOT)
1. Execute a maintenance script using the ERPNext admin client to populate `Item.page_content` on the 4 care package items in ERPNext (`prod_VGuLgXBRxzwktA`, `prod_VGuLgsySQx2YWO`, `prod_VGuLKzWMT9TVVE`, `prod_VGuLP2wWqCwfU4`) with the verified multi-duration pricing matrix (1, 3, 6, 12 months) and clinical features.

### Phase 2: Domain Types & ERPNext Service Layer
1. **Types (`src/lib/erpnext/types.ts`)**:
   - Define `ERPNextItemPageContentPricingSchema`, `PortalCarePackageSchema`, and their TypeScript types.
2. **Configuration (`src/config/care-pricing.ts`)**:
   - Centralize duration definitions (`1, 3, 6, 12`), duration keys, and default badge translations.
3. **Service (`src/lib/erpnext/services.ts`)**:
   - Implement `getPortalCarePackages(lang?: 'ar' | 'en')`.
   - Query ERPNext `Item` and `Item Price` DocTypes with Next.js caching (`tags: ['doctype-item', 'doctype-item-price', 'care-packages']`, revalidate: 300).
   - Parse `page_content.pricing_matrix`, cross-check 1-month rates with ERPNext `Item Price`, and build the complete multi-duration pricing breakdown.
4. **Co-located Tests (`src/lib/erpnext/__tests__/care-packages.test.ts`)**:
   - Test parsing, discount computations, multi-currency formatting, and fail-loud validations.

### Phase 3: Server Component & UI Integration
1. **Server Page (`src/app/page.tsx`)**:
   - Call `getPortalCarePackages()` and pass `carePackages` to `<UnifiedPortalApp />`.
2. **Duration Selector UI (`src/components/portal/UnifiedPortalApp.tsx`)**:
   - Add state: `const [duration, setDuration] = useState<1 | 3 | 6 | 12>(1)`.
   - Insert the centered duration selector pill container above the packages grid with exact styles from `Nutrishift-Business-Website`.
   - Update package card price rendering:
     - Show total package price for the active duration and currency.
     - Show strike-through original rate and `خصم X%` pill when duration > 1.
     - Show `حوالي X ج.م / شهر` ochre pill when duration > 1.
3. **Payment Flow (`src/components/portal/ManualPaymentModal.tsx` & `UnifiedPortalApp.tsx`)**:
   - Update "اشترك في الباقة" button:
     - For EGP: opens `ManualPaymentModal` passing selected package, duration, and total price.
     - For SAR/AED/USD: opens WhatsApp concierge subscription link with exact duration and converted price.
   - Update `ManualPaymentModal` to support duration selection and dynamic amounts.

### Phase 4: Verification & Quality Gate
1. Run `pnpm lint` — must pass with 0 warnings.
2. Run `pnpm type-check` — must pass with 0 errors.
3. Run `pnpm test` — all test suites must pass.
4. Run `pnpm build` — Next.js build must succeed.
