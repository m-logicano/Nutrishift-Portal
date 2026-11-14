# Implementation Plan: Digital vs. Offline Financial Decoupling

**Branch**: `039-digital-offline-financial-decoupling` | **Date**: 2026-11-08 | **Spec**: [specs/039-digital-offline-financial-decoupling/spec.md](spec.md)

**Input**: Feature specification from `/specs/039-digital-offline-financial-decoupling/spec.md`

---

## Summary

Decouple the global digital platform finances (multi-locale website, Stripe subscriptions, standalone digital products, and telehealth) from offline brick-and-mortar clinic finances. Configure dedicated operating Cost Centers (`Global Digital Platform` vs `Physical Clinic Operations`), establish distinct digital income and clearing accounts in ERPNext (`4160`, `4170`, `4180`, `1250`), update the Stripe payment webhook to generate fully reconciled `Sales Invoice` documents, and fix consultation income routing and mode of payment mappings for offline clinics.

---

## Technical Context

**Language/Version**: TypeScript 5.x (`strict: true`), Node.js 20+  
**Primary Dependencies**: Next.js 16 (App Router), Stripe SDK, Zod, Redis (ioredis), Frappe / ERPNext REST API v15  
**Storage**: MariaDB (ERPNext General Ledger), Redis (Distributed locks & Gateway cache)  
**Testing**: Vitest (`pnpm test`), Next.js type-check (`pnpm type-check`)  
**Target Platform**: Next.js Serverless / Node Server Runtime on Vercel / Cloud VPS  
**Project Type**: Full-Stack SaaS Web Service & Clinical Portal  
**Performance Goals**: <500ms webhook processing, Redis caching (1h TTL) for accounting profile  
**Constraints**: Zero silent failures (Fail Loud), No hardcoded strings in code, Non-destructive ERPNext integration, Multi-currency safe (`USD`, `EGP`, `SAR`, `AED`)  
**Scale/Scope**: 7 Regional Variants, 4 Core Subscription Tiers, 112+ Chart of Accounts Nodes  

---

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- [x] **Principle I: Fail Loud**: All accounting errors in webhooks and actions must throw or log explicit alerts. No silent fallback to default accounts or swallowed payment exceptions.
- [x] **Principle II: No Hardcoded Values**: All accounts, cost centers, and currencies configured in `src/config/erpnext.ts` or dynamically resolved through `CompanyAccountingGateway`.
- [x] **Principle III: Plan Before Act**: Plan documented and aligned with `spec.md`, `research.md`, and `data-model.md`.
- [x] **Principle IV: Non-Destructive External Integration**: Uses standard ERPNext `Sales Invoice`, `Payment Entry`, `Mode of Payment`, and `Cost Center` DocTypes without mutating core Frappe schema.
- [x] **Principle V: SOLID Architecture**: `CompanyAccountingGateway` handles profile resolution; webhooks delegate to billing service; UI decoupled from ledger state.
- [x] **Principle VI: Strict Type Safety**: All inputs, webhooks, and ERPNext responses validated strictly with Zod schemas. Zero `any`.
- [x] **Principle VII: Verification Gate**: Must pass `pnpm lint`, `pnpm type-check`, `pnpm test`, and `pnpm build`.

---

## Project Structure

### Documentation (this feature)

```text
specs/039-digital-offline-financial-decoupling/
├── spec.md              # Requirements and prioritized user stories
├── plan.md              # This implementation plan
├── research.md          # Phase 0 architectural decisions & trade-offs
├── data-model.md        # Phase 1 domain entities, schemas & lifecycle
├── contracts/           # Phase 1 interfaces & Zod schemas
│   └── decoupled-invoicing.contract.ts
└── quickstart.md        # Phase 1 validation scenarios & runbook
```

### Source Code Impact

```text
src/
├── app/api/webhooks/payments/
│   └── route.ts                               # Update: Generate Sales Invoice on Stripe checkout
├── config/
│   └── erpnext.ts                             # Update: Centralize digital account constants & cost centers
├── modules/billing/
│   ├── domain/
│   │   └── accounting.types.ts                # Update: Add digital cost center and account types
│   ├── infrastructure/
│   │   └── company-accounting.gateway.ts      # Update: Add telehealth & consultation regex matching
│   ├── service.ts                             # Update: Create digital checkout invoice service method
│   └── __tests__/
│       └── company-accounting.test.ts         # Update: Add tests for digital vs in-clinic routing
```

---

## Implementation Phases

### Phase 0: Research & Decisions (Completed)
- Resolved Cost Centers hierarchy: `Physical Clinic Operations - NS` vs `Global Digital Platform - NS`.
- Resolved Stripe checkout invoicing: Two-step transaction (`Sales Invoice` + linked `Payment Entry`).
- Resolved multi-currency exchange rate handling for global checkouts.

### Phase 1: Design & Contracts (Completed)
- Formulated `data-model.md`, `decoupled-invoicing.contract.ts`, and `quickstart.md`.
- Re-evaluated Constitution gates: All green.

### Phase 2: Execution (Ready for Tasks & Implementation)
1. Configure ERPNext:
   - Create Cost Centers `Physical Clinic Operations - NS` and `Global Digital Platform - NS`.
   - Create accounts: `1250` (Stripe Clearing), `2175` (Deferred Subscriptions), `4160` (Telehealth), `4170` (Digital Subscriptions), `4180` (Digital Products), `5125` (Telehealth Splits), `5135` (Stripe Fees).
   - Update `Company/Nutrishift` default income account to `4115 - In-Clinic Consultation Fees - NS`.
   - Map `Wire Transfer` in `Mode of Payment` to `1210 - Banque Misr Operating Account - NS`.
2. Update Portal Code:
   - Update `src/config/erpnext.ts` with cost centers and account identifiers.
   - Update `CompanyAccountingGateway` to support digital cost centers and resolve `كشف`, `استشارة`, and `telehealth`.
   - Update `src/modules/billing/service.ts` to implement `recordDigitalCheckoutInvoice`.
   - Update `src/app/api/webhooks/payments/route.ts` to create `Sales Invoice` on Stripe checkout completion.
3. Automated Tests & Quality Gate:
   - Run unit tests in `src/modules/billing/__tests__/`.
   - Run full verification: `pnpm lint && pnpm type-check && pnpm test && pnpm build`.
