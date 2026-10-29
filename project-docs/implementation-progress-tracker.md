# Nutrishift Portal — Implementation Progress Tracker
## Modular Monolith with Typed Contracts

> **Plan Reference**: [modular-monolith-staged-implementation-plan.md](file:///c:/wamp64/www/Nutrishift-Portal/project-docs/modular-monolith-staged-implementation-plan.md)  
> **Architecture Style**: Monolith-First Modular Monolith (Next.js 16 + ERPNext + Redis + BullMQ)  
> **Last Updated**: 2026-10-29 (Verified & Audited)

---

## Overall Status Summary

| Stage | Title | Target Timeline | Status | Completed Tasks |
|:---|:---|:---:|:---:|:---:|
| **Stage 0** | 🔴 Security Fixes (Critical) | 2–3 days | 🟢 COMPLETED | 5 / 5 |
| **Stage 1** | 🔵 Module Structure + Redis Client | 3–4 days | 🟢 COMPLETED | 8 / 8 |
| **Stage 2** | 🟢 Subscriptions + Stripe Payments | ~2 weeks | 🟢 COMPLETED | 8 / 8 |
| **Stage 3** | 🟣 BullMQ + Notification System | ~1.5 weeks | 🟢 COMPLETED | 6 / 6 |
| **Stage 4** | 🟠 AI Nutritionist with Streaming | ~2 weeks | 🟢 COMPLETED | 5 / 5 |
| **Stage 5** | ⚫ Hardening & Production Monitoring | ~1 week | 🟢 COMPLETED | 5 / 5 |

---

## Stage 0: Security Fixes (Critical)
*Focus: Session typing without insecure casts, fail-closed HMAC webhook verification, admin credential awareness.*

- [x] **Task 0.1**: Install audit dependency (`better-npm-audit`) and configure `audit` script in `package.json`
- [x] **Task 0.2**: Create `src/lib/auth/guards.ts` with typed `requireAuth()` & `requireRole()`
- [x] **Task 0.3**: Refactor all portal pages & server actions to consume `requireAuth()`:
  - [x] `src/app/(portal)/dashboard/page.tsx`
  - [x] `src/app/(portal)/packages/page.tsx`
  - [x] `src/app/(portal)/layout.tsx`
  - [x] `src/app/(portal)/measurements/page.tsx`
  - [x] `src/app/(portal)/appointments/page.tsx`
  - [x] `src/app/(portal)/diet-plan/page.tsx`
  - [x] `src/app/(portal)/settings/page.tsx`
  - [x] `src/actions/portal.ts`
- [x] **Task 0.4**: Harden ERPNext webhook with constant-time HMAC / secret verification & fail-closed in `src/app/api/webhooks/erpnext/route.ts`
- [x] **Task 0.5**: Add explicit development warnings for Admin credential fallback in `src/lib/erpnext/client.ts`
- [x] **Stage 0 Verification**: Run `pnpm build` / typecheck with 0 errors.

---

## Stage 1: Module Structure + Redis Client
*Focus: Setting up Redis connection, atomic idempotency locks, token-bucket rate limiter, clinical domain module, and centralized errors.*

- [x] **Task 1.1**: Install `ioredis` and `@types/ioredis`
- [x] **Task 1.2**: Create module directories (`src/modules/*` and `src/lib/redis/`, `src/lib/queue/`)
- [x] **Task 1.3**: Create Redis singleton client in `src/lib/redis/client.ts`
- [x] **Task 1.4**: Create atomic idempotency service in `src/lib/redis/idempotency.ts`
- [x] **Task 1.5**: Create Redis token-bucket rate limiter in `src/lib/redis/rate-limit.ts`
- [x] **Task 1.6**: Migrate clinical calculation engine to `src/modules/clinical/` with direct consumer imports
- [x] **Task 1.7**: Create centralized error hierarchy in `src/lib/errors.ts`
- [x] **Task 1.8**: Document Redis env variables in `.env.example`
- [x] **Stage 1 Verification**: Verify Redis connectivity and clinical formula functionality.

---

## Stage 2: Subscriptions + Stripe Payments
*Focus: End-to-end checkout, entitlement engine (pure function), Stripe webhook with idempotency, ERPNext immutable Payment Entry creation.*

- [x] **Task 2.1**: Install `stripe` SDK
- [x] **Task 2.2**: Define subscription contracts, plan catalog, and pure `computeEntitlements()` function in `src/modules/subscriptions/`
- [x] **Task 2.3**: Build Stripe checkout session creator & webhook signature verifier in `src/modules/payments/`
- [x] **Task 2.4**: Implement ERPNext Payment Entry write adapter in `src/modules/billing/service.ts` (docstatus=1 immutable)
- [x] **Task 2.5**: Create payment webhook route in `src/app/api/webhooks/payments/route.ts`
- [x] **Task 2.6**: Create checkout server action in `src/actions/billing.ts` (`initiateCheckoutAction` & `initiateCheckoutFormAction`)
- [x] **Task 2.7**: Upgrade `src/app/(portal)/packages/page.tsx` with live checkout forms and dynamic catalog from `PLANS`
- [x] **Task 2.8**: Exclude API payment webhook route from auth middleware (`src/proxy.ts`)
- [x] **Stage 2 Verification**: End-to-end test checkout & webhook idempotency in Stripe test mode.

---

## Stage 3: BullMQ + Notification System
*Focus: Multi-tier priority queue (P1/P5/P10), email/SMS/WhatsApp dispatchers, templates, and standalone worker process.*

- [x] **Task 3.1**: Install `bullmq` and `resend`
- [x] **Task 3.2**: Configure BullMQ queues in `src/lib/queue/client.ts` with lazy proxy for safe Next.js static builds
- [x] **Task 3.3**: Create notification module with types, priorities, and template renderer in `src/modules/notifications/`
- [x] **Task 3.4**: Implement BullMQ worker in `src/lib/queue/workers.ts` (isolated from `server-only` to support CLI execution)
- [x] **Task 3.5**: Add `pnpm worker` and `pnpm worker:prod` to `package.json`
- [x] **Task 3.6**: Wire payment receipt notification dispatch into payment webhook
- [x] **Stage 3 Verification**: Verify priority processing, worker auto-retries, and dead letter queue behavior.

---

## Stage 4: AI Nutritionist with Streaming
*Focus: Gemini SDK integration, token-budget enforcement via Redis, SSE streaming route, and interactive clinical UI.*

- [x] **Task 4.1**: Install `@google/genai` SDK
- [x] **Task 4.2**: Implement Gemini streaming adapter and Redis token quota guardrail in `src/modules/ai/`
- [x] **Task 4.3**: Create SSE streaming route in `src/app/api/ai/consult/route.ts`
- [x] **Task 4.4**: Build clinical consultation interface at `src/app/(portal)/ai-consult/page.tsx` & add navigation item to `Sidebar.tsx`
- [x] **Task 4.5**: Add `GEMINI_API_KEY` to environment templates
- [x] **Stage 4 Verification**: Verify TTFT < 800ms, token quota rejection (429), and RTL rendering.

---

## Stage 5: Hardening & Production Monitoring
*Focus: Sentry error capture, Bull Board / queue dashboard API, system health checks, and server action rate-limiting.*

- [x] **Task 5.1**: Install and configure `@sentry/nextjs` (`sentry.client.config.ts`, `sentry.server.config.ts`, `sentry.edge.config.ts`)
- [x] **Task 5.2**: Add admin queue monitoring API route at `src/app/api/admin/queues/route.ts` with BullMQ metrics and admin RBAC gate
- [x] **Task 5.3**: Create `/api/health` system health-check endpoint (verifies Redis + ERPNext ping)
- [x] **Task 5.4**: Add rate-limiting guards to `src/actions/portal.ts` (`submitMeasurementAction`)
- [x] **Task 5.5**: Complete production deployment checklist and `.env.example` audit
- [x] **Stage 5 Verification**: Full production build verification with 0 errors across 20/20 routes.

---

## Environment & Infrastructure Connections (Verified 2026-10-29)

- [x] **Local WSL2 Redis**: `redis://127.0.0.1:6379` configured for `.env.local` (<0.1ms latency, full environment isolation). Verified with `ioredis` ping & read/write.
- [x] **Production Contabo VPS Redis**: Configured in `.env.production` via Tailscale Mesh (`redis://:***@100.79.142.75:6379`). Verified with `ioredis` and `BullMQ`.
- [x] **Stripe Integration**: Both Test (`.env.local`) and Live (`.env.production`) configured and verified with Stripe API.
- [x] **Gemini AI Nutritionist**: API key verified against `gemini-3.8-flash`. Activated in both `.env.local` and `.env.production`.
- [x] **Next.js 16 Production Build**: Compiled and generated 20/20 routes with 0 errors.
