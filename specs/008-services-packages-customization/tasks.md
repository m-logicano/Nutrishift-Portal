# Tasks: Services, Bundled Packages, and Doctor Customizations

**Feature Branch**: `008-services-packages-customization`  
**Input**: Design documents from `specs/008-services-packages-customization/`  
**Spec**: [spec.md](spec.md) | **Plan**: [plan.md](plan.md) | **Data Model**: [data-model.md](data-model.md)

---

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no shared state)
- **[US]**: Which user scenario from spec.md this task belongs to
- **No label**: Setup or foundational — must complete before any story work

---

## Phase 1: Setup — Scaffold Directories & Shared Constants

**Purpose**: Create the directory skeleton and shared error/config types that every subsequent phase depends on.

- [X] T001 Create directory `src/modules/catalog/domain/`, `src/modules/catalog/infrastructure/`, `src/components/admin/catalog/views/`, `src/app/admin/catalog/services/`, `src/app/admin/catalog/packages/`, `src/app/admin/catalog/practitioners/` (all empty — directories only)
- [X] T002 Add typed error class `CatalogError` and `PackageEntitlementError` to `src/lib/errors.ts` — extend existing `ServiceConfigurationError` pattern already in that file
- [X] T003 [P] Add catalog cache tag constants `CATALOG_CACHE_TAGS = { services: 'catalog', packages: 'catalog-packages', overrides: 'catalog-overrides', defaults: 'clinic-defaults' }` to `src/config/cache-tags.ts` (create file if it does not exist)

---

## Phase 2: Foundational — Domain Types, Calculator Engine, ClinicDefaults Schema

**Purpose**: Pure domain logic that every user scenario and UI layer depends on. Nothing in Phase 3+ can compile without these.

> ⚠️ CRITICAL: No user story implementation can begin until this phase is complete.

- [X] T004 Create `src/modules/catalog/domain/catalog.types.ts` — export Zod schemas and TypeScript types exactly as specified in data-model.md §2: `ServiceTypeEnum`, `CatalogServiceSchema` (fields: `id: string.min(1)`, `item_code: string.min(1)`, `item_name: string.min(1)`, `item_group: string.default('Services')`, `description?: string`, `service_type: ServiceTypeEnum`, `standard_rate_egp: number.nonnegative()`, `standard_rate_usd: number.nonnegative().default(0)`, `duration_minutes: number.int().min(0).default(30)`, `is_active: boolean.default(true)`, `requires_practitioner: boolean.default(true)`, `is_billable: boolean.default(true)`), `CompositePackageItemSchema`, `CompositePackageSchema`, `DoctorServiceOverrideSchema`, `DoctorPackageOverrideSchema`, `DoctorCustomizationSchema`, `AppointmentServiceLineSchema`, `MultiServicePriceSnapshotSchema`, `PatientPackageEntitlementSchema`

- [X] T005 Create `src/modules/catalog/domain/multi-service-calculator.ts` — export 3 pure functions: (1) `calculateMultiServiceDuration(lines: AppointmentServiceLine[]): number` — returns `sum(line.unit_duration_minutes * line.quantity)` where 0-min lines contribute 0 (never throw on 0 — only throw if any `unit_duration_minutes` is negative); (2) `resolveEffectiveServiceRate(service: CatalogService, override: DoctorCustomization['service_overrides'][string] | undefined, currency: 'EGP'|'USD'): number` — checks override first, then catalog rate, throws `CatalogError` if result is undefined; (3) `generateMultiServicePriceSnapshot(params: { practitionerId: string; appointmentDate: string; slotStartTime: string; lines: AppointmentServiceLine[]; currency: 'EGP'|'USD'; packageSubscriptionId?: string }): MultiServicePriceSnapshot`

