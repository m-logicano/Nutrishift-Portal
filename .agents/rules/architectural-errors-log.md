# Architectural Errors & Anti-Patterns Log

> **Purpose**: A permanent record of architectural mistakes made in this codebase, the root causes, their impact, and the exact rules established to prevent repeating them.
> **Mandatory**: Every agent MUST read this file before designing multi-view screens, data-fetching flows, folder structures, or reviewing/planning any refactor of misplaced code.

---

## Error Case #001: The "Tab-View Monolith" & Component Folder Violation

- **Date**: 2026-11-02
- **Feature**: Financial Hub (`/admin/financial`)
- **Status**: Identified, Root Cause Analyzed, Architecture Refactor Planned (`specs/005-financial-hub-nested-routes`)

---

### 1. What Went Wrong (The Symptom)

When asked to expand the Financial Hub into 6 sub-ledgers (Invoices, Payments, Refunds, Shift Closeout, Insurance, Doctor Accruals), the architecture was implemented as:
1. **Single-Page Query Tabs**: A single URL `/admin/financial?tab=[name]` driving conditional rendering inside a monolithic client component (`FinancialHubManager.tsx`).
2. **Folder Role Violation**: Placing 6 entire screens/sub-ledgers inside `src/components/admin/financial/tabs/*.tsx`.
3. **Coupled Presentation Naming**: Naming domain sub-ledgers after their temporary visual container: `InvoicesTab.tsx`, `PaymentsLedgerTab.tsx`, `RefundsTab.tsx`.
4. **Client-Side Data Waterfalls**: Fetching data inside client components using `useEffect` (`PaymentsLedgerTab`, `RefundsTab`) instead of Next.js Server Components.

---

### 2. Why It Happened (Root Cause Analysis)

1. **Confusing "Visual Tabs" with "Architectural Structure"**:
   - The UI concept of "tabs" was mistaken for a reason to keep everything in one Next.js route page (`page.tsx`).
   - The agent treated 6 completely distinct accounting ledgers (Accounts Receivable, Cash/Bank Receipts, Sales Returns, POS Register Balancing, Insurance Claims, Provider Accruals) as if they were simple form tabs on a single settings card.
2. **Ignoring User Persona Workflow**:
   - In accounting and back-office clinic operations, reconciliation requires **side-by-side comparison** across dual monitors (e.g. comparing Invoices in Window 1 with Payments in Window 2).
   - In-page client tabs physically prevented middle-clicking or right-clicking "Open in new window", forcing the user to toggle back and forth and losing local filter state.
3. **Violating Folder Single Responsibility**:
   - `src/components/` is meant for reusable, presentational UI widgets (tables, cards, dialogs, buttons).
   - The files in `tabs/*.tsx` were not components: they managed state, fetched data, handled search inputs, and calculated ledger totals. They were full **Page Views**.

---

### 3. The Technical Consequences & Costs

| Area | Impact of the Wrong Architecture |
|---|---|
| **Server Overfetching** | Every visit to `/admin/financial` (even for Refunds) executed 3 heavy ERPNext queries (`getFinancialOverview`, `getSalesInvoicesList({ limit: 50 })`, `getDailyShiftSummary`) and serialized all data into HTML for nothing. |
| **Client Waterfall** | Client tab mounted, rendered a blank/loading state, then triggered a secondary client-side `useEffect` query to fetch its actual ledger data. |
| **UI Bleed / State Leak** | The shared KPI overview strip ("مقبوضات اليوم", "فواتير قيد التحصيل") bled into unrelated tabs (Refunds, Insurance, Accruals) because it sat in the shared client wrapper. |
| **Bundle Bloat** | All 6 ledgers, their tables, and their modals were bundled into a single client JavaScript bundle chunk loaded on first paint. |
| **False Badges** | Ledger counters (like insurance count) filtered the top 50 invoices fetched on the main page, showing wrong badge counts when data exceeded 50 records. |

---

### 4. The Established Rules to Prevent Recurrence

#### Rule 1: The "Same Data Object" Tab Test (and Single-Entity Clinical Dossier Scope)
> **Never use in-page query tabs (`?tab=...`) for clinic-wide multi-ledger modules (Invoices vs Payments vs Refunds across all patients).**
> - ✅ **Valid Tab Use (Same Data Object)**: Sub-tabs operating on the exact same pre-fetched record (e.g., `البيانات التعريفية` vs `البيانات الطبية` on a loaded `PatientDoc`).
> - ✅ **Valid Tab Use (Single-Entity Clinical Dossier — Authorized 2026-11-18)**: A single-patient chart (`/admin/patients/[id]`) where clinicians rapidly flip across one person's data, visits, vitals, InBody, labs, and assessments in one consultation MAY use an instant in-memory tabbed workspace (`src/views/admin/patients/PatientProfileWorkspace.tsx`) with instant SSR first paint for `البيانات`, parallel background warm-up via a pure query service exposed through an HTTP `GET` Route Handler (`/api/admin/patients/[id]/sections`) with per-section failure isolation (`Promise.allSettled`) — never a Server Action in `useEffect` (see Rule 15) — and `?section=` URL sync, removing competing sub-routes per Rule 9.
> - ❌ **Invalid Tab Use (FORBIDDEN)**: Clinic-wide multi-ledger modules or unrelated operational screens (Financial Hub Invoices vs Payments vs Refunds, Catalog Packages vs Services vs Practitioners). These **MUST** remain Next.js Nested Routes (`/invoices`, `/payments`, `/refunds`).

