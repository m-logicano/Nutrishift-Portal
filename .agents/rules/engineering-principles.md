# Engineering Principles

> **Scope**: Core non-negotiable engineering rules applied to every line of code in this project.
> These are the highest-priority rules. Violating them is never acceptable without explicit written authorization.

---

## 1. Fail Loud — Never Silent Fallbacks

**Never** absorb errors silently. Every unexpected state must surface immediately and visibly.

### Rules
- **No silent `catch` blocks.** If you catch, you must either recover fully (with a log) or re-throw.
- **No default fallback values that mask bugs.** `|| 'unknown'`, `?? []`, `?? 0` are forbidden when the absent value indicates a real problem.
- **Crash early in development.** Prefer a thrown error over a graceful degradation that hides the root cause.
- **Log with context.** Every error log must include: what failed, where (file + function), why (error message), and what data was involved.
- **Use discriminated unions, not nullable optionals**, to make impossible states unrepresentable.

### Pattern: Loud Error
```typescript
// ❌ Silent fallback — hides bugs
const name = patient?.name ?? 'Unknown';

// ✅ Loud failure — surfaces bugs immediately
if (!patient?.name) {
  throw new Error(`[PatientCard] Patient name is missing. patientId=${patient?.id}`);
}
const name = patient.name;
```

### Pattern: Typed Result (for expected failures only)
```typescript
type Result<T, E = Error> = { ok: true; data: T } | { ok: false; error: E };

// Only use Result<T> for known, recoverable failure paths (e.g. API not found).
// Never use Result<T> to swallow unexpected errors.
```

---

## 2. No Hardcoded Values — Dynamic, Scalable, Structured

**Never** embed magic strings, magic numbers, URLs, timeouts, limits, or labels directly in code.

### Rules
- All environment-specific values → `.env` / `process.env`
- All domain constants → `/src/config/` or `/src/constants/`
- All UI labels, messages, error strings → `/src/copy/` or i18n keys
- All numeric thresholds (timeouts, limits, retries) → named constants with explanatory comments
- All API endpoints → a centralized API route registry
- **Single Source of Truth for Config Unions**: Never duplicate inline string literal unions that mirror sets already defined in `src/config/`. Always derive the TypeScript/Zod union directly from the canonical config tuple (`typeof CONFIG.ITEMS[number]`).
- **No Magic Dispatch Strings**: Never select algorithms, formulas, or downstream targets via unconstrained `string` identifiers (`formula?: string`) routed through `switch`/`if-else` chains. Use typed key constants (`as const`) paired with a self-registering Map/Registry of pure functions or Port adapters.

### Pattern: Constants File
```typescript
// src/config/api.ts
export const API_CONFIG = {
  ERPNext: {
    baseUrl: process.env.ERPNEXT_BASE_URL!,
    timeout: 10_000, // ms — ERPNext can be slow on first request
  },
  pagination: {
    defaultPageSize: 20,
    maxPageSize: 100,
  },
} as const;
```

### Pattern: Error Messages
```typescript
// src/copy/errors.ts
export const ERROR_MESSAGES = {
  patient: {
    notFound: (id: string) => `Patient with ID "${id}" was not found.`,
    loadFailed: 'Failed to load patient data. Please try again.',
  },
} as const;
```

---

## 3. Plan Before Act

**Never** write code without a documented plan for anything beyond a trivial single-line fix.

### Rules
- For any feature, refactor, or bug fix affecting >2 files: write a brief plan first.
- Plans must include: **What** changes, **Why**, **Which files**, **Risk / side-effects**.
- State the plan explicitly before touching code (in the chat response or in a `plan.md`).
- Do not begin implementation until the plan is acknowledged.
- If discovery during implementation reveals the plan is wrong, **stop and re-plan** — do not silently deviate.

---

## 4. No Backward Compatibility Without Authorization

**Never** add compatibility shims, deprecated code paths, or legacy support without explicit written approval.

### Rules
- If a breaking change is needed: **ask first**, implement after approval.
- Never add `@deprecated` and keep the old path simultaneously without authorization.
- Never keep both old and new implementations "just in case" — remove the old one.
- Migration is the caller's responsibility; this codebase does not carry dead weight.
- If you discover existing backward-compat code during a task, flag it — do not silently keep it.