- [X] T006 Create `src/modules/catalog/domain/package-pricing-engine.ts` — export 2 pure functions: (1) `calculateCompositePackagePrice(pkg: CompositePackage, services: CatalogService[]): { baseValueEgp: number; finalPriceEgp: number }` — base = sum of (item.quantity × matched service rate); if `pricing_mode === 'discount_percentage'` apply discount, if `'fixed'` use `package_rate_egp` directly; throw `CatalogError` if a package item's `service_id` is not found in `services`; (2) `verifyAndDecrementEntitlement(entitlement: PatientPackageEntitlement, lines: AppointmentServiceLine[], appointmentDate: string): PatientPackageEntitlement` — validates `status === 'active'` and `expires_at >= appointmentDate`, then for each line asserts `remaining_quotas[service_id] >= quantity` (throw `PackageEntitlementError` if not), returns updated entitlement with decremented quotas and status updated to `'exhausted'` if all quotas reach 0

- [X] T007 Expand `src/modules/admin/clinic-settings.ts` — add `compositePackages` field (type: `z.record(z.string(), CompositePackageSchema).default({})`) and `practitionerCustomizations` field (type: `z.record(z.string(), DoctorCustomizationSchema).default({})`) to `ClinicDefaultsSchema`; import new schemas from `../catalog/domain/catalog.types`; keep all existing fields and defaults unchanged

- [X] T008 Write unit tests `test/modules/catalog/multi-service-calculator.test.ts` — test cases: (1) duration sum with positive durations; (2) 0-min auxiliary line contributes 0 to total; (3) negative duration throws `CatalogError`; (4) doctor override rate takes precedence over catalog rate; (5) snapshot `total_duration_minutes` equals sum of all line durations; (6) package `discount_percentage` pricing produces correct final price; (7) `verifyAndDecrementEntitlement` throws `PackageEntitlementError` when quota insufficient; (8) entitlement status transitions to `'exhausted'` when all quotas reach 0

**Checkpoint**: `pnpm test test/modules/catalog` must pass before Phase 3.

---

## Phase 3: User Scenarios 1 & 2 — Catalog Admin Routes (Service Management + Package Builder + Doctor Matrix)

**Goal (US1)**: Clinic managers can create, edit, and view individual clinical services and composite packages at `/admin/catalog/services` and `/admin/catalog/packages`.  
**Goal (US2)**: Medical directors configure doctor service availability, custom fees, and custom durations at `/admin/catalog/practitioners`.  
**Independent Test (US1)**: Navigate to `/admin/catalog/services`, add a new service with 0-min duration (type `auxiliary`), verify it appears in the table and the change persists after page refresh.  
**Independent Test (US2)**: Navigate to `/admin/catalog/practitioners`, select a doctor, set a custom rate for one service, save, and verify the override is reflected when booking for that doctor.

### Infrastructure & Server Actions

- [X] T009 Create `src/modules/catalog/infrastructure/redis-catalog.repo.ts` — export `getCatalogServicesFromCache(): Promise<CatalogService[]>`, `getCompositePackagesFromCache(): Promise<Record<string, CompositePackage>>`, and `getDoctorCustomizationsFromCache(): Promise<Record<string, DoctorCustomization>>` — all read from Redis keys `clinic:catalog:services`, `clinic:catalog:packages`, `clinic:catalog:overrides`; on cache miss call `getClinicDefaults()` and populate; TTL 300s for services, 60s for overrides

- [X] T010 Create `src/modules/catalog/infrastructure/erpnext-catalog.gateway.ts` — export `syncServiceToERPNextItem(service: CatalogService): Promise<void>` and `syncPackageToERPNextItem(pkg: CompositePackage): Promise<void>`:
  - `syncServiceToERPNextItem`: issues PATCH/POST to ERPNext `/api/resource/Item/${service.item_code}` updating rates, custom durations, and active statuses;
  - `syncPackageToERPNextItem`: ensures an active sales `Item` exists in ERPNext with `item_code: pkg.id`, `item_name: pkg.package_name`, `is_sales_item: 1`, `standard_rate: pkg.package_rate_egp`, and `item_group: 'Nutrition Services'`;
  - Export `fetchERPNextItemsForCatalog(): Promise<CatalogService[]>` that maps ERPNext Item docs using a shared `normalizeERPNextItem` helper.