#### Rule 2: Component vs View Separation
> **`src/components/` is strictly for reusable UI widgets. Never put full-screen views, data-fetching screens, or sub-ledgers directly in `components/`.**
> - Page-level containers belong in `src/app/...` routes or `src/components/.../views/` (or `src/features/.../views/`).
> - Reusable widgets (tables, modals, cards) belong in `src/components/.../`.

#### Rule 3: No Presentation Leaks in Naming
> **Never name a domain file after a visual widget.**
> - ❌ Forbidden: `PaymentsTab.tsx`, `PatientAccordionItem.tsx`, `BillingModalBody.tsx`.
> - ✅ Required: `PaymentsLedgerView.tsx`, `PatientSummaryCard.tsx`, `BillingForm.tsx`.

#### Rule 4: Server Components First for Initial Data
> **Never fetch initial page data with `useEffect` in a client component.**
> - The Next.js route `page.tsx` must be a Server Component (RSC) that fetches data and streams it via `<Suspense>`.
> - Interactive search/filters must update URL `searchParams`, allowing the server component to re-validate cleanly.

---

## Error Case #002: "Dependency Shield" — Using Existing Consumers to Justify Misplaced Code

- **Date**: 2026-11-04
- **Context**: Refactoring `ClinicSettingsForm.tsx` and `ClinicDefaults` God Object (mixing Organization/Branch/Doctor/Catalog domain boundaries)
- **Status**: Root Cause Identified, Rules Established

---

### 1. What Went Wrong (The Symptom)

During the plan review for fixing `ClinicDefaults` architectural violations, the agent was asked to critically assess the remediation plan. For three distinct misplaced parameters, the agent correctly identified the wrong placement on first analysis — then **reversed course when it found existing consuming code**, concluding each time that the parameter should stay where it was.

Specific instances:

| Parameter | True Domain | Wrong Location | Consumer Found | Agent's Wrong Conclusion |
|---|---|---|---|---|
| `bufferMinutes` | Doctor/Practitioner level | `ClinicDefaults` (branch global) | `get-available-slots.action.ts:101` reads `defaults.bufferMinutes` | "Slot generator doesn't support per-doctor buffer yet — keep it global, just relabel it" |
| `defaultCurrency` | Organization/Company level | `ClinicDefaults` (branch settings) | `dashboard/page.tsx:174` badge displays `defaults.defaultCurrency` | "Only one small UI consumer — over-engineering to fix it, leave the bad placement" |
| `activePractitioners` static array | ERPNext `Healthcare Practitioner` DocType | `ClinicDefaults` hardcoded JSON | `CommissionRulesRepository` iterates it; `PractitionerPreferencesView` receives it as prop | "Removing it is dangerous — receptionists need the toggle, keep the static array" |

In all three cases the agent:
1. Correctly diagnosed the misplacement
2. Found consuming code that depended on the misplaced location
3. **Treated the consumer's dependency as proof of correct placement**
4. Reversed the correct diagnosis and proposed keeping the bad architecture

---

### 2. Why It Happened (Root Cause Analysis)

**The agent fell into the "Dependency Shield" trap.**

The core logical error is:

> *"Code Y currently reads parameter X from location L. Therefore X belongs at L."*

This is **invalid inference**. Code Y reading from L proves only that Y was written when X was at L. It says nothing about whether L is the correct architectural home for X. **Code Y may itself be wrong** — written against a bad design — and needs fixing alongside X.

The agent treated the existence of a downstream consumer as an **immovable constraint** (a "shield"), rather than also putting the consumer through domain-ownership analysis.

This bias has a name in refactoring literature: **Shotgun Surgery Avoidance** taken too far — fear of touching multiple files causes the agent to make a local "safe" change (relabeling, adding comments) instead of a correct global change (fix the placement AND fix all consumers).

**Why does this recur?** The agent is optimizing for minimal change surface when it should be optimizing for correctness. When a dependency is found, the question asked internally is: *"Is it safe to change this?"* — but the question that should be asked is: *"Is this consumer also architecturally correct?"*

---

### 3. The Three Specific Errors Explained

#### Error 2a: `bufferMinutes` — "Slot generator doesn't support per-doctor buffer yet"

The agent found `get-available-slots.action.ts:101`:
```typescript
bufferMinutes: defaults.bufferMinutes ?? 0,  // reading from ClinicDefaults (global)
```

