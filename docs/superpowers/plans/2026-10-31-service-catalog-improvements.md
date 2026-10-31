# Service & Package Catalog Improvements — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Harden the NutriShift service catalog and package system by fixing 9 identified architecture issues across 4 phases — reducing hardcoded data, enabling per-doctor pricing, fixing 0-EGP package records, and shortening cache TTLs to reflect a live clinic reality.

**Architecture:** All configuration that today lives in TypeScript constant sets (`ALLOWED_CLINICAL_GROUPS`, `CLINICAL_SERVICE_NAMES`, etc.) is migrated into the existing `clinic-settings` infrastructure (Redis + ERPNext Note). Per-doctor service and pricing overrides are implemented locally via a new `practitioner_service_config` structure added to `ClinicDefaults` — no new ERPNext DocTypes required for Phase 1–3. Phase 4 adds an Admin Settings UI so clinic staff can manage all this without code changes.

**Tech Stack:** Next.js 14+ (App Router), TypeScript, Zod, ERPNext REST API, Redis (`ioredis`), `unstable_cache` / `revalidateTag`, Vitest

**Spec:** `C:\Users\mahmoud\.gemini\antigravity\brain\196dc521-64cd-4cdb-9eb1-5ed4cd4ee2c0\service-package-architecture-review.md`

---

## Global Constraints

- Never edit `C:/wamp64/www/mdiprove-local` — strictly read-only reference
- All new code in TypeScript; Zod schemas for every external data boundary
- Run `npx tsc --noEmit` + `npm test` after every task; both must pass at 0 errors / 0 failures
- Use `write_file` with `Overwrite: true` for files that have `\r\n` line endings
- All user-facing copy in Arabic; all code identifiers in English
- `server-only` import at top of every server module
- Follow existing pattern: `unstable_cache` wraps ERPNext fetches; `revalidateTag` invalidates on write
- Cache key namespace: `clinic:*` for Redis, tag strings match existing `['catalog']`, `['clinic-defaults']`
- No USD pricing changes in scope — leave `standard_rate_usd` field unchanged except FX rate fix

---

## Review Focus

1. **Stale cache after settings update** — writing new catalog config must call `revalidateTag('catalog')` and purge Redis `clinic:catalog-config` key; otherwise the old hardcoded groups keep filtering. Covered in Task 1, Step 6.
2. **Partial practitioner override** — if only `custom_rate_egp` is set but not `custom_duration_minutes`, the existing `computeEffectivePrice` returns `hasOverride: true` but uses the catalog duration. The new service-assignment map must not interfere with this. Covered in Task 3, Step 2.
3. **Package with 0-EGP written to ERPNext** — `paid_amount: 0` must be replaced by omission when `is_subscription_package: true`. Covered in Task 5, Steps 3–4.
4. **Empty practitioner services list** — if `practitionerServices` for a doctor is `[]` (not configured), the booking form must show all catalog items as a safe fallback, not an empty form. Covered in Task 4, Step 5.
5. **FX rate of `0`** — if admin saves `fxRateEgpToUsd: 0`, the code must reject it (Zod `.positive()`) to prevent division-by-zero. Covered in Task 2, Step 1.

---

## Phase 1 — Quick Wins (No ERPNext changes)

### Task 1: Migrate Catalog Filter Config from Hardcoded Sets to `ClinicDefaults`

**Files:**
- Modify: `src/modules/admin/clinic-settings.ts`
- Modify: `src/modules/catalog/service.ts`
- Test: `test/catalog-service-config.test.ts` _(new)_

**Interfaces:**
- Consumes: `ClinicDefaultsSchema`, `getClinicDefaults()`, `updateClinicDefaults()` from `clinic-settings.ts`
- Produces:
  - `ClinicDefaults.catalogConfig.allowedItemGroups: string[]`
  - `ClinicDefaults.catalogConfig.excludedItemGroups: string[]`
  - `ClinicDefaults.catalogConfig.excludedItemCodePrefixes: string[]`
  - `getCatalogItems()` reads these from `getClinicDefaults()` instead of local constants

- [ ] **Step 1: Write failing tests**