- [X] T011 [P] [US1] Create Server Actions in `src/actions/catalog.ts` — export `saveCatalogServiceAction(input: CatalogService): Promise<{ success: boolean; service: CatalogService }>` (validates with `CatalogServiceSchema.parse()`, calls `syncServiceToERPNextItem`, updates `ClinicDefaults`, revalidates `catalog`); export `saveCompositePackageAction(input: CompositePackage): Promise<{ success: boolean; package: CompositePackage }>` (validates with `CompositePackageSchema.parse()`, calls `syncPackageToERPNextItem` to guarantee ERPNext billing compatibility, updates `ClinicDefaults.compositePackages`, revalidates `catalog-packages`); all actions must call `requireStaff('admin')` at the top

- [X] T012 [P] [US2] Add `saveDoctorCustomizationAction(input: DoctorCustomization): Promise<{ success: boolean; practitioner_id: string }>` to `src/actions/catalog.ts` — validate with `DoctorCustomizationSchema.parse()`, merge into `ClinicDefaults.practitionerCustomizations`, call `revalidateTag('catalog-overrides')`, call `revalidateTag('clinic-defaults')`

### Nested Route Scaffold

- [X] T013 [P] Create `src/app/admin/catalog/layout.tsx` — shared sub-nav with `<nav>` containing three `<NavLink>` elements: `/admin/catalog/services` (label: "الخدمات"), `/admin/catalog/packages` (label: "الباقات"), `/admin/catalog/practitioners` (label: "تخصيصات الأطباء"); use existing `NavLink` component from `src/components/admin/NavLink.tsx`

- [X] T014 [P] Create `src/app/admin/catalog/page.tsx` — server component calling `requireStaff('admin')`; loads services count, packages count, and doctor override count from `getClinicDefaults()`; renders three metric cards (total active services, total packages, total practitioner overrides); redirects to `/admin/catalog/services` if no specific sub-route is active

### Services Route & UI (US1)

- [X] T015 [US1] Create `src/app/admin/catalog/services/page.tsx` — server component calling `requireStaff('admin')`, fetches `getCatalogItems()` and `getClinicDefaults()`, passes to `<ServicesLedgerView>` client component

- [X] T016 [US1] Create `src/components/admin/catalog/ServiceModal.tsx` — client dialog (shadcn `Dialog`) to create or edit a `CatalogService`; fields: `item_code`, `item_name`, `service_type` (select from `ServiceTypeEnum`), `standard_rate_egp`, `duration_minutes` (number input that accepts 0 with an "auxiliary (0 min)" helper badge when value is 0), `is_active` toggle, `requires_practitioner` toggle; validation via `CatalogServiceSchema` on submit; calls `saveCatalogServiceAction`; shows success/error feedback inline

- [X] T017 [US1] Create `src/components/admin/catalog/views/ServicesLedgerView.tsx` — client component; renders searchable data table of services with columns: Item Code, Service Name, Type badge, Rate (EGP), Duration (shows "0 min — Aux" for auxiliary types), Active status toggle, Edit button; "إضافة خدمة" button triggers `ServiceModal` in create mode; uses `useState` + `useTransition` for optimistic updates after save

### Packages Route & UI (US1)

- [X] T018 [US1] Create `src/app/admin/catalog/packages/page.tsx` — server component calling `requireStaff('admin')`, loads `compositePackages` from `getClinicDefaults()` and `getCatalogItems()`, passes both to `<PackagesLedgerView>`

- [X] T019 [US1] Create `src/components/admin/catalog/PackageBuilderModal.tsx` — client dialog; fields: `id`, `package_name`, `description`, `validity_days`, `pricing_mode` radio (`fixed` | `discount_percentage`), `discount_percentage` (conditional, 0–100 slider), `package_rate_egp` (conditional for `fixed` mode); dynamic items list allowing user to add services from a searchable dropdown of existing catalog items, set quantity for each (min 1), reorder or remove; shows live calculated `baseValueEgp` and `finalPriceEgp` using `calculateCompositePackagePrice()`; validates with `CompositePackageSchema.parse()` on submit; calls `saveCompositePackageAction`

