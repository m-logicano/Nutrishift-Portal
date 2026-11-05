<!--
Sync Impact Report
- Version change: 1.0.0 → 1.0.1 (Patch: Generalize Principle IV)
- List of modified principles:
  - Renamed/Generalized: IV. ERPNext Extension via Custom Fields (Dual-Field Architecture) → IV. Non-Destructive External Integration (Open/Closed for Vendor Systems)
- Added sections: None
- Removed sections: None (Removed feature-specific DocType and field references in favor of universal vendor integration governance)
- Follow-up TODOs: None
-->

# Nutrishift Clinic Portal Constitution

## Core Principles

### I. Fail Loud (Never Silent Fallbacks)
Every unexpected state, failed transition, or API exception MUST surface immediately, visibly, and contextually to the user. Silent `catch` blocks, empty fallback operators (`?? ''`, `|| []`, `?? 0`) that mask underlying failures, and unnotified optimistic rollbacks are strictly forbidden. If an operation fails, the system must log complete context (file, action, target entity, error details) and display an explicit error alert or toast to the operator.

### II. No Hardcoded Values (Centralized Configuration & Copy)
No magic strings, numbers, API endpoints, timeouts, status labels, or hardcoded thresholds are permitted inline. All environment configuration must reside in `.env`, all domain constants and thresholds in `src/config/`, and all UI messages, error strings, and Arabic localization in `src/copy/` or dedicated i18n dictionaries.

### III. Plan Before Act (Documented Alignment Before Execution)
No code touching more than one file may be written without a stated plan covering: What changes, Why, Affected files, and Risks. Implementation must strictly align with design artifacts (`spec.md`, `plan.md`, `tasks.md`). If runtime discovery invalidates an active plan, execution must stop immediately for re-planning.

### IV. Non-Destructive External Integration (Open/Closed for Vendor Systems)
Treat third-party and upstream core platforms (ERPNext, payment processors, external services) as immutable upstream dependencies. Never mutate vendor core schemas, core DocType select options, or monkey-patch framework enums via property setters. All external system extensions MUST be achieved non-destructively through standard vendor extension points (e.g., custom fields prefixed with `custom_*`, metadata, webhooks) paired with adapter-level translation in the application layer. Core vendor invariants, standard reports, native controllers, and future migration/upgrade paths (`bench migrate`) must remain 100% intact and uncompromised.

### V. SOLID Architecture & View-Component Separation
Every service, component, and action must adhere strictly to Single Responsibility and Dependency Inversion. Presentation components in `src/components/` must remain reusable and decouple from full-screen view state. Screen-level workflows and ledgers belong in Next.js App Router route folders (`views/` or `app/`). In-page query tabs (`?tab=...`) are only permitted when views share the exact same pre-fetched data object; distinct ledgers and entities must use nested sub-routes.

### VI. Strict Type Safety & Boundary Validation
TypeScript `strict: true` is non-negotiable. The use of `any` is strictly prohibited (use `unknown` with runtime type narrowing). All external inputs—including user forms, server action payloads, and raw responses from ERPNext REST APIs—MUST be validated at the boundary using Zod schemas before entering the domain layer.

### VII. Test-Driven Verification & Quality Gate
All domain logic, state machines, financial calculators, and API adapters must be backed by automated unit and integration tests co-located with their respective modules. Before any code is merged or declared complete, the full verification gate MUST pass with zero warnings or failures:
`pnpm lint && pnpm type-check && pnpm test && pnpm build`.

## Technology Constraints & MariaDB Invariants

- **Runtime & Framework**: Next.js 16 (App Router), React 19, TypeScript 5.x.
- **Backend & Storage**: ERPNext Healthcare v15 (MariaDB), Redis 6379 (distributed slot holds and atomic queue sequences).
- **SQL / MariaDB Datetime Formatting**: MariaDB `DATETIME` columns strictly reject ISO-8601 strings containing `'T'`, milliseconds, or `'Z'`. All datetime values passed to ERPNext/MariaDB must be formatted as `YYYY-MM-DD HH:mm:ss` anchored to clinic local time (`Africa/Cairo`).
- **Concurrency & Distributed Locking**: Critical concurrent operations and scarce resource reservations must acquire atomic Redis NX locks with bounded TTLs to prevent race conditions across distributed clients.

## Development Workflow & Quality Gates

1. **Understand**: Review specifications, data models, and contracts before writing code.
2. **Plan**: Write explicit architectural plans and await acknowledgment.
3. **Execute**: Build test-first, following clean code rules (functions ≤ 20 lines, max nesting depth 3).
4. **Verify**: Execute automated test suites and verify complete scenario pass.
5. **Document**: Synchronize specs, tasks, and update JSDoc for any public APIs.

## Governance

This Constitution is the supreme authority governing engineering practices within the Nutrishift Clinic Portal repository. It supersedes informal agreements, ad-hoc shortcuts, and individual preferences.
- All Pull Requests and automated reviews must explicitly verify compliance with these Core Principles.
- Proposed amendments to this Constitution require formal documentation, version increments, and explicit authorization.
- Versioning adheres to Semantic Versioning:
  - **MAJOR**: Fundamental changes or redefinition of non-negotiable principles.
  - **MINOR**: Addition of new principles, architectural sections, or operational rules.
  - **PATCH**: Typographical fixes, wording refinements, and non-semantic clarifications.

**Version**: 1.0.1 | **Ratified**: 2026-11-04 | **Last Amended**: 2026-11-04