---

## 5. SOLID Principles — Mandatory

Every module, class, service, and hook must respect SOLID.

### Single Responsibility
- One file / class / function = one reason to change.
- If you need to say "and" to describe what a function does → split it.

### Open / Closed
- Extend behavior via composition, configuration, or polymorphism — not by modifying existing stable code.
- Prefer strategy pattern and dependency injection over `if/else` chains.

### Liskov Substitution
- Any subtype must be drop-in replaceable for its parent.
- If a method narrows the contract (throws more, returns less) → redesign.

### Interface Segregation
- Prefer many small, focused interfaces over one fat interface.
- Clients must not depend on methods they do not use.

### Dependency Inversion
- Depend on abstractions (interfaces/types), not concrete implementations.
- Inject dependencies — never `import` a concrete service directly into a consumer.

```typescript
// ❌ Tight coupling
import { ERPNextClient } from '@/lib/erpnext/client';

// ✅ Depend on interface
interface PatientRepository {
  findById(id: string): Promise<Patient>;
}
```

---

## 6. Clean Code Standards

- **Names are documentation.** Variable, function, class, and file names must be unambiguous.
- **No abbreviations** unless universally standard (`id`, `url`, `api`, `dto`).
- **Functions ≤ 20 lines** — extract if longer.
- **Max nesting depth: 3** — use early returns, guard clauses.
- **No commented-out code** — delete it; git history preserves it.
- **Every exported function/type has a JSDoc comment** for non-obvious behavior.
- **Co-locate tests** — `foo.ts` → `foo.test.ts` in the same directory.
- **No `any`** — ever. Use `unknown` + type narrowing.

---

## 7. Type Safety is Non-Negotiable

- `strict: true` in `tsconfig.json` — no exceptions.
- All API responses validated with **Zod** at the boundary before use.
- Never trust external data (ERPNext, user input, env vars) until validated.
- Use `satisfies` and `as const` to tighten inference; avoid `as` casts.
- **No Stringly-Typed Cross-Boundary Mappings**: Never represent source-to-target field projections as open `Record<string, string>` maps whose keys fail silently on typo. Constrain mappings with discriminated unions over `keyof TargetSchema` and validate template registrations fail-fast at startup/registration.
- **Semantic Scalar Granularity**: Distinguish domain scalar kinds (`integer`, `decimal`, `percentage`, `ratio`, `date`) instead of flattening quantitative schemas into generic `'number' | 'string'`, ensuring form controls, range validation, and automated extraction share exact precision semantics.

```typescript
// ❌ Trust without validation
const patient = await fetchPatient(id) as Patient;

// ✅ Validate at boundary
const rawData = await fetchPatient(id);
const patient = PatientSchema.parse(rawData); // throws if invalid
```

---

## 8. View/Component Taxonomy & Nested Routing Boundaries