- [X] T020 [US1] Create `src/components/admin/catalog/views/PackagesLedgerView.tsx` — client component; renders packages as cards or table rows showing: package code, name, validity days, included service chips (service name + qty), base value, final price, discount badge; "إنشاء باقة" triggers `PackageBuilderModal`; edit button opens `PackageBuilderModal` pre-filled

### Practitioner Preferences Route & UI (US2)

- [X] T021 [US2] Create `src/app/admin/catalog/practitioners/page.tsx` — server component calling `requireStaff('admin')`, loads `activePractitioners`, `practitionerCustomizations`, `getCatalogItems()`, and `compositePackages` from `getClinicDefaults()`; passes all to `<PractitionerPreferencesView>`

- [X] T022 [US2] Create `src/components/admin/catalog/views/PractitionerPreferencesView.tsx` — client component with: (1) doctor selector (select or tab-strip for each active practitioner); (2) multi-select searchable tag picker for `allowed_service_ids` (empty = all); (3) multi-select for `allowed_package_ids` (empty = all); (4) inline editable table of service overrides — for each selected service, show input fields for `custom_rate_egp` (placeholder: clinic default), `custom_duration_minutes` (placeholder: service default, accepts 0), `is_available` toggle; (5) Save button calls `saveDoctorCustomizationAction`; shows Arabic success/error feedback

### Sidebar Navigation

- [X] T023 [US1] Update `src/components/admin/AdminSidebar.tsx` — add "كتالوج الخدمات والباقات" nav group with icon `Package2` from lucide-react, linking to `/admin/catalog/services`, `/admin/catalog/packages`, `/admin/catalog/practitioners`; follow exact same nav item structure as the existing `financial` nav group already in that file

**Checkpoint**: All four catalog routes render and save without TypeScript or lint errors. `pnpm lint && pnpm type-check` must pass.

---

## Phase 4: User Scenario 3 — Multi-Service Booking Engine

**Goal (US3)**: Receptionists can select multiple services per appointment. Slot duration dynamically expands to the sum of selected service durations (including 0-min add-ons). A unified immutable price snapshot is captured.  
**Independent Test (US3)**: In the booking form, select "Follow-up (20 min)" + "InBody Scan (10 min)" + "Printed Meal Plan (0 min)" for Dr. Nada. Verify available slots are 30 minutes wide. Submit and verify ERPNext appointment record has `custom_duration_minutes = 30` and `custom_price_snapshot` contains 3 lines totaling 600 EGP.

- [X] T024 [US3] Refactor `src/modules/appointments/domain/appointment.types.ts` — replace `catalogItemId: string` in `BookingRequest` directly with `services: BookingServiceLine[]` (`min 1`); remove legacy single-service properties per Rule 4 (no @deprecated shims); export `BookingServiceLineSchema` and updated `BookingRequestSchema`.

- [X] T025 Update `src/modules/appointments/domain/duration-resolver.ts` — add new exported function `resolveMultiServiceDuration(services: CatalogService[], lines: BookingServiceLine[], doctorOverrides: DoctorCustomization['service_overrides']): number` that uses `calculateMultiServiceDuration` from `multi-service-calculator.ts`; keep `resolveEffectiveDuration` unchanged.

- [X] T026 [US3] Refactor `src/modules/appointments/application/book-appointment.action.ts` — upgrade `bookAppointmentAction` in place to accept the refactored `BookingRequest`; calculate total duration via `calculateMultiServiceDuration(input.services)`; check consecutive slot availability for `totalDurationMinutes`; capture `MultiServicePriceSnapshot` into `custom_price_snapshot`; single-service bookings now use this unified path (zero dual code paths).

- [X] T027 [US3] Update `src/components/admin/QuickBookingForm.tsx` — migrate the form state to a unified services array `services: BookingServiceLine[]`; selecting the primary service initializes `services[0]`; the "إضافة خدمات إضافية" (Add Add-ons) section appends auxiliary or secondary services; form submission calls the refactored `bookAppointmentAction` directly.