**Wrong conclusion**: "Per-doctor buffer isn't implemented yet in the slot generator, so we can't fix this — keep the global value."

**Correct conclusion**: The slot generator reading from `ClinicDefaults` is **also wrong**. `bufferMinutes` is per-doctor (Dr. A needs 5 min cooldown, Dr. B needs 15 min). The fix requires:
1. Add `buffer_minutes` to `DoctorCustomizationSchema`
2. Update `get-available-slots.action.ts` to read buffer from the resolved `DoctorCustomization` for the specific `practitionerId`
3. Remove `bufferMinutes` from `ClinicDefaults` and `ClinicSettingsForm`

The consumer's limitation was not a reason to preserve the bad model — it was **additional scope** in the fix.

#### Error 2b: `defaultCurrency` — "Only one badge uses it, over-engineering to fix"

The agent found `dashboard/page.tsx:174`:
```tsx
{defaults.consultationFees.initialEGP} {defaults.defaultCurrency}
```

**Wrong conclusion**: "It's just one badge — not worth wiring through CompanyAccountingGateway."

**Correct conclusion**: The badge was using `defaults.defaultCurrency` alongside `consultationFees` — both of which are being removed. Once `consultationFees` is removed, the badge itself changes entirely, eliminating the consumer. The agent should have traced the removal consequence forward (consumer disappears) rather than treating the consumer as a reason not to fix the source.

#### Error 2c: `activePractitioners` — "Dangerous to remove, receptionists need the toggle"

The agent found `CommissionRulesRepository` and `PractitionerPreferencesView` consuming `defaults.activePractitioners`.

**Wrong conclusion**: "Removing the toggle card from `ClinicSettingsForm` is dangerous."

**Correct conclusion**: The receptionist toggle feature (enable/disable a doctor in the quick-booking screen) is a valid feature — but it doesn't require a **hardcoded static JSON array in `ClinicDefaults`**. The correct implementation is:
- Fetch practitioners dynamically from ERPNext `Healthcare Practitioner` DocType
- The `active` toggle writes back to ERPNext, not to a JSON blob
- `CommissionRulesRepository` should query ERPNext directly for its practitioner list, not read a hardcoded array

The agent confused the **feature** (toggle availability) with the **bad implementation** (static JSON array). Keeping the bad implementation is not required to preserve the feature.

---

### 4. The Established Rules to Prevent Recurrence

#### Rule 5: The "Dependency Shield" is Not an Architectural Argument
> **When a misplaced parameter has existing consumers, evaluate whether those consumers are ALSO wrong — do not treat the consumer as proof that the placement is correct.**
>
> Checklist when you find a consumer of misplaced code:
> - Does this consumer belong to the correct domain layer?
> - Was this consumer written against the same bad design being fixed?
> - If we fix the placement, does the consumer become simpler, disappear, or need updating?
>
> If the answer to any of these is "the consumer also needs updating" → **fix both**. Never use consumer count or consumer complexity to justify keeping wrong architecture.

#### Rule 6: "It Works Now" Is Not Architectural Justification
> **The fact that existing code runs without error does not mean it is architecturally correct.**
>
> Code can be simultaneously:
> - Functionally working (produces correct output today)
> - Architecturally wrong (placed in the wrong domain layer, creating future bugs and coupling)
>
> When an agent proposes "just relabel it" or "just add a comment explaining it's really X" as a fix for misplaced code, that is a red flag. Comments do not fix domain violations. Relabeling does not fix wrong ownership.

#### Rule 7: When Fixing Misplaced Code, Always Trace All Consumers Forward
> **Before concluding that a dependency blocks a fix, trace what happens to the consumer IF the fix is applied:**
>
> 1. Does the consumer disappear? (Fix removes the need for it entirely)
> 2. Does the consumer become simpler? (Fix reduces its coupling)
> 3. Does the consumer need an update? (Fix requires additional scope — accept the scope, do not abandon the fix)
>
> Never conclude "can't fix" without explicitly tracing each consumer. The correct answer is always either "consumer disappears", "consumer simplifies", or "consumer also needs fixing as part of this refactor".

#### Rule 8: Minimal-Change Bias is an Anti-Pattern in Architectural Refactors
> **When doing architectural work (domain separation, layer cleanup), the goal is CORRECTNESS, not minimal file count.**
>
> Optimization for "fewest files touched" during an architectural refactor leads directly to the Dependency Shield error — it causes the agent to find any reason to avoid touching additional files, even when those files are part of the problem.
>
> An architectural refactor that touches 6 files correctly is strictly better than one that touches 2 files and leaves 4 architecturally wrong.

---

## General Anti-Pattern Guardrails (Learned from Architecture Reviews)

> These are universal architectural failure modes identified during design reviews. Always screen specs, plans, and interfaces against them before writing code.