```ts
// test/catalog-service-config.test.ts
import { ClinicDefaultsSchema } from '@/modules/admin/clinic-settings';
import { describe, it, expect } from 'vitest';

describe('ClinicDefaults.catalogConfig', () => {
  it('parses with default allowedItemGroups containing استشارات عامة', () => {
    const d = ClinicDefaultsSchema.parse({});
    expect(d.catalogConfig.allowedItemGroups).toContain('استشارات عامة');
  });

  it('parses with default excludedItemGroups containing Demo Item Group', () => {
    const d = ClinicDefaultsSchema.parse({});
    expect(d.catalogConfig.excludedItemGroups).toContain('Demo Item Group');
  });

  it('parses with default excludedItemCodePrefixes containing sku', () => {
    const d = ClinicDefaultsSchema.parse({});
    expect(d.catalogConfig.excludedItemCodePrefixes).toContain('sku');
  });
});
```

- [ ] **Step 2: Run to confirm FAIL**

  Run: `npx vitest run test/catalog-service-config.test.ts`
  Expected: `Cannot read properties of undefined (reading 'allowedItemGroups')`

- [ ] **Step 3: Add `catalogConfig` sub-object to `ClinicDefaultsSchema` in `clinic-settings.ts`**

  Add inside `ClinicDefaultsSchema` after `documentCategories`:
  ```ts
  catalogConfig: z.object({
    allowedItemGroups: z.array(z.string()).default([
      'استشارات عامة', 'Nutrition Services', 'Services', 'خدمات التغذية', 'استشارات التغذية',
    ]),
    excludedItemGroups: z.array(z.string()).default([
      'Demo Item Group', 'Products', 'Supplements', 'Healthcare Services',
      'المختبرات والتحاليل', 'الأشعة والتصوير', 'طب الأسنان',
      'القلب والأوعية الدموية', 'الطوارئ', 'الأطفال', 'الجلدية والتجميل',
    ]),
    excludedItemCodePrefixes: z.array(z.string()).default(['sku', 'sup-', 'ebook', 'ideal-weight', 'magical-tool']),
    subscriptionPackageItemCodes: z.array(z.string()).default([
      'prod_VGuLP2wWqCwfU4', 'prod_VGuLKzWMT9TVVE', 'prod_VGuLgsySQx2YWO', 'prod_VGuLgXBRxzwktA',
      'SRV-NUTRI-PLAN-VIP', 'SRV-NUTRI-PLAN-INT', 'SRV-NUTRI-PLAN-COMP', 'SRV-NUTRI-PLAN-BASIC', 'SRV-NUTRITION-PLAN',
    ]),
  }).default({}),
  ```

- [ ] **Step 4: Run to confirm PASS**

  Run: `npx vitest run test/catalog-service-config.test.ts`
  Expected: 3 tests pass

- [ ] **Step 5: Update `getCatalogItems()` in `service.ts` to read config dynamically**

  At the top of the `unstable_cache` async body add:
  ```ts
  const defaults = await getClinicDefaults();
  const allowedGroups  = new Set(defaults.catalogConfig.allowedItemGroups);
  const excludedGroups = new Set(defaults.catalogConfig.excludedItemGroups);
  const excludedPrefixes = defaults.catalogConfig.excludedItemCodePrefixes;
  ```
  Replace `code.startsWith('sku') || …` guard with:
  ```ts
  if (excludedPrefixes.some(p => code.startsWith(p))) return false;
  ```
  Remove top-level `const ALLOWED_CLINICAL_GROUPS` and `const EXCLUDED_ITEM_GROUPS` declarations entirely.

- [ ] **Step 6: Add cache invalidation to `updateClinicDefaults()`**

  After the `redis.set` call in `updateClinicDefaults()`, add:
  ```ts
  revalidateTag('catalog');
  await redis.del('clinic:catalog-config');
  ```
  Add `import { revalidateTag } from 'next/cache';` at the top of `clinic-settings.ts`.

- [ ] **Step 7: Type-check + full test suite**

  Run: `npx tsc --noEmit && npm test`
  Expected: 0 errors, all tests pass

- [ ] **Step 8: Commit**

  ```bash
  git add src/modules/admin/clinic-settings.ts src/modules/catalog/service.ts test/catalog-service-config.test.ts
  git commit -m "feat(catalog): migrate item group filter config from hardcoded sets to ClinicDefaults"
  ```

---

### Task 2: Reduce Cache TTLs + Move FX Rate to `ClinicDefaults`

**Files:**
- Modify: `src/modules/catalog/service.ts`
- Modify: `src/modules/admin/clinic-settings.ts`
- Test: `test/catalog-service-config.test.ts` _(extend)_