### The "Same Data Object" Tab Test
- **When to use query tabs (`?tab=...`):** ONLY when all tabs operate on the *exact same pre-fetched data object* (e.g., viewing different sections of a single patient's file: General Info vs Medical History).
- **When to use Nested Sub-routes (`/parent/child`):** Whenever views represent distinct domain entities, sub-ledgers (Invoices vs Payments vs Refunds), different database tables, or need independent URLs for bookmarking and side-by-side multi-window comparison.
- **Decompose Legacy Shells First**: Never bolt new nested sub-routes beside an existing monolithic client `*Tabs.tsx` component; migrate the parent container to a Server Layout + nested sub-routes as a prerequisite.

### Component vs View Separation
- `src/components/` is **strictly for reusable, presentational UI widgets** (tables, form controls, modals, badge components, metric cards).
- Full screens, dashboards, or sub-ledgers belong in `app/` routes or `views/` directories.
- Never place full-page screens inside `src/components/...` directly.

### No Presentation Leaks in File Naming
- Domain files, views, and components must be named after **what they are**, not **how they are rendered**.
- ❌ **Forbidden**: `PaymentsTab.tsx`, `InvoicesTab.tsx`, `PatientAccordionItem.tsx`, `BillingModalContent.tsx`.
- ✅ **Required**: `PaymentsLedgerView.tsx`, `InvoicesLedgerView.tsx`, `PatientSummaryCard.tsx`, `BillingForm.tsx`.

### Canonical Form Fields & Design-System Compliance
- **Reuse Shared Field Components**: Phone (`PhoneNumberField`), cascading Country/Governorate/City (`LocationCascadeFields`), dates (`DateInput`), and gender (`GenderSelectorField`) MUST come from `src/components/forms/` or `src/components/ui/`. Raw `<input type="tel">`, raw `<input type="date">`, hardcoded country `<select>` arrays, and free-text-only city inputs are forbidden in patient/customer intake forms.
- **No Off-Theme Modals**: Portal dialogs MUST match the Nutrishift light clinical design system (`#1C3B2B` forest green, `#C59B48` ochre gold, `#FFFFFF` card surface, `#F9F8F6` sand accents) and support both AR (RTL) and EN (LTR) via `src/copy/`. Never embed dark `bg-slate-900` / `bg-blue-600` modals in the light portal.
- **No Silent Schema Field Drops**: Every input field accepted by a form and validated by a Zod schema MUST be persisted or explicitly handled downstream — never silently ignored by the server action.

---

## 9. Automated Pipelines, Concurrency & Multi-Target Sync

1. **Failure Taxonomy for Nondeterministic / External Pipelines**: Every AI, OCR, or external integration flow MUST classify and handle expected domain failures (e.g., unreadable input → explicit manual-entry status), transient infrastructure errors (bounded backoff; never immediate retry loops on HTTP 429 quota exhaustion), and unexpected schema failures (throw with context + Sentry capture).
2. **Schema-Driven Generation**: Derive structured extraction JSON schemas and field prompts automatically from authoritative domain definitions; free-form text hints may only supplement, never replace, typed schemas.
3. **Separate Governance from Side Effects**: State promotion/human verification MUST reside in its own service separate from downstream projection/synchronization services.
4. **Immutable Verification Diff Audit**: Promoting automated/external drafts into canonical records MUST persist an audit snapshot containing original extracted values, human-edited keys, final canonical values, actor identity/role, and timestamp.
5. **Optimistic Concurrency Control**: Multi-actor mutable drafts MUST include a monotonic `version` (or `updated_at`) token verified atomically on update, raising a loud `ConflictError` on stale writes.
6. **Idempotent Multi-Target Sync**: Heterogeneous storage projections (e.g., local SQL + ERPNext) cannot share a transaction. Adapters MUST enforce idempotency keys (`upsert`) and track per-target sync status (`pending | synced | failed`) with isolated per-target retry.
7. **Ad-Hoc / Bypass State Invariants**: Any state machine permitting entry mid-lifecycle (bypassing upstream creation) MUST explicitly specify nullable upstream linkage and downstream billing/ownership invariants in its spec and data model.

---

## 10. Data Fetching & Mutation Protocol (RSC, Route Handlers & Server Actions)

1. **Server Actions Strictly for Mutations**: `'use server'` is reserved exclusively for state mutations (Create, Update, Delete). Calling a Server Action automatically marks the Next.js App Router cache stale and initiates route revalidation.
2. **Never Call Server Actions in `useEffect`**: Calling a Server Action from `useEffect` on component mount creates an infinite revalidation loop (`POST` -> RSC revalidation `GET` -> component remount -> `POST` -> ∞) and continuously tears down SSE/EventSource streams.
3. **Client-Side Read Warming via GET Route Handlers**: Any read query or background warming needed by client components MUST be served via an HTTP `GET` Route Handler (`/api/...`) backed by a pure service in `src/lib/` (never a `'use server'` file), called via `fetch(url, { signal })` with `AbortController` cleanup in `useEffect`. HTTP `GET` requests never trigger Next.js Server Action router revalidation.
4. **Initial Data via Server Components**: Initial page data should always be fetched via React Server Components (RSC) and streamed via `<Suspense>` rather than client-side waterfalls.