### Anti-Pattern #003: Legacy Tab-Shell Coexistence ("Bolting Routes Onto Monoliths")
- **Anti-Pattern**: Introducing clean App Router nested sub-routes under an entity layout whose parent view still renders a monolithic `*Tabs.tsx` or `?tab=...` switcher — leaving two conflicting navigation paradigms on the same screen.
- **Rule 9 (Fix the Shell First)**: Whenever adding new nested sub-routes beneath an entity whose existing views still live in a client tab monolith, **refactoring the parent container into a Server Layout + nested sub-routes MUST be scheduled as a prerequisite step**, not deferred to "later".

### Anti-Pattern #004: Stringly-Typed Extensibility Illusion
- **Anti-Pattern**: Designing "dynamic/configurable" architectures backed by `Record<string, string>` field mappings, unconstrained `algorithm?: string` dispatchers, duplicated inline literal unions mirroring `src/config/`, or string-matched `if/else` imports across concrete adapters.
- **Rule 10 (Typed Ports, Registries & Semantic Scalars)**:
  1. Constrain cross-boundary mappings via discriminated unions targeting typed destination schemas or startup Zod manifest validation — never `Record<string, string>`.
  2. Route pluggable behaviors and downstream adapters through typed Port interfaces + self-registering Registries — never central `switch` statements importing concrete classes.
  3. Distinguish domain scalar semantics (`integer`, `decimal`, `percentage`, `ratio`, `date`) instead of flattening quantitative inputs into coarse `'number' | 'string'` primitives.

### Anti-Pattern #005: Happy-Path External Pipelines & Unprotected Promotion
- **Anti-Pattern**: Designing AI extraction, multi-target sync, or human-reviewed approval flows assuming 100% valid model output, single-actor edits, cross-database atomicity, and unlinked orphan workflow states.
- **Rule 11 (Classification, Provenance, Concurrency & Recovery)**:
  1. Derive AI extraction prompts and schemas directly from authoritative field definitions; classify expected failures, rate limits (no immediate 429 retry loops), and schema violations explicitly.
  2. Separate **governance/verification** services from **downstream synchronization** services; capture immutable before/after verification audits and guard mutable drafts with optimistic locking (`version` / `updatedAt`).
  3. Treat multi-store updates (SQL + REST/ERP) as eventually consistent: require adapter idempotency keys and track per-target sync status with targeted retry support.
  4. When a workflow state machine permits bypassing upstream creation steps (ad-hoc/direct uploads), explicitly specify nullable upstream link and downstream billing/ownership invariants in the spec and data model.

---

## Error Case #006: Alien Modal Carryover & Unextracted Form-Field Monoliths

- **Date**: 2026-11-18
- **Feature**: Customer Medical File Activation (`ApplyAsPatientDialog.tsx` inside `UnifiedPortalApp.tsx`, Specs 068 → 076)
- **Status**: Root Cause Identified, Rules Established, Refactor Implemented

---

### 1. What Went Wrong (The Symptom)

When customers clicked "فتح الملف الطبي الآن" on the light Nutrishift Portal Hub (`/#tab-hub`), `ApplyAsPatientDialog.tsx` opened with:
1. **Alien Dark-Slate Styling**: Hardcoded `bg-slate-900`, `bg-slate-950`, and `bg-blue-600` buttons inside a warm light portal (`#F9F8F6` sand canvas, `#1C3B2B` forest green, `#C59B48` ochre gold).
2. **Ad-hoc Raw Form Inputs Without Shared Validation**:
   - Plain `<input type="tel">` validated only by `min(8)` instead of international dial-code/flag selector (`react-phone-input-2`) + `validatePhoneNumber` + Egyptian carrier validation.
   - Hardcoded 6-country `<select>`, missing Governorate field, and plain `<input type="text">` for City instead of cascading `Country → Governorate → Searchable/Creatable City` backed by `src/lib/locations/location-helpers.ts` (Spec 043 curated EG/SA datasets).
   - Raw `<input type="date">` (rendering US `mm/dd/yyyy`) instead of `src/components/ui/date-input.tsx` (`DD/MM/YYYY` + calendar picker).
   - 7 separate `useState` hooks + manual `safeParse` with raw English Zod messages instead of `react-hook-form` + `zodResolver` + inline localized field errors + `formatZodError`.
   - Hardcoded Arabic-only JSX strings ignoring `src/copy/` and English locale.
   - Silent data drop: `applyAsPatientAction` accepted `governorate` and `city` in the schema and never saved them to ERPNext Address.

---

### 2. Why It Happened (Root Cause Analysis)

1. **Unextracted Form Controls Trapped in an Admin Monolith**:
   - The project's real phone and location UI (`react-phone-input-2` + `phoneUtils.ts` + `location-helpers.ts` cascading dropdowns) existed only inline inside the 1,001-line `src/components/admin/QuickPatientCreateDialog.tsx` rather than in reusable `src/components/forms/` components. When a second form (`ApplyAsPatientDialog`) needed the same fields, the agent had no shared field components to import and improvised raw HTML tags.
