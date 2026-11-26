<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

---

# AGENTS.md — Orchestrator

> This file is the **entry point** for all agent rules.
> It contains only global, non-negotiable directives.
> Detailed rules live in `.agents/rules/` and are referenced by context below.
> **Always read the relevant subfile before acting.**

---

## Communication

- **Always reply in English.** Arabic or any other language only if the user explicitly requests it.
- Reference codebase `mdiprove-local` is **read-only**. Never edit it. See `.agents/rules/project-context.md`.

---

## Rule Index — Read Before Acting

| Context | File | When to Read |
|---|---|---|
| Starting any task | [`.agents/rules/workflow.md`](.agents/rules/workflow.md) | **Always — first thing** |
| Writing any code | [`.agents/rules/engineering-principles.md`](.agents/rules/engineering-principles.md) | Every implementation task |
| Choosing patterns | [`.agents/rules/code-patterns.md`](.agents/rules/code-patterns.md) | Before designing components, hooks, or API calls |
| Anything touching auth, patient data, ERPNext keys | [`.agents/rules/security.md`](.agents/rules/security.md) | All security-sensitive work |
| Stack, folder layout, integrations | [`.agents/rules/project-context.md`](.agents/rules/project-context.md) | Architecture decisions, new file creation |
| Architecture mistakes & anti-patterns | [`.agents/rules/architectural-errors-log.md`](.agents/rules/architectural-errors-log.md) | Before designing multi-view features, data fetching, folder structure, **or reviewing/planning any refactor of misplaced code** |

---

## Non-Negotiable Rules (Summary)

These apply everywhere, always. Full details in the subfiles above.

### 🔴 Fail Loud
Never use silent fallbacks. Every error must surface immediately.
`null ?? 'default'` that masks a real bug is forbidden.
→ Full rules: `engineering-principles.md §1`

### 🔴 No Hardcoded Values
No magic strings, URLs, timeouts, or limits inline in code.
Everything goes in `src/config/` or `src/copy/`.
→ Full rules: `engineering-principles.md §2`

### 🔴 Plan Before Act
State a plan before writing code for anything touching more than one file.
Wait for acknowledgment. Do not deviate silently.
→ Full rules: `workflow.md §Plan`

### 🔴 No Backward Compatibility Without Authorization
Breaking changes require explicit written approval before implementation.
Ask first — always.
→ Full rules: `engineering-principles.md §4`

### 🔴 SOLID Principles
Every module respects Single Responsibility, Open/Closed, Liskov, Interface Segregation, Dependency Inversion.
→ Full rules: `engineering-principles.md §5`

### 🔴 Nested Routes Over Query Tabs for Independent Views
Never use in-page tabs (`?tab=...`) for distinct domain entities or separate ledgers (Invoices vs Payments vs Refunds). Use Next.js App Router Nested Routes (`/invoices`, `/payments`, etc.) so views can be bookmarked, opened side-by-side, and streamed via Server Components without overfetching. Tabs are only permitted when views share the exact same pre-fetched data object.
→ Full rules: `engineering-principles.md §8` and `architectural-errors-log.md #001`

### 🔴 Components vs Views Separation & No Presentation-Coupled Names
`src/components/` is strictly for reusable UI widgets (tables, cards, dialogs, buttons). Full-screen views belong in route folders or `views/`. Never name files after visual presentation mechanisms (no `*Tab.tsx`, `*AccordionItem.tsx`). Name by business domain (e.g., `PaymentsLedgerView.tsx`).
→ Full rules: `engineering-principles.md §8`

### 🔴 Clean Code
`strict: true`. No `any`. Functions ≤20 lines. Max nesting depth 3. No commented-out code.
→ Full rules: `engineering-principles.md §6–7`

### 🔴 No "Dependency Shield" in Architectural Refactors
When fixing misplaced code, **never use existing consumers as a reason to keep the wrong placement**.
A consumer that reads from the wrong location is itself wrong and must be fixed as part of the same refactor.
Relabeling misplaced parameters or adding comments is not a fix — it is concealment.
→ Full rules: `architectural-errors-log.md #002` (Rules 5–8)

### 🔴 Fix the Legacy Shell Before Adding Nested Sub-Routes
Never bolt clean nested routes alongside a monolithic legacy `*Tabs.tsx` / `?tab=...` container. Decompose the parent shell into a Server Layout + nested sub-routes first so two competing navigation paradigms never coexist.
→ Full rules: `architectural-errors-log.md` (Rule 9)

### 🔴 Port/Registry Pattern Over Stringly-Typed Dispatch
Never use `Record<string, string>` cross-boundary field maps, magic formula/processor selector strings, inline copies of centralized config unions, or string-matched `switch` imports across adapters. Use Port interfaces, self-registering Adapter/Function Registries, and typed discriminated unions.
→ Full rules: `engineering-principles.md §2, §5, §7` and `code-patterns.md`

### 🔴 Failure Taxonomy, Optimistic Locking & Idempotent Multi-Target Sync
Every AI or external integration pipeline must derive extraction schemas dynamically from authoritative domain definitions and handle expected, transient/429, and unexpected failures explicitly. Multi-actor drafts require optimistic locking + immutable verification diff audits. Cross-store projections must separate governance verification from sync, enforce idempotency keys, and track per-target sync state.
→ Full rules: `engineering-principles.md §9` and `code-patterns.md`

### 🔴 Canonical Reusable Form Controls & Portal Design-System Compliance
Never hand-roll raw `<input type="tel">`, raw `<input type="date">`, hardcoded country `<select>` lists, free-text-only city inputs, or ad-hoc `useState` validation. Always use `react-hook-form` + `zodResolver` + `formatZodError` and the canonical shared fields (`PhoneNumberField`, `LocationCascadeFields`, `DateInput`, `GenderSelectorField`). All portal modals must follow Nutrishift's light clinical theme (`#1C3B2B` forest / `#C59B48` ochre / white surface) with centralized AR/EN `src/copy/`, and every shell migration must audit all child modals it opens.
→ Full rules: `code-patterns.md §Form Pattern`, `engineering-principles.md §8`, and `architectural-errors-log.md #006`

### 🔴 Normalized Entity Ownership & Native ERPNext DocType Audit
Never store commercial lifecycle or 1-to-many contract data (subscriptions, plans, expiry dates) as flat `custom_*` fields on `Patient` (clinical EHR) or `Customer`. `Customer` owns native ERPNext `Subscription` records (`party_type = 'Customer'`, `party = customerId`, `plans[]` → `Subscription Plan`); `Patient` links to `Customer`. Always audit native ERPNext DocTypes before adding any `custom_*` field, and batch-hydrate subscriptions through `CustomerSubscriptionPort`.
→ Full rules: `architectural-errors-log.md #007` (Rule 14)

### 🔴 Server Actions Are for Mutations Only; Never Call Server Actions for Read Warming in Effects
Never use a Server Action (`'use server'`) for read queries, initial data loading, or background cache warming in `useEffect`. Server Actions carry mutation semantics in Next.js App Router and trigger automatic router revalidation / RSC refresh (`POST` followed by `GET`), creating infinite revalidation ping-pong loops and tearing down SSE streams (`EventSource`). All background warming and client-side reads MUST use HTTP `GET` Route Handlers (`/api/...`) backed by pure services in `src/lib/` or Server Component props.
→ Full rules: `architectural-errors-log.md #008` (Rule 15), `engineering-principles.md §10`, and `code-patterns.md §Server Actions`

---

## Verification Gate

Before declaring any task complete, run:
```bash
pnpm lint && pnpm type-check && pnpm test && pnpm build
```
All must pass. No exceptions.