- [X] T028 Update `src/components/admin/ReceptionSlotGrid.tsx` — slot grid must accept a `requiredDurationMinutes` prop (defaults to primary service duration); a slot is marked available only if `requiredDurationMinutes` contiguous minutes are free starting at that slot; update slot width/label to show total duration when multi-service is selected.

**Checkpoint**: Book a 3-service appointment in development. `pnpm lint && pnpm type-check && pnpm test` must pass.

---

## Phase 5: User Scenario 4 — Package Issuance & Session Redemption (Priority: P2)

**Goal (US4)**: Enable receptionists to issue/sell packages to patients directly from the patient card, and when a patient has an active `PatientPackageEntitlement`, booking a covered service auto-detects the entitlement, applies 0 EGP copay, and decrements the session quota.  
**Independent Test (US4)**: In `PatientQuickCardModal`, click "إصدار باقة" and issue a 3-Month package. Then book an appointment for covered services; verify the snapshot shows 0 EGP for covered lines and remaining quotas decrement properly.

- [X] T029 [P] [US4] Add `getPatientPackageEntitlementsAction(patientId: string): Promise<PatientPackageEntitlement[]>` to `src/actions/catalog.ts` — reads from `clinic:entitlements:{patientId}` Redis key (JSON); returns empty array if key not found; validate each entry with `PatientPackageEntitlementSchema.parse()`.

- [X] T030 [P] [US4] Add `createPatientPackageEntitlementAction(patientId: string, packageId: string): Promise<PatientPackageEntitlement>` to `src/actions/catalog.ts` — looks up `CompositePackage` from `ClinicDefaults.compositePackages`, creates a new `PatientPackageEntitlement` with `initial_quotas` and `remaining_quotas` populated from `pkg.items` (service_id → quantity map), `purchased_at = now()`, `expires_at = now() + validity_days days`, `status = 'active'`, persists to Redis key `clinic:entitlements:{patientId}` as JSON array (append to existing); returns the created entitlement.

- [X] T031 [US4] Create `src/components/admin/catalog/IssuePackageModal.tsx` and integrate it into `src/components/admin/PatientQuickCardModal.tsx` — client dialog allowing staff to select an active `CompositePackage` for the current patient, review included service quotas and validity, and click "إصدار وتفعيل الباقة"; calls `createPatientPackageEntitlementAction` and refreshes patient entitlements list.

- [X] T032 [US4] Update `bookAppointmentAction` in `src/modules/appointments/application/book-appointment.action.ts` — if `input.packageSubscriptionId` is provided: (1) load entitlement via `getPatientPackageEntitlementsAction`, find matching entitlement by id; (2) call `verifyAndDecrementEntitlement`; (3) for each service line covered by the package set `unit_rate_egp = 0` in snapshot lines; (4) persist updated entitlement back to Redis; (5) if `verifyAndDecrementEntitlement` throws `PackageEntitlementError`, abort booking and surface error to client.

- [X] T032b [US4] Update `cancelAppointmentAction` in `src/modules/appointments/application/cancel-appointment.action.ts` — if appointment has `package_subscription_id` and is being cancelled or marked no-show, restore the covered service quotas to the patient's active `PatientPackageEntitlement` in Redis and persist.

- [X] T033 [US4] Add package entitlement selector to `src/components/admin/QuickBookingForm.tsx` — after patient is selected, call `getPatientPackageEntitlementsAction`; if any active entitlements exist, show a "باقة نشطة" (Active Package) badge with remaining quotas; if selected services intersect with entitlement quotas, auto-check "استخدام الباقة" (Use Package) toggle; pass `packageSubscriptionId` to `bookAppointmentAction` when toggled on.

**Checkpoint**: Package redemption test case passes. `pnpm test test/modules/catalog` shows all unit tests green.

---

## Phase 6: Polish & Verification Gate

**Purpose**: Cross-cutting concerns, final wiring, and full gate before marking the feature done.