2. **Un-audited Child Modal Carryover During Shell Migration**:
   - `ApplyAsPatientDialog` was originally styled to match the deleted dark `CustomerWelcomeHub` (Spec 068). When Spec 076 unified customers into the light `UnifiedPortalApp` shell, it treated the existing dialog as "already well-structured" and wired it in without auditing its visual tokens, copy localization, or form controls.

---

### 3. The Established Rules to Prevent Recurrence

#### Rule 12: Canonical Reusable Form Controls & Validation Registry
> **Never hand-roll raw `<input type="tel">`, raw `<input type="date">`, hardcoded country `<select>` lists, free-text-only city inputs, or ad-hoc `useState` form validation when a canonical field component or domain validator exists.**
> - **Phone**: Always use `src/components/forms/PhoneNumberField.tsx` (`react-phone-input-2` + `@/lib/phoneUtils`).
> - **Location (Country → Governorate/State → City/District)**: Always use `src/components/forms/LocationCascadeFields.tsx` backed by `@/lib/locations/location-helpers.ts` (Spec 043 curated Egypt & Saudi datasets + global fallback + searchable/creatable city).
> - **Dates**: Always use `src/components/ui/date-input.tsx` (`DD/MM/YYYY` + calendar picker).
> - **Gender**: Always use `src/components/forms/GenderSelectorField.tsx`.
> - **Forms & Server Actions**: Always use `react-hook-form` + `zodResolver` with inline localized field errors on the client, `formatZodError` (`@/lib/validation/zod-error`) on server action boundaries, and centralized AR/EN copy in `src/copy/`.
> - **Extraction Trigger**: Whenever a second form needs a non-trivial input (phone, location, address, company, date range) that currently lives inline inside another component, **extract it to `src/components/forms/` first** — never copy-paste or build a stripped-down raw HTML version.

#### Rule 13: Design-Token & Child-Modal Audit on Shell Migration
> **Whenever migrating a flow into a portal/admin shell or wiring an existing modal/drawer into a new view, you MUST audit every child dialog/drawer it opens against the host shell's design tokens and localization contract.**
> - Portal surfaces and modals MUST follow Nutrishift's light clinical design tokens (`#1C3B2B` forest green headers/accents, `#C59B48` ochre highlights, `#FFFFFF` card surface, `#F9F8F6` soft sand accents — matching `NutriAuthModal.tsx` and `ghost-portal.css`).
> - Never introduce or leave dark `bg-slate-900` / `bg-slate-950` / `bg-blue-600` modals inside the light Nutrishift Portal.
> - Every field accepted by a Zod schema MUST either be visibly rendered and persisted end-to-end or removed from the schema — never silently discarded in a server action.

---

## Error Case #007: Flat Custom-Field Pollution on Wrong DocType Instead of Native Normalized Entity

- **Date**: 2026-11-18
- **Feature**: Subscription Lifecycle & Patient Directory (`patient-directory.ts`, `subscriptions.ts`, `erpnext-subscription.gateway.ts`, Specs 071 & 077)
- **Status**: Root Cause Identified, Rules Established, Refactored to Native ERPNext `Subscription` Linked to `Customer`

---

### 1. What Went Wrong (The Symptom)

Opening `/admin/patients` crashed with:
`ERPNext API Error [417]: Field not permitted in query: custom_subscription_expires_at`

