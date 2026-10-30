# Dynamic Purchased Library & ERPNext Store Integration Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Transform the hardcoded "كتبي وأدلتي المقتناة" (Purchased Library) and the Digital Store catalog into a secure, dynamic data flow powered by ERPNext items and customer sales invoices.

**Architecture:** ERPNext `Item` records under item group `Products` serve as digital products with localized assets. Customer invoices (`Sales Invoice`) and line items (`Sales Invoice Item`) identify purchased books. Public catalog DTOs strictly strip sensitive download URLs, while a dedicated authenticated API route (`/api/portal/library/[itemCode]/access`) verifies ownership and delivers the personalized localized variant (by country and sex).

**Tech Stack:** Next.js 16 (App Router, Server Components, Route Handlers), TypeScript, Zod, Vitest, ERPNext REST API.

**Spec:** [`docs/superpowers/specs/2026-10-29-erpnext-ghost-dynamic-content-design.md`](file:///c:/wamp64/www/Nutrishift-Portal/docs/superpowers/specs/2026-10-29-erpnext-ghost-dynamic-content-design.md)

## Global Constraints

- Never expose raw `digital_file_url` or storage links in public client bundles or catalog DTOs.
- Parameterized ERPNext REST filters only; no unencoded strings in API queries.
- Strict Zod validation on all incoming Frappe / ERPNext payloads.
- Next.js 16 cache tags (`tags: ['doctype-item', 'customer-${customerId}']`) with on-demand revalidation.
- Support localized variants (Egyptian, Saudi/GCC, Fusha, English) with fallback to `{slug}-baseVersion.html`.

## Review Focus

1. Customer with zero invoices: displays pleasant empty state banner without error.
2. Direct URL manipulation: unauthenticated or unauthorized users accessing `/api/portal/library/[itemCode]/access` receive `401` or `403`.
3. Refunded invoice: items on refunded invoices (with matching Credit Note) do not grant library access.
4. VIP / package subscription: customers with an active VIP subscription automatically unlock all guides.
5. Catalog deduplication: purchased items are excluded from the store catalog below to prevent duplicate purchases.

---

### Task 1: Data Contracts & Zod Schemas

**Files:**
- Modify: `src/lib/erpnext/types.ts`
- Test: `test/store-products-schema.test.ts`

**Interfaces:**
- Produces:
  - `StoreProductItemSchema` / `StoreProductItem`: Raw ERPNext Item representation.
  - `PublicStoreProductSchema` / `PublicStoreProduct`: Client-safe catalog item (no digital URLs).
  - `PurchasedDigitalProductSchema` / `PurchasedDigitalProduct`: Purchased item model with access metadata.

- [ ] **Step 1: Write the failing test**
Create `test/store-products-schema.test.ts` to validate parsing of ERPNext digital product items, stripping of private URLs for public store products, and creation of purchased digital product models.

- [ ] **Step 2: Run test to verify it fails**
Run: `npx vitest run test/store-products-schema.test.ts`
Expected: FAIL (modules/types not found or unexported).

- [ ] **Step 3: Implement schemas in `src/lib/erpnext/types.ts`**
Add:
- `StoreProductItemSchema` (fields: `name`, `item_code`, `item_name`, `item_group`, `marketing_title_ar`, `marketing_subtitle_ar`, `highlights_ar`, `description`, `cover_image_url`, `digital_file_url`, `digital_files`, `item_slug`, `standard_rate_egp`, `standard_rate_sar`, `standard_rate_usd`).
- `PublicStoreProductSchema` (derived, strictly omits `digital_file_url` and `digital_files`).
- `PurchasedDigitalProductSchema` (includes `itemCode`, `titleAr`, `subtitleAr`, `coverImageUrl`, `itemSlug`, `purchaseDate`, `accessType`).

- [ ] **Step 4: Run test to verify it passes**
Run: `npx vitest run test/store-products-schema.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**
```bash
git add src/lib/erpnext/types.ts test/store-products-schema.test.ts
git commit -m "feat(catalog): add Zod schemas for ERPNext digital products and safe library models"
```

---

### Task 2: ERPNext Service Layer (`getStoreProducts` & `getCustomerPurchasedItems`)

**Files:**
- Modify: `src/lib/erpnext/services.ts`
- Test: `test/customer-purchased-products.test.ts`

**Interfaces:**
- Consumes: `erpnext.get` from `src/lib/erpnext/client.ts`, schemas from `src/lib/erpnext/types.ts`.
- Produces:
  - `getStoreProducts(): Promise<PublicStoreProduct[]>`
  - `getCustomerPurchasedItems(customerId: string, subscriptionTier?: string): Promise<PurchasedDigitalProduct[]>`

- [ ] **Step 1: Write the failing test**
Create `test/customer-purchased-products.test.ts` mocking `erpnext.get` to test:
1. `getStoreProducts()` fetching products with `item_group = 'Products'`.
2. `getCustomerPurchasedItems()` retrieving customer's `Sales Invoice` records, querying `Sales Invoice Item` child tables, and matching items.
3. Automatically granting all digital products when `subscriptionTier === 'vip'`.

- [ ] **Step 2: Run test to verify it fails**
Run: `npx vitest run test/customer-purchased-products.test.ts`
Expected: FAIL (`getStoreProducts` or `getCustomerPurchasedItems` not defined).

- [ ] **Step 3: Implement service functions in `src/lib/erpnext/services.ts`**
1. Add `getStoreProducts`:
   - Query `/api/resource/Item?filters=[["item_group","=","Products"],["disabled","=",0]]&...`.
   - Map each item to `PublicStoreProduct` stripping private files.
   - Cache with `{ tags: ['doctype-item'], revalidate: 300 }`.
2. Add `getCustomerPurchasedItems`:
   - If `subscriptionTier === 'vip'`, return all digital products as unlocked.
   - Query `/api/resource/Sales Invoice?filters=[["customer","=","${customerId}"],["docstatus","=",1]]...`.
   - If invoices exist, batch query `/api/resource/Sales Invoice Item?filters=[["parent","in",[...invoiceNames]],["docstatus","=",1]]&fields=["parent","item_code","item_name"]`.
   - Match purchased `item_code` entries against store items and return `PurchasedDigitalProduct[]`.
   - Cache with `{ tags: [\`customer-${customerId}\`, 'doctype-sales_invoice'], revalidate: 300 }`.

- [ ] **Step 4: Run test to verify it passes**
Run: `npx vitest run test/customer-purchased-products.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**
```bash
git add src/lib/erpnext/services.ts test/customer-purchased-products.test.ts
git commit -m "feat(services): implement getStoreProducts and getCustomerPurchasedItems in erpnext services"
```

---

### Task 3: Secure Digital Product Access Route Handler

**Files:**
- Create: `src/app/api/portal/library/[itemCode]/access/route.ts`
- Test: `test/library-access-route.test.ts`

**Interfaces:**
- Consumes: `auth()` from `@/auth`, `getCustomerPurchasedItems` and `getPatientProfile` from `@/lib/erpnext/services`.
- Produces: `GET /api/portal/library/[itemCode]/access?action=view|download`

- [ ] **Step 1: Write the failing test**
Create `test/library-access-route.test.ts` verifying:
1. Returns `401 Unauthorized` if session is missing.
2. Returns `403 Forbidden` if user has not purchased the requested `itemCode`.
3. Returns `200` with the personalized variant URL or file stream when access is verified.

- [ ] **Step 2: Run test to verify it fails**
Run: `npx vitest run test/library-access-route.test.ts`
Expected: FAIL (route does not exist).

- [ ] **Step 3: Implement Route Handler in `src/app/api/portal/library/[itemCode]/access/route.ts`**
1. Extract session: get `patientId` and resolve `customerId` via `getPatientProfile`.
2. Verify customer owns `itemCode` via `getCustomerPurchasedItems`.
3. Inspect user's `sex` and `country` to select the best matching variant (e.g., Egyptian male/female, Saudi male/female, or baseVersion).
4. For `action === 'download'`, set `Content-Disposition: attachment; filename="..."`.
5. For `action === 'view'`, redirect to secure reader or signed file URL.

- [ ] **Step 4: Run test to verify it passes**
Run: `npx vitest run test/library-access-route.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**
```bash
git add src/app/api/portal/library/[itemCode]/access/route.ts test/library-access-route.test.ts
git commit -m "feat(api): secure library access route handler with variant and authorization checks"
```

---

### Task 4: Server Component Orchestration in `HomePage`

**Files:**
- Modify: `src/app/page.tsx`
- Test: `test/home-page-library-flow.test.ts`

**Interfaces:**
- Consumes: `getStoreProducts`, `getCustomerPurchasedItems` from `@/lib/erpnext/services`.
- Passes to: `<UnifiedPortalApp purchasedProducts={...} storeProducts={...} />`.

- [ ] **Step 1: Write integration test**
Verify in `test/home-page-library-flow.test.ts` that `HomePage` fetches products, splits into purchased and unpurchased, and passes them to `UnifiedPortalApp`.

- [ ] **Step 2: Run test to verify it fails**
Run: `npx vitest run test/home-page-library-flow.test.ts`
Expected: FAIL.

- [ ] **Step 3: Update `src/app/page.tsx`**
- In `HomePage()`, add parallel fetch for `getStoreProducts()`.
- If `patientProfile?.customer`, call `getCustomerPurchasedItems(patientProfile.customer, patientProfile.custom_subscription_tier)`.
- Filter available store products: exclude products whose `item_code` or `name` is in `purchasedProducts`.
- Pass `purchasedProducts` and `availableStoreProducts` as props to `UnifiedPortalApp`.

- [ ] **Step 4: Run test to verify it passes**
Run: `npx vitest run test/home-page-library-flow.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**
```bash
git add src/app/page.tsx test/home-page-library-flow.test.ts
git commit -m "feat(page): pass dynamic purchased and available products to UnifiedPortalApp"
```

---

### Task 5: Dynamic UI Rendering in `UnifiedPortalApp`

**Files:**
- Modify: `src/components/portal/UnifiedPortalApp.tsx`
- Modify: `src/lib/i18n/dictionaries.ts`
- Test: `test/unified-portal-library-ui.test.ts`

**Interfaces:**
- Consumes: `purchasedProducts: PurchasedDigitalProduct[]` and `storeProducts: PublicStoreProduct[]`.

- [ ] **Step 1: Write UI component test**
Verify:
1. Renders empty state banner with CTA when `purchasedProducts` is empty.
2. Renders dynamic product cards with "فتح الدليل الرقمي 📖" and "تحميل 📥" linking to `/api/portal/library/[itemCode]/access` when items exist.
3. Renders store catalog items with live pricing and purchase links.

- [ ] **Step 2: Run test to verify it fails**
Run: `npx vitest run test/unified-portal-library-ui.test.ts`
Expected: FAIL.

- [ ] **Step 3: Update `src/components/portal/UnifiedPortalApp.tsx` & dictionary**
1. Add dictionary keys in `dictionaries.ts` for empty library state (`emptyLibraryTitle`, `emptyLibraryDesc`, `browseStoreBtn`, `downloadOfflineBtn`).
2. Update `UnifiedPortalAppProps` to accept `purchasedProducts` and `storeProducts`.
3. In `#tab-products`:
   - Replace static card with `.map()` over `purchasedProducts`.
   - Add empty state container if `purchasedProducts.length === 0`.
   - Update buttons to trigger `/api/portal/library/${item.itemCode}/access?action=view` and `action=download`.
   - Render `storeProducts` in `store-catalog-section` using dynamic items and currency-aware pricing.

- [ ] **Step 4: Run test to verify it passes**
Run: `npx vitest run test/unified-portal-library-ui.test.ts`
Expected: PASS.

- [ ] **Step 5: Run full test suite & Typecheck**
Run: `npx vitest run` and `npm run build` (or `npx tsc --noEmit`) to verify zero regressions.

- [ ] **Step 6: Commit**
```bash
git add src/components/portal/UnifiedPortalApp.tsx src/lib/i18n/dictionaries.ts test/unified-portal-library-ui.test.ts
git commit -m "feat(portal): render dynamic purchased library with secure access actions and responsive empty state"
```