- [X] T034 [P] Update `src/modules/catalog/service.ts` — extract normalization of an ERPNext Item doc to `CatalogService` into a shared `normalizeERPNextItem(doc)` helper function; import it in the `erpnext-catalog.gateway.ts` created in T010; remove duplication between the two files.
- [X] T035 [P] Remove `PractitionerServicesPanel.tsx` and `PractitionerPricingPanel.tsx` from `src/components/admin/settings/` — these are replaced by `PractitionerPreferencesView.tsx`; update `src/app/admin/settings/page.tsx` to remove their imports and JSX; ensure the Settings page still renders `CatalogConfigPanel` and `PractitionerCommissionPanel`.
- [X] T036 Validate all Quickstart scenarios from `specs/008-services-packages-customization/quickstart.md` manually in the dev environment; document any discrepancies.
- [X] T037 Full verification gate — run `pnpm lint && pnpm type-check && pnpm test && pnpm build`; all must pass with zero errors before marking feature complete.

---

## Dependencies & Execution Order

### Phase Dependencies

```
Phase 1 (Setup) → Phase 2 (Domain) → Phase 3 (Catalog Admin UI) → Phase 4 (Multi-Service Booking) → Phase 5 (Package Redemption) → Phase 6 (Polish)
```

- **Phase 1**: No dependencies — start immediately.
- **Phase 2**: Depends on Phase 1. **Blocks all phases.**
- **Phase 3**: Depends on Phase 2. T011–T012 (actions) must complete before T015–T023 (UI) consume them.
- **Phase 4**: Depends on Phase 2 (calculator) and Phase 3 (doctor customization actions).
- **Phase 5**: Depends on Phase 4 (multi-service booking action) and Phase 2 (entitlement engine).
- **Phase 6**: Depends on all prior phases.

### Within-Phase Parallelism

**Phase 2**: T004, T005, T006 can run in parallel (different files). T007 depends on T004. T008 depends on T004–T006.  
**Phase 3**: T009, T010 (infrastructure) can run in parallel. T011 depends on T009–T010. T013, T014 can run in parallel. T015–T017 (services UI), T018–T020 (packages UI), T021–T022 (practitioners UI) can run in parallel once T011–T012 are done.  
**Phase 5**: T029, T030 can run in parallel (different action handlers).

### Parallel Execution Example — Phase 3

```bash
# Once T011–T012 complete, the following can start simultaneously:
Task T015+T016+T017: Services route + modal + ledger view
Task T018+T019+T020: Packages route + builder modal + ledger view
Task T021+T022:     Practitioners route + preferences view
Task T023:          AdminSidebar navigation update
```

---

## Implementation Strategy

### MVP: User Scenarios 1 & 2 (Phase 1 → 3)

The minimum viable delivery is the catalog admin hub — services management, package builder, and doctor preferences matrix. This does not require any changes to the booking engine and can be independently reviewed and tested.

1. Complete **Phase 1** (setup)
2. Complete **Phase 2** (domain types + calculator engine + tests)
3. Complete **Phase 3** (catalog admin routes + UI)
4. **STOP & VALIDATE**: All 3 catalog routes functional, tests pass, lint/type-check clean.

### Full Delivery: Add Multi-Service Booking

5. Complete **Phase 4** (multi-service booking engine)
6. Complete **Phase 5** (package session redemption)
7. Complete **Phase 6** (polish + full verification gate)

### Task Count Summary

| Phase | Tasks | Parallelizable | User Story |
|---|---|---|---|
| Phase 1 — Setup | 3 | T003 | — |
| Phase 2 — Domain | 5 | T004, T005, T006 | — |
| Phase 3 — Catalog Admin | 15 | T009, T010, T011, T012, T013, T014, T015–T022 batches | US1, US2 |
| Phase 4 — Multi-Service Booking | 5 | — | US3 |
| Phase 5 — Package Issuance & Redemption | 5 | T029, T030 | US4 |
| Phase 6 — Polish | 4 | T034, T035 | — |
| **Total** | **37** | | |