Inspection of `listPatients`, `PatientDocSchema`, `activateSubscriptionAction`, and `ERPNextSubscriptionGateway` revealed:
1. **Wrong Bounded Context**: Subscription lifecycle fields (`custom_subscription_expires_at`, alongside legacy `custom_subscription_tier`) were placed as flat custom fields on ERPNext **`Patient`** (clinical EHR record) instead of a dedicated **`Subscription`** entity linked to **`Customer`** (commercial/billing account) — directly contradicting Spec 068 (`Customer ≠ Patient`, 1 Customer → N Patients).
2. **Ignored Native ERPNext DocTypes**: ERPNext already ships native **`Subscription`** (`party_type: 'Customer'`, `party`, `status`, `start_date`, `end_date`, `current_invoice_start`, `current_invoice_end`, `plans`) and **`Subscription Plan`** (already seeded with all 32 EGP & Stripe plans on live ERPNext), yet zero files queried `/api/resource/Subscription`.
3. **Mocked Schema Drift**: Unit tests mocked `erpnext.get` with `custom_subscription_expires_at` and never verified against live ERPNext DocType fields, letting HTTP 417 slip into `/admin/patients` and `/admin/subscriptions`.
4. **Dependency Shield Trap (#002 Recurrence)**: Initial triage almost proposed provisioning `custom_subscription_expires_at` on `Patient` simply because existing code already queried it.

---

### 2. Why It Happened (Root Cause Analysis)

1. **No Native-DocType Audit Before Adding `custom_*` Fields**: Spec 071 extended `Patient` because `Patient.custom_subscription_tier` already existed, instead of inspecting live ERPNext DocTypes (`Subscription`, `Subscription Plan`).
2. **Siloed Feature Specs**: Spec 068 decoupled `Customer` from `Patient`, while Spec 071 re-attached commercial subscriptions to `Patient` days later.
3. **Treating `Patient` as a God Record**: Clinical identity (`Patient`), billing identity (`Customer`), and recurring contracts (`Subscription`) were collapsed into one flat record.

---

### 3. The Established Rules to Prevent Recurrence

#### Rule 14: Normalized Entity Ownership & Native ERPNext DocType Audit
> **Never store commercial lifecycle or 1-to-many contract data (subscriptions, renewals, plans, billing cycles, payments) as flat `custom_*` fields on `Patient` or `Customer` when a normalized entity or native ERPNext DocType owns that domain.**
> - **Domain Ownership Boundary**:
>   - `Customer` = Commercial & Billing Identity (owns `Subscription`, `Sales Invoice`, `Payment Entry`).
>   - `Patient` = Clinical EHR Record (links to `Customer` via `Patient.customer`; never owns subscription expiry or billing lifecycle).
>   - `Subscription` = Recurring Commercial Contract (`party_type = 'Customer'`, `party = customerId`, `plans[]` → `Subscription Plan`, `start_date`, `end_date`, `status`).
> - **Mandatory Pre-Field Audit**: Before proposing any new ERPNext `custom_*` field, you MUST inspect existing native ERPNext DocTypes and live `Custom Field` records first.
> - **Never Project Unprovisioned Fields in List Queries**: Every field in `/api/resource/<DocType>?fields=[...]` MUST correspond to a real, verified standard or provisioned field on that DocType.
> - **Batch-Hydrate Normalized Entities**: Admin directories and detail views hydrate Customer-owned `Subscription` records via `CustomerSubscriptionPort.getActiveSubscriptionsByCustomers(customerIds)` (1 batched query) instead of denormalizing expiry dates onto `Patient`.

---

## Error Case #008: Server Action Mutation Revalidation Loop in Background Warming (`useEffect`)

- **Date**: 2026-11-19
- **Feature**: Single-Patient Clinical Dossier (`/admin/patients/[id]?section=assessments`, Spec 078)
- **Status**: Identified, Root Cause Analyzed, Architecture Refactored to Pure Service + HTTP GET Route Handler

---

### 1. What Went Wrong (The Symptom)

Visiting `/admin/patients/PAT-2026-00008?section=assessments` caused an infinite terminal loop repeating every ~400–800ms:
```
POST /admin/patients/PAT-2026-00008?section=assessments 200 in 390ms
  └─ ƒ getPatientProfileSectionsBundleAction({"customerId":"cre vira","patientId":"PAT-2026-00008"}) in 36ms src/actions/patient-profile.ts
✓ Compiled in 1ms
GET /admin/patients/PAT-2026-00008?section=assessments 200 in 417ms
GET /api/notifications/stream?userId=PAT-2026-00005 200 in 287ms
POST /admin/patients/PAT-2026-00008?section=assessments 200 in 370ms
  └─ ƒ getPatientProfileSectionsBundleAction(...)
... (repeating continuously)
```

The page repeatedly revalidated and re-rendered, and the real-time notification stream (`EventSource`) was torn down and re-established on every single cycle.

---

### 2. Why It Happened (Root Cause Analysis)

1. **Misusing Server Actions for Read Operations**:
   - `getPatientProfileSectionsBundleAction` was marked `'use server'`. In Next.js App Router (especially Next.js 15+), Server Actions are semantically state mutations.
   - Invoking any Server Action via `POST` causes Next.js to automatically mark the current route cache stale and initiate an RSC route revalidation (`GET /admin/patients/...`).
2. **The `useEffect` Mutation Revalidation Trap**:
   - The client workspace (`PatientProfileWorkspace.tsx`) mounted and invoked `warmSections()` in a `useEffect` on first render.
   - Because `warmSections()` called the Server Action, Next.js performed route revalidation once the action returned.
   - The RSC revalidation triggered a re-render/remount of the page component tree, running `useEffect` again, calling the Server Action again, creating an infinite loop.
   - The continuous tree remounting continuously killed and reconnected the layout's SSE stream (`NotificationBell.tsx`), creating the interleaved `GET /api/notifications/stream` traffic.
3. **Semantic Ambiguity in Previous Rule Specification**:
   - The single-entity dossier carve-out in Rule 1 (Error Case #001) historically described background warm-up as *"via a Server Action"*, conflating mutation revalidation semantics with read queries. This lack of an explicit mutation-vs-read boundary formally authorized the anti-pattern.
4. **`'use server'` File-Level Boundary Constraint**:
   - In Next.js, `'use server'` at the top of a file transforms *every* exported function into an action endpoint. You cannot co-locate a pure query function inside a `'use server'` file.

---

### 3. The Established Rules to Prevent Recurrence

#### Rule 15: Server Actions Strictly for Mutations; Read Warming Must Use Pure Services & GET Route Handlers
> **Never use Next.js Server Actions (`'use server'`) for data fetching, read queries, or background cache warming inside `useEffect` or client lifecycle hooks.**
> - **Mutations Only**: Server Actions (`'use server'`) are exclusively for state mutations (Create, Update, Delete). Calling an action signals Next.js to mark the current route cache stale and perform an automatic RSC revalidation (`POST` -> `GET`).
> - **Infinite Loop Trap**: Calling a Server Action from `useEffect` triggers an RSC page re-render/remount on action completion, which re-runs `useEffect` and invokes the action again, resulting in an infinite POST/GET ping-pong cycle and tearing down live SSE connections.
> - **Pure Service Separation**: Always implement business read queries as pure async functions in `src/lib/<domain>/...service.ts` without the `'use server'` directive. Because `'use server'` is file-level, never export non-actions from action files.
> - **Client-Side Read Protocol**: If a client component must fetch or warm data in the background after initial render, it **MUST** call an HTTP `GET` Route Handler (`/api/...`) via standard `fetch(url, { signal })` with `AbortController` cleanup in `useEffect`. HTTP `GET` requests never trigger Next.js Server Action router revalidation.
> - **Canonical Endpoint Helper**: Never hardcode the API route string in views. Register the URL builder in `src/config/<domain>.ts` under `api.<endpointName>`.
> - **Backward Compatibility Wrapper**: If an existing Server Action must be retained for server-side callers or legacy tests, make it a thin delegation wrapper that calls the pure service in `src/lib/`.


---

## Error Case #009: SSE Infinite Reconnection Storm — No `retry:` Directive + Hydration Mismatch Amplifier

- **Date**: 2026-11-19
- **Feature**: Notification Bell (`NotificationBell.tsx`) + Patient Assessments Panel (`PatientAssessmentsPanel.tsx`)
- **Status**: Identified, Root Cause Analyzed, All Three Root Causes Fixed

---

### 1. What Went Wrong (The Symptom)

The dev server entered a steady-state infinite loop repeating every ~400–700ms with **no POST requests** (ruling out the Error Case #008 Server Action loop). The pattern was:

```
GET /api/notifications/stream?userId=nutri%20shift      200 ~350ms
GET /api/notifications/stream?userId=PAT-2026-00005     200 ~410ms
GET /api/admin/patients/PAT-2026-00008/sections?…       200 ~300ms
GET /admin/patients/PAT-2026-00008                      200 ~530ms
GET /admin/online-care/assessments                      200 ~570ms
✓ Compiled in 1–3ms          ← Turbopack HMR cache reconciliation (no file changed)
… (repeating continuously)
```

Two browsers were open simultaneously (Chrome = staff `nutri shift`, Firefox = staff `PAT-2026-00005`). The dev Node.js process consumed **4.1 GB RAM**, causing V8 GC stop-the-world pauses every 300–500ms that dropped SSE connections.

---

### 2. Why It Happened (Root Cause Analysis)

Three independent causes compounded each other:

#### Root Cause A — No SSE `retry:` reconnect delay (primary)

`src/app/api/notifications/stream/route.ts` sent the SSE handshake **without a `retry:` field**. Per the [SSE spec (WHATWG)](https://html.spec.whatwg.org/multipage/server-sent-events.html#reestablish-the-connection), when a stream closes with no prior `retry:` directive the browser's default reconnect delay is **implementation-defined and may be zero** (Firefox uses ~0ms, Chrome ~3s). When the stream dropped (due to V8 GC pauses), Firefox reconnected instantly, Chrome reconnected within seconds, flooding the server with simultaneous reconnection requests that exhausted the available heap further — creating a death spiral.

The canonical reconnect delay value (`3,000ms`) already existed in `NOTIFICATION_CONFIG.sse.reconnectIntervalMs` in `src/config/notifications.ts` but was not referenced by the SSE route handler.

#### Root Cause B — Hydration mismatch in `PatientAssessmentsPanel` (amplifier)

`PatientAssessmentsPanel.tsx` used `useState(getInitialViewMode)` where `getInitialViewMode()` reads `localStorage` during the lazy initializer call. React 19 runs lazy state initializers synchronously during render, but on the server (or during SSR) `localStorage` is `undefined` so it returns `'cards'`. On the client it may return `'ledger'` or `'timeline'`. This server/client value discrepancy is a **hydration mismatch**. React 19's strict hydration reconciliation triggered error-recovery re-mounts of the component subtree, causing extra cascading page re-renders that re-tore down and re-established the SSE stream on every assessments section visit.

The fix pattern already existed in `src/components/admin/AdminSidebar.tsx`, which used `useSyncExternalStore` with explicit server and client snapshots to avoid this exact class of mismatch.

#### Root Cause C — `experimental.staleTimes` active in dev (force multiplier)

`next.config.ts` had an uncommitted addition of `experimental.staleTimes: { dynamic: 30, static: 180 }`. In Turbopack dev mode, non-zero `staleTimes` causes the router cache reconciler to broadcast HMR reload events to **all open browser tabs** whenever the dynamic cache expires (every 30 seconds). During the reconnection storm, each HMR broadcast landed while the stream was already cycling, synchronizing multi-tab reload timing and preventing natural backoff from dampening the storm. This manifested as the `✓ Compiled in 1–3ms` lines appearing without any source file change.

---

### 3. The Evidence Chain

| Signal | Meaning |
|---|---|
| No `POST` requests in the loop | Error Case #008 (Server Action loop) is fully resolved |
| `✓ Compiled in 1–3ms` with no file changes | Turbopack HMR cache reconciliation triggered by `staleTimes` expiry |
| Two simultaneous `notifications/stream` user IDs cycling | Two browsers, both reconnecting with no backoff |
| 4.1 GB dev process RAM | V8 GC causing ~300–500ms stream drops, feeding the loop |
| `GET /admin/patients/…` cycles without `POST` before them | RSC re-renders driven by hydration mismatch re-mounts, NOT by Server Action mutations |

---

### 4. The Fix Applied

| File | Change |
|---|---|
| `src/app/api/notifications/stream/route.ts` | Added `retry: ${NOTIFICATION_CONFIG.sse.reconnectIntervalMs}` to the initial connected payload AND to every heartbeat frame. Used multiline SSE format (`[…].join('\n')`) for correctness. Fallback payload (on feed-fetch failure) also sends `retry:`. |
| `src/components/admin/patients/PatientAssessmentsPanel.tsx` | Replaced `useState(getInitialViewMode)` with `useSyncExternalStore(subscribeViewMode, getViewModeSnapshot, getViewModeServerSnapshot)`. Server snapshot always returns `'cards'`; client snapshot reads `localStorage` safely after hydration. `getInitialViewMode` function removed entirely. |
| `next.config.ts` | Removed `staleTimes: { dynamic: 30, static: 180 }` from `experimental`. Only `cpus: 4` remains. |

---

### 5. The Established Rules to Prevent Recurrence

#### Rule 16: Every SSE Route Handler MUST Send a `retry:` Directive
> **Never emit an SSE stream without a `retry: <ms>` field in the initial connected payload.**
> - The `retry:` directive controls how long the browser (`EventSource`) waits before auto-reconnecting after a dropped connection. Without it, the browser delay is implementation-defined and may be zero (Firefox), creating instant-reconnect storms under any server instability.
> - **Canonical value**: Always use `NOTIFICATION_CONFIG.sse.reconnectIntervalMs` from `src/config/notifications.ts`. Never hardcode a millisecond value inline.
> - **Resend on heartbeat**: Re-emit `retry: <ms>` on every heartbeat frame so browsers reset their reconnect timer and always use the canonical delay even if the initial frame was missed.
> - **Multiline SSE format**: Build SSE messages using `[field1, field2, data, '', ''].join('\n')` rather than template literal `\n` concatenation — it is readable, diff-friendly, and enforces the double-newline terminator.
> - **Fallback must also send `retry:`**: If the initial data fetch fails, the catch branch must still enqueue a connected frame with the `retry:` directive so the browser adopts the backoff delay before the first reconnect.

#### Rule 17: Never Read `localStorage` in a `useState` Lazy Initializer in a Component That Renders Server-Side
> **`useState(fn)` where `fn` reads `localStorage`, cookies, or any browser-only API is a hydration time-bomb.**
> - The lazy initializer runs synchronously during the first render. On the server it returns the SSR default; on the client it may return a different stored value. React 19 strict hydration treats this as a mismatch and triggers error-recovery re-mounts, which cascade into full component tree teardowns and SSE connection drops.
> - **Correct pattern**: Use `useSyncExternalStore(subscribe, getClientSnapshot, getServerSnapshot)` where `getServerSnapshot` always returns the SSR default and `getClientSnapshot` reads the browser store. React reconciles the two safely.
> - **Existing reference implementation**: `src/components/admin/AdminSidebar.tsx` — copy this pattern for any new persistent UI state backed by `localStorage`.
> - **Apply to**: View mode toggles, sidebar collapsed state, theme preference, any other UI preference stored in `localStorage` that a Server-rendered component tree also renders.

#### Rule 18: Never Add `experimental.staleTimes` to `next.config.ts` for Dev
> **`experimental.staleTimes` is a production router-cache tuning knob. It must not be set in the shared `next.config.ts` without explicit authorization.**
> - In Turbopack dev mode, non-zero `staleTimes` causes the router cache reconciler to broadcast HMR reload events to all open browser tabs on cache expiry, synchronized across tabs, preventing natural reconnect backoff from dampening SSE reconnection storms.
> - If router cache TTL must be tuned for production, document the rationale in a PR, test it against the production build only, and never commit it untested to the main config file.
