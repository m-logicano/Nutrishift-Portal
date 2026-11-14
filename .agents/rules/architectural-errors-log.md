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

#### Rule 1: The "Same Data Object" Tab Test
> **Never use in-page query tabs (`?tab=...`) unless all views operate on the exact same pre-fetched data object.**
> - ✅ **Valid Tab Use**: A patient profile card switching between "Contact Info" and "Demographics" from one already-loaded patient record.
> - ❌ **Invalid Tab Use (FORBIDDEN)**: Switching between different database entities, ledgers, or tables (Invoices vs Payments vs Refunds). These **MUST** be Next.js Nested Routes (`/invoices`, `/payments`, `/refunds`).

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