**Interfaces:**
- Consumes: `ClinicDefaults.fxRateEgpToUsd: number` (new field added here)
- Produces: `getCatalogItems()` uses `defaults.fxRateEgpToUsd` instead of hardcoded `/ 50`

- [ ] **Step 1: Add `fxRateEgpToUsd` to `ClinicDefaultsSchema` in `clinic-settings.ts`**

  ```ts
  fxRateEgpToUsd: z.number().positive().default(50),
  ```
  `.positive()` rejects `0` — guards against division-by-zero (Review Focus #5).

- [ ] **Step 2: Write + run tests (should PASS immediately after Step 1)**

```ts
// test/catalog-service-config.test.ts — append
it('rejects fxRateEgpToUsd of 0', () => {
  expect(() => ClinicDefaultsSchema.parse({ fxRateEgpToUsd: 0 })).toThrow();
});
it('defaults fxRateEgpToUsd to 50', () => {
  expect(ClinicDefaultsSchema.parse({}).fxRateEgpToUsd).toBe(50);
});
```

  Run: `npx vitest run test/catalog-service-config.test.ts` → all pass

- [ ] **Step 3: Replace magic number in `service.ts`**

  Change `Math.round(rate / 50) || 10` to:
  ```ts
  defaults.fxRateEgpToUsd > 0 ? Math.round(rate / defaults.fxRateEgpToUsd) : 0
  ```

- [ ] **Step 4: Reduce `revalidate` TTLs in `service.ts`**

  `getCatalogItems`: `revalidate: 3600` → `revalidate: 300`
  `getPractitionerOverrides`: `revalidate: 1800` → `revalidate: 60`

- [ ] **Step 5: Type-check + full suite**

  Run: `npx tsc --noEmit && npm test` → 0 errors, all pass

- [ ] **Step 6: Commit**

  ```bash
  git add src/modules/admin/clinic-settings.ts src/modules/catalog/service.ts test/catalog-service-config.test.ts
  git commit -m "feat(catalog): reduce cache TTLs to 300s/60s; move FX rate to ClinicDefaults"
  ```

---

### Task 3: Consolidate `BookAppointmentInputSchema` Field Names

**Files:**
- Modify: `src/modules/appointments/application/book-appointment.action.ts`
- Test: `test/admin-reception-booking.test.ts` _(verify existing pass)_

**Interfaces:**
- Produces: `BookAppointmentInputSchema` with single canonical fields: `catalogItemId`, `appointmentDate`, `slotStartTime` — aliases `itemId`, `date`, `startTime` removed

- [ ] **Step 1: Remove alias fields from schema**

  In `BookAppointmentInputSchema`, delete:
  ```ts
  itemId: z.string().min(1).max(140).optional(),
  date: z.string().regex(...).optional(),
  startTime: z.string().regex(...).optional(),
  ```
  Update `.refine()` calls to use only canonical names. Update destructuring in function body.

- [ ] **Step 2: Search all callers**

  Run: `Select-String -Path "C:/wamp64/www/Nutrishift-Portal/src" -Pattern "itemId:|\"date\":|startTime:" -Recurse`
  Update any caller to use `catalogItemId`, `appointmentDate`, `slotStartTime`.

- [ ] **Step 3: Type-check + full suite**

  Run: `npx tsc --noEmit && npm test` → 0 errors, all pass

- [ ] **Step 4: Commit**

  ```bash
  git add src/modules/appointments/application/book-appointment.action.ts
  git commit -m "refactor(appointments): consolidate BookAppointmentInputSchema to single canonical field names"
  ```

---

## Phase 2 — Doctor ↔ Service Assignment

### Task 4: Add Practitioner Service Map to `ClinicDefaults`

**Files:**
- Modify: `src/modules/admin/clinic-settings.ts`
- Modify: `src/components/admin/QuickBookingForm.tsx`
- Modify: `src/app/admin/appointments/page.tsx`
- Test: `test/catalog-practitioner-services.test.ts` _(new)_

**Interfaces:**
- Produces:
  - `ClinicDefaults.practitionerServices: Record<string, string[]>` — practitioner ERPNext ID → `item_code[]`. Empty array = show all (safe fallback).
  - `QuickBookingForm` prop: `practitionerServices: Record<string, string[]>`
  - `visibleItems` computed as: `practitionerServices[practitionerId]?.length ? items.filter(...)  : items`

- [ ] **Step 1: Write failing tests**

```ts
// test/catalog-practitioner-services.test.ts
import { ClinicDefaultsSchema } from '@/modules/admin/clinic-settings';
import { describe, it, expect } from 'vitest';

describe('ClinicDefaults.practitionerServices', () => {
  it('defaults to empty object', () => {
    expect(ClinicDefaultsSchema.parse({}).practitionerServices).toEqual({});
  });

  it('accepts a practitioner → item_code[] map', () => {
    const d = ClinicDefaultsSchema.parse({
      practitionerServices: { 'Mahmoud Mostafa': ['new_visit', 'vip_visit'] }
    });
    expect(d.practitionerServices['Mahmoud Mostafa']).toContain('vip_visit');
  });

  it('empty array for practitioner parses without error', () => {
    const d = ClinicDefaultsSchema.parse({ practitionerServices: { 'Mahmoud Mostafa': [] } });
    expect(d.practitionerServices['Mahmoud Mostafa']).toHaveLength(0);
  });
});
```

- [ ] **Step 2: Run to confirm FAIL** → `practitionerServices undefined`

- [ ] **Step 3: Add field to `ClinicDefaultsSchema`**

  ```ts
  practitionerServices: z.record(z.string(), z.array(z.string())).default({}),
  ```

- [ ] **Step 4: Run to confirm PASS** → 3 tests pass

- [ ] **Step 5: Update `QuickBookingForm.tsx`**

  Accept new prop `practitionerServices: Record<string, string[]>`. Compute:
  ```ts
  const allowedCodes = practitionerServices[selectedPractitionerId];
  const visibleItems = (!allowedCodes || allowedCodes.length === 0)
    ? items
    : items.filter(i => allowedCodes.includes(i.item_code));
  ```
  Use `visibleItems` in render. Pass prop from `page.tsx` via `AppointmentsDeskManager`.

- [ ] **Step 6: Type-check + full suite** → 0 errors, all pass

- [ ] **Step 7: Commit**

  ```bash
  git add src/modules/admin/clinic-settings.ts src/components/admin/QuickBookingForm.tsx \
          src/app/admin/appointments/page.tsx test/catalog-practitioner-services.test.ts
  git commit -m "feat(catalog): add practitioner→service assignment map; filter booking form by practitioner"
  ```

---

## Phase 3 — Pricing & Packages

### Task 5: Fix 0-EGP Package Records — `is_subscription_package` Flag

**Files:**
- Modify: `src/modules/catalog/types.ts`
- Modify: `src/modules/catalog/service.ts`
- Modify: `src/modules/appointments/application/book-appointment.action.ts`
- Test: `test/catalog-package-pricing.test.ts` _(new)_

**Interfaces:**
- Produces:
  - `CatalogItem.is_subscription_package: boolean` (default `false`)
  - `getCatalogItems()` sets `true` for codes in `defaults.catalogConfig.subscriptionPackageItemCodes`
  - `bookAppointment()`: omits `paid_amount` field from ERPNext POST when `item.is_subscription_package === true`

- [ ] **Step 1: Write failing tests**

```ts
// test/catalog-package-pricing.test.ts
import { CatalogItemSchema } from '@/modules/catalog/types';
import { describe, it, expect } from 'vitest';

describe('CatalogItem.is_subscription_package', () => {
  const base = {
    id: 'new_visit', item_code: 'new_visit', item_name: 'كشف',
    item_group: 'استشارات عامة', standard_rate_egp: 200, standard_rate_usd: 4,
    duration_minutes: 30, is_active: true, service_type: 'consultation' as const,
  };

  it('defaults to false', () => {
    expect(CatalogItemSchema.parse(base).is_subscription_package).toBe(false);
  });

  it('accepts true for package items', () => {
    expect(CatalogItemSchema.parse({ ...base, is_subscription_package: true }).is_subscription_package).toBe(true);
  });
});
```

- [ ] **Step 2: Run to confirm FAIL** → `Unrecognized key 'is_subscription_package'`

- [ ] **Step 3: Add field to `CatalogItemSchema` in `types.ts`**

  ```ts
  is_subscription_package: z.boolean().default(false),
  ```

- [ ] **Step 4: Populate the field in `service.ts` mapping block**

  ```ts
  is_subscription_package: defaults.catalogConfig.subscriptionPackageItemCodes.includes(doc.item_code),
  ```

- [ ] **Step 5: Guard `paid_amount` in `book-appointment.action.ts`**

  Replace `paid_amount: snapshot.applied_amount,` with:
  ```ts
  ...(item.is_subscription_package ? {} : { paid_amount: snapshot.applied_amount }),
  ```

- [ ] **Step 6: Run tests to confirm PASS** → 2 tests pass

- [ ] **Step 7: Type-check + full suite** → 0 errors, all pass

- [ ] **Step 8: Commit**

  ```bash
  git add src/modules/catalog/types.ts src/modules/catalog/service.ts \
          src/modules/appointments/application/book-appointment.action.ts \
          test/catalog-package-pricing.test.ts
  git commit -m "feat(catalog): add is_subscription_package; omit paid_amount for subscription bookings"
  ```

---

### Task 6: Local Practitioner Pricing Override Layer

**Files:**
- Modify: `src/modules/admin/clinic-settings.ts`
- Modify: `src/modules/catalog/service.ts`
- Modify: `src/modules/appointments/application/book-appointment.action.ts`
- Test: `test/catalog-practitioner-overrides.test.ts` _(new)_

**Interfaces:**
- Produces:
  - `ClinicDefaults.practitionerPricing: Record<string, Record<string, { rateEgp?: number; durationMinutes?: number }>>`
  - `export function getLocalPractitionerOverride(practitionerId: string, itemCode: string, defaults: ClinicDefaults): PractitionerOverride | undefined` in `service.ts`
  - `bookAppointment()` calls this first; falls through to ERPNext DocType only if result is `undefined`

- [ ] **Step 1: Write failing tests**

```ts
// test/catalog-practitioner-overrides.test.ts
import { getLocalPractitionerOverride } from '@/modules/catalog/service';
import { ClinicDefaultsSchema } from '@/modules/admin/clinic-settings';
import { describe, it, expect } from 'vitest';

describe('getLocalPractitionerOverride', () => {
  it('returns undefined when practitionerPricing is empty', () => {
    const defaults = ClinicDefaultsSchema.parse({});
    expect(getLocalPractitionerOverride('Mahmoud Mostafa', 'vip_visit', defaults)).toBeUndefined();
  });

  it('returns override when practitioner + item_code match', () => {
    const defaults = ClinicDefaultsSchema.parse({
      practitionerPricing: { 'Mahmoud Mostafa': { vip_visit: { rateEgp: 800, durationMinutes: 60 } } }
    });
    const r = getLocalPractitionerOverride('Mahmoud Mostafa', 'vip_visit', defaults);
    expect(r?.custom_rate_egp).toBe(800);
    expect(r?.custom_duration_minutes).toBe(60);
  });

  it('returns undefined for a different practitioner', () => {
    const defaults = ClinicDefaultsSchema.parse({
      practitionerPricing: { 'Mahmoud Mostafa': { vip_visit: { rateEgp: 800 } } }
    });
    expect(getLocalPractitionerOverride('Dr. Nada Ahmed', 'vip_visit', defaults)).toBeUndefined();
  });
});
```

- [ ] **Step 2: Run to confirm FAIL** → `getLocalPractitionerOverride is not a function`

- [ ] **Step 3: Add `practitionerPricing` to `ClinicDefaultsSchema`**

  ```ts
  practitionerPricing: z.record(z.string(), z.record(z.string(), z.object({
    rateEgp: z.number().nonnegative().optional(),
    durationMinutes: z.number().int().positive().optional(),
  }))).default({}),
  ```

- [ ] **Step 4: Implement and export `getLocalPractitionerOverride()` in `service.ts`**

  Signature: `export function getLocalPractitionerOverride(practitionerId, itemCode, defaults): PractitionerOverride | undefined`

  Body: look up `defaults.practitionerPricing[practitionerId]?.[itemCode]`. If found, return `PractitionerOverrideSchema.parse({ id: \`local-${practitionerId}-${itemCode}\`, practitioner_id: practitionerId, item_id: itemCode, custom_rate_egp: entry.rateEgp, custom_duration_minutes: entry.durationMinutes })`. Return `undefined` if not found.

- [ ] **Step 5: Wire into `book-appointment.action.ts`**

  After resolving `item`, before existing override try/catch:
  ```ts
  const defaults = await getClinicDefaults();
  let override: PractitionerOverride | undefined =
    getLocalPractitionerOverride(input.practitionerId, item.item_code, defaults);

  if (!override) {
    try {
      const overrides = await getPractitionerOverrides(input.practitionerId);
      override = overrides.find((o) => o.item_id === item.id);
    } catch { /* ERPNext DocType not yet installed */ }
  }
  ```

- [ ] **Step 6: Run tests to confirm PASS** → 3 tests pass

- [ ] **Step 7: Type-check + full suite** → 0 errors, all pass

- [ ] **Step 8: Commit**

  ```bash
  git add src/modules/admin/clinic-settings.ts src/modules/catalog/service.ts \
          src/modules/appointments/application/book-appointment.action.ts \
          test/catalog-practitioner-overrides.test.ts
  git commit -m "feat(catalog): add local practitioner pricing override layer; checked before ERPNext DocType"
  ```

---

## Phase 4 — Service Type Hardening + Admin UI

### Task 7: Extract `resolveServiceType()` with Dev Warning

**Files:**
- Modify: `src/modules/catalog/service.ts`
- Test: `test/catalog-service-type.test.ts` _(new)_

**Interfaces:**
- Produces: `export function resolveServiceType(itemCode: string, customServiceType: string | null | undefined): CatalogItem['service_type']` — emits `console.warn` when falling back to `'consultation'` for an unrecognized code (suppressible via `process.env.SUPPRESS_CATALOG_WARNINGS=1`)

- [ ] **Step 1: Write failing tests**

```ts
// test/catalog-service-type.test.ts
import { resolveServiceType } from '@/modules/catalog/service';
import { describe, it, expect, vi } from 'vitest';

describe('resolveServiceType', () => {
  it('returns custom_service_type when set', () => {
    expect(resolveServiceType('anything', 'follow_up')).toBe('follow_up');
  });
  it('infers follow_up from item_code containing revisit', () => {
    expect(resolveServiceType('1st_revisit', null)).toBe('follow_up');
  });
  it('infers package_session for prod_ codes', () => {
    expect(resolveServiceType('prod_VGuLP2wWqCwfU4', null)).toBe('package_session');
  });
  it('defaults to consultation and emits console.warn for unknown code', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect(resolveServiceType('unknown-item-xyz', null)).toBe('consultation');
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('unknown-item-xyz'));
    warn.mockRestore();
  });
});
```

- [ ] **Step 2: Run to confirm FAIL** → `resolveServiceType is not a function`

- [ ] **Step 3: Extract and export `resolveServiceType()` in `service.ts`**

  Move existing inline if/else chain into named export function. Add `console.warn` call in the final default branch when no condition matched and `!process.env.SUPPRESS_CATALOG_WARNINGS`. Replace inline usage with `resolveServiceType(doc.item_code, doc.custom_service_type ?? null)`.

- [ ] **Step 4: Run to confirm PASS** → 4 tests pass

- [ ] **Step 5: Type-check + full suite** → 0 errors, all pass

- [ ] **Step 6: Commit**

  ```bash
  git add src/modules/catalog/service.ts test/catalog-service-type.test.ts
  git commit -m "refactor(catalog): extract resolveServiceType(); emit console.warn on unknown code fallback"
  ```

---

### Task 8: Admin Settings UI — Catalog Config + Practitioner Panels

**Files:**
- Create: `src/components/admin/settings/CatalogConfigPanel.tsx`
- Create: `src/components/admin/settings/PractitionerServicesPanel.tsx`
- Create: `src/components/admin/settings/PractitionerPricingPanel.tsx`
- Modify: `src/app/admin/settings/page.tsx`
- Modify: `src/actions/admin.ts`
- Test: `test/admin-settings-catalog.test.ts` _(new)_

**Interfaces:**
- Consumes: `getClinicDefaults()`, `getCatalogItems()` from server page fetch
- Produces:
  - `updateCatalogConfigAction(data: Pick<ClinicDefaults['catalogConfig'], 'allowedItemGroups' | 'excludedItemGroups' | 'subscriptionPackageItemCodes'>): Promise<void>`
  - `updatePractitionerServicesAction(data: Record<string, string[]>): Promise<void>`
  - `updatePractitionerPricingAction(data: ClinicDefaults['practitionerPricing']): Promise<void>`

- [ ] **Step 1: Write failing test for server actions**

```ts
// test/admin-settings-catalog.test.ts
import { describe, it, expect, vi } from 'vitest';

vi.mock('@/modules/admin/clinic-settings', () => ({
  updateClinicDefaults: vi.fn().mockResolvedValue({}),
  getClinicDefaults: vi.fn().mockResolvedValue({
    catalogConfig: { allowedItemGroups: [], excludedItemGroups: [], subscriptionPackageItemCodes: [] },
    practitionerServices: {}, practitionerPricing: {},
  }),
}));

describe('updateCatalogConfigAction', () => {
  it('calls updateClinicDefaults with catalogConfig partial', async () => {
    const { updateCatalogConfigAction } = await import('@/actions/admin');
    const { updateClinicDefaults } = await import('@/modules/admin/clinic-settings');
    await updateCatalogConfigAction({ allowedItemGroups: ['A'], excludedItemGroups: [], subscriptionPackageItemCodes: [] });
    expect(updateClinicDefaults).toHaveBeenCalledWith(
      expect.objectContaining({ catalogConfig: expect.objectContaining({ allowedItemGroups: ['A'] }) }),
      expect.any(Object)
    );
  });
});
```

- [ ] **Step 2: Run to confirm FAIL** → `updateCatalogConfigAction is not a function`

- [ ] **Step 3: Add three server actions to `src/actions/admin.ts`**

  Each: `'use server'`, Zod parse input, call `updateClinicDefaults({ [section]: validated }, { email: 'admin', role: 'admin' })`, return `void`.

- [ ] **Step 4: Build `CatalogConfigPanel.tsx`**

  `<form>` with `<textarea>` for allowed groups (one per line), excluded groups, subscription codes. Submit → `updateCatalogConfigAction`. Props: `defaultValues: ClinicDefaults['catalogConfig']`.

- [ ] **Step 5: Build `PractitionerServicesPanel.tsx`**

  For each practitioner in `defaults.activePractitioners`: a labeled `<textarea>` pre-filled with their `item_code[]` (one per line). Submit → `updatePractitionerServicesAction`.

- [ ] **Step 6: Build `PractitionerPricingPanel.tsx`**

  For each active practitioner: a table with one row per catalog item, columns `rateEgp` (number input) and `durationMinutes` (number input). Empty = use catalog default. Submit → `updatePractitionerPricingAction`.

- [ ] **Step 7: Update `src/app/admin/settings/page.tsx`**

  Fetch `defaults` + `items` server-side. Render three panels after existing settings sections.

- [ ] **Step 8: Run test to confirm PASS** → 1 test passes

- [ ] **Step 9: Type-check + full suite** → 0 errors, all pass

- [ ] **Step 10: Commit**

  ```bash
  git add src/components/admin/settings/ src/app/admin/settings/page.tsx \
          src/actions/admin.ts test/admin-settings-catalog.test.ts
  git commit -m "feat(admin): Catalog Config, Practitioner Services, and Practitioner Pricing settings panels"
  ```

---

## Final Verification

- [ ] `npx tsc --noEmit` — 0 errors
- [ ] `npm test` — all tests pass (baseline 127 + ~18 new = ~145)
- [ ] Dev server smoke test:
  - `/admin/appointments` — booking form shows only practitioner's assigned services; package items don't show a price
  - `/admin/settings` — three new panels visible with current values populated
  - Change `fxRateEgpToUsd` and verify catalog reflects new USD rates
  - Book a subscription package — verify no `paid_amount` written in ERPNext
- [ ] `git commit -m "chore: all catalog architecture improvements verified"`

---

## Task Dependency Graph

```mermaid
flowchart LR
  T1["Task 1\nCatalog filter config\nto ClinicDefaults"]
  T2["Task 2\nCache TTLs + FX rate"]
  T3["Task 3\nSchema field names"]
  T4["Task 4\nPractitioner\nservice map"]
  T5["Task 5\nPackage 0-EGP fix"]
  T6["Task 6\nPractitioner\npricing overrides"]
  T7["Task 7\nService type\nhardening"]
  T8["Task 8\nAdmin Settings UI"]

  T1 --> T4
  T1 --> T5
  T1 --> T6
  T1 --> T8
  T2 --> T8
  T4 --> T8
  T5 --> T8
  T6 --> T8
  T7 --> T8
  T3 -.->|independent| T1
```

Tasks **1, 2, 3** are independent and can be worked **in parallel**.
Tasks **4–7** each depend on Task 1 only (share no state changes with each other → also parallelizable).
Task **8** depends on all prior tasks.
