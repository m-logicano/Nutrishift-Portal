# Business Logic Upgrade Plan
### Nutrishift Portal — Legacy HMS → Clean Next.js Architecture

> [!IMPORTANT]
> This plan extracts **pure business capabilities** from the legacy Laravel HMS. No field names, controller names, or Laravel patterns are copied. Every feature is re-thought for your **Next.js + ERPNext + Stripe + Redis + BullMQ** stack.

---

## What We Analyzed

| Legacy Module | Business Capability Extracted |
|---|---|
| `appointments_visits` | Scheduling, slot validation, real-time queue, visit lifecycle |
| `services_packages` | Product catalog, bundle pricing, price-locking at booking |
| `invoicing` | Line-item billing, refunds, partial payment states |
| `accounting` | Double-entry ledger, income/expense, financial accounts |
| `payments` | Multi-gateway, idempotency, immutable ledger, circuit breaker |
| `subscriptions_plans` | State machine, proration, trial logic, entitlement engine |
| `communication` | Omni-channel routing, fallback, priority queues, templates |
| `ai_center` | Multi-step flow orchestration, quota tracking, cost control |
| `doctors` | Provider profiles, service customization, schedule management |
| `users` | Tenant onboarding, RBAC, auto-provisioning, polymorphic ownership |

---

## Current Architecture — What You Already Have ✅

Your portal is already ahead of the legacy system in many architectural areas:

```
src/
├── modules/
│   ├── ai/            ✅ Gemini streaming, daily token quota via Redis
│   ├── billing/       ✅ Idempotent payment entry to ERPNext double-entry
│   ├── clinical/      ✅ BMI / WHtR / BMR formulas, ERPNext vital signs
│   ├── notifications/ ✅ BullMQ async queues, priority levels, Resend email
│   ├── payments/      ✅ Stripe checkout, webhook signature verification
│   └── subscriptions/ ✅ State machine, entitlements, plan catalog
├── lib/
│   ├── redis/         ✅ Idempotency locks, atomic rate-limiting
│   ├── queue/         ✅ BullMQ with DLQ, exponential backoff
│   ├── erpnext/       ✅ Typed ERPNext client, services, formulas
│   └── auth/          ✅ Guards, ERPNext login, Google sync
```

---

## Gap Analysis — What's Missing 🔴

### GAP 1 — Appointment & Visit Lifecycle Engine
**Business Logic Extracted:**
- Patient selects a nutritionist → system checks availability windows (schedule + existing bookings)
- Appointment has a locked price+duration snapshot at booking time (prevents price drift)
- Visit status progression: `Pending → Confirmed → Started → In Progress → Completed`
- Real-time queue position recalculation when a consultation runs over
- Auto-generate invoice when appointment is confirmed

**What you have:** An `appointments` page and ERPNext calls — no local engine, no slot validation, no queue math.

---

### GAP 2 — Service & Package Catalog with Price Snapshotting
**Business Logic Extracted:**
- Catalog of bookable services (nutrition consultation, body analysis, etc.)
- Bundled packages with fixed or percentage discount applied to summed service prices
- Nutritionist-specific price overrides (e.g. Dr. Sara charges more for consultations)
- At booking: snapshot the exact price+duration so future catalog changes don't break history

**What you have:** A `packages` page that fetches ERPNext items — no local pricing engine, no snapshot concept.

---

### GAP 3 — Refund & Invoice Lifecycle
**Business Logic Extracted:**
- Invoice with line items (service name, quantity, price, subtotal)
- Global discount at invoice level
- Refund states: `Pending → Paid → Partial Refund → Total Refund`
- Refundable amount = total paid − already refunded
- Immutable: refunds are new compensating records, not invoice edits

**What you have:** `recordPayment()` posts a Payment Entry to ERPNext — but no refund engine, no local invoice status tracking.

---

### GAP 4 — Subscription Proration Engine
**Business Logic Extracted:**
- When switching plans mid-cycle: calculate unused days value from current plan
- If unused value covers the new plan cost → extend `ends_at` without charging
- If insufficient → charge only the difference
- Trial: only granted once per patient ever (check if `trial_used` flag is set)
- Manual payment approval flow (admin approves cash payments to activate subscription)

**What you have:** A Stripe checkout that creates a new session. No proration math, no trial-once guard, no manual approval flow.

---

### GAP 5 — Omni-Channel Communication Router
**Business Logic Extracted:**
- Abstract layer: system fires a `NotificationEvent` (e.g. `appointment_confirmed`) with context
- Rules engine: maps events → channels (Email, SMS, WhatsApp) based on patient preferences
- Fallback: if primary provider fails, auto-route to secondary
- Priority queues: OTP/payment = priority 1, reminders = 5, marketing = 10
- Dead Letter Queue inspection for failed messages
- Delivery receipts update message status back to the system

**What you have:** BullMQ notification queue + Resend email, but no omni-channel router, no SMS/WhatsApp provider abstraction, no patient preference routing, no fallback.

---

### GAP 6 — AI Flow Orchestration (Multi-Step Chains)
**Business Logic Extracted:**
- Chain multiple AI steps: Extract → Analyze → Transform → Format
- Each step can conditionally execute based on previous output
- Per-step retry with exponential backoff
- Cost tracking: input tokens × rate + output tokens × rate = cost per call
- Real-time streaming back to the client via SSE/WebSocket with a `job_id`
- Semantic caching: before calling LLM, check if same prompt was run recently (cache hit)

**What you have:** Single-turn `streamClinicalConsultation()` with Gemini — no multi-step chains, no cost tracking, no semantic cache, no job_id async model.

---

### GAP 7 — Provider / Nutritionist Profile Engine
**Business Logic Extracted:**
- Nutritionist profile: specialty, working schedule (days+hours), breaks, holidays
- Break/holiday validation: cannot add if an existing confirmed appointment overlaps
- Service customization per nutritionist: price override, duration override, availability toggle
- Financial account auto-provisioned when nutritionist is created (for payroll tracking)

**What you have:** ERPNext holds doctor/practitioner data — but no local profile engine, no schedule management, no customization layer.

---

### GAP 8 — Internal Financial Ledger (Income/Expense Tracker)
**Business Logic Extracted:**
- Standalone income categories (e.g. Supplement Sales, Workshop Fees)
- Standalone expense categories (e.g. Rent, Utilities, Marketing)
- Linked to Chart of Accounts (debit/credit) — not just invoice payments
- Exportable reports for auditing
- Admin dashboard showing daily/weekly P&L summary

**What you have:** Payment entries go directly to ERPNext — but no local income/expense classification or reporting view.

---

## Implementation Plan

### Phase 1 — Core Booking Engine (Highest Clinical Value)
*Gaps: 2, 1, 3*

#### 1A. Service Catalog & Price Snapshotting
**New directory:** `src/modules/catalog/`

```
src/modules/catalog/
├── types.ts        — ServiceItem, Package, PriceSnapshot interfaces
├── pricing.ts      — computePackagePrice(), applyProviderOverride(), snapshotPrice()
├── service.ts      — ERPNext catalog fetchers (cached, tagged)
└── index.ts
```

**Key logic to build:**
- `computePackagePrice(packageId, providerId)` — sum service prices → apply provider overrides → apply bundle discount → return `{ finalPrice, duration, breakdown }`
- `snapshotPrice(productId, providerId)` — lock computed price+duration into an immutable record at booking time
- Cache catalog reads with `unstable_cache` + ERPNext tags; invalidate on catalog update webhook

#### 1B. Appointment Booking & Slot Engine
**New directory:** `src/modules/appointments/`

```
src/modules/appointments/
├── types.ts           — Appointment, Visit, SlotWindow, QueuePosition interfaces
├── slots.ts           — getAvailableSlots(), validateSlotAvailability()
├── booking.ts         — bookAppointment() action
├── queue.ts           — computeQueuePosition(), recalculateQueue()
├── visit-lifecycle.ts — startVisit(), completeVisit(), cancelVisit()
└── invoice.ts         — generateAppointmentInvoice() on confirmation
```

**Key logic to build:**
- `getAvailableSlots(providerId, date, durationMinutes)` — query ERPNext schedule → subtract existing appointments + breaks + holidays → return open windows
- `validateSlotAvailability(slot, providerId)` — atomic check before final commit (prevents race condition via Redis lock)
- `bookAppointment(...)` — validate → snapshot price → create ERPNext appointment → enqueue confirmation notification
- `computeQueuePosition(appointmentId)` — real-time wait = `Σ(remaining visits × avg actual duration today)`
- `generateAppointmentInvoice(appointmentId)` — uses snapped price, creates ERPNext Sales Invoice

#### 1C. Refund Engine
**New file:** `src/modules/billing/refund.ts`

**Key logic to build:**
- `computeRefundableAmount(invoiceId)` — `totalPaid − alreadyRefunded`
- `processRefund(invoiceId, amount, reason)` — validates refundable amount → posts ERPNext credit note (immutable compensating entry) → updates invoice status

---

### Phase 2 — Subscription & Billing Upgrade
*Gap: 4*

**Extend:** `src/modules/subscriptions/`

```
src/modules/subscriptions/
├── proration.ts      — computeProration(), calculateUnusedValue()
├── trial.ts          — isTrialEligible(), markTrialUsed()
├── manual-payment.ts — createManualPaymentRequest(), approveManualPayment()
└── [existing files remain]
```

**Key logic to build:**
- `computeProration(currentPlan, currentEndsAt, newPlan)` — `unusedDays / totalDays × paidAmount` → determine net charge delta
- `isTrialEligible(patientId)` — check ERPNext patient record for `trial_used` flag; mark used after granting trial
- `createManualPaymentRequest(patientId, planId)` — create pending local record → notify admin queue
- `approveManualPayment(requestId)` — admin Server Action → transition `pending_manual → active` → fire `subscription_activated` event

---

### Phase 3 — Communication Router
*Gap: 5*

**New directory:** `src/modules/communications/`

```
src/modules/communications/
├── types.ts            — Channel, Provider, RoutingRule, MessageStatus interfaces
├── router.ts           — resolveChannel(), selectProvider(), routeMessage()
├── providers/
│   ├── resend.ts       — [wrap existing with standard interface]
│   ├── twilio.ts       — SMS provider adapter
│   └── whatsapp.ts     — WhatsApp Business API adapter
├── preferences.ts      — getPatientChannelPreference(), updatePreference()
├── fallback.ts         — CircuitBreaker, tryWithFallback()
└── events.ts           — NotificationEvent registry, event → channel mapping rules
```

**Key logic to build:**
- `routeMessage(event, context, patientId)` — look up patient preference → select channel → select provider → queue with priority
- `tryWithFallback(providers, message)` — try primary → on failure, trip circuit breaker → route to secondary
- `CircuitBreaker` — tracks consecutive failures per provider; auto-opens after threshold; auto-resets after cool-down
- `NotificationEvent` registry — declarative map of `event_code → { defaultChannel, priority, templateKey }`

---

### Phase 4 — AI Flow Engine
*Gap: 6*

**Extend:** `src/modules/ai/`

```
src/modules/ai/
├── flow/
│   ├── types.ts         — FlowDefinition, Step, StepResult, FlowContext interfaces
│   ├── executor.ts      — executeFlow(), runStep(), evaluateCondition()
│   ├── steps/
│   │   ├── prompt.ts    — PromptStep: renders template vars → calls Gemini
│   │   ├── transform.ts — TransformStep: JSON manipulation, field extraction
│   │   └── condition.ts — ConditionStep: evaluate context → branch/skip
│   ├── cost-tracker.ts  — trackTokenCost(), getSessionCost()
│   └── cache.ts         — SemanticCache (Redis hash keyed on prompt fingerprint)
├── gemini.ts            — [existing]
├── quota.ts             — [existing]
└── types.ts             — [existing]
```

**Key logic to build:**
- `executeFlow(flowDef, input)` — iterate steps in order → merge outputs into shared context → handle conditional skip → retry on failure → return final output + cost
- `SemanticCache.lookup(promptHash)` — Redis GET with SHA-256 of (systemPrompt + userPrompt) → return cached response on hit, save on miss
- `trackTokenCost(modelId, inputTokens, outputTokens)` — `cost = (input × inputRate) + (output × outputRate)` per model rate config
- Async API model: `POST /api/ai/flow/execute` → returns `{ jobId }` → client subscribes to SSE `/api/ai/flow/status/[jobId]`

---

### Phase 5 — Provider Profile Engine
*Gap: 7*

**New directory:** `src/modules/providers/`

```
src/modules/providers/
├── types.ts          — ProviderProfile, Schedule, Break, Holiday interfaces
├── schedule.ts       — getProviderSchedule(), validateBreakConflict()
├── customizations.ts — getServiceCustomization(), upsertCustomization()
└── service.ts        — ERPNext practitioner data syncing
```

---

### Phase 6 — Internal Finance Dashboard
*Gap: 8*

**New directory:** `src/modules/finance/`

```
src/modules/finance/
├── types.ts      — IncomeRecord, ExpenseRecord, LedgerEntry interfaces
├── ledger.ts     — recordIncome(), recordExpense(), getLedgerSummary()
├── reports.ts    — getDailyPL(), getMonthlyReport(), exportToCSV()
└── categories.ts — Income/Expense category registry
```

---

## Architecture Decisions

### Decision 1: Where Does State Live?

| Data | Storage | Reason |
|---|---|---|
| Appointment bookings | ERPNext (primary) + local cache | ERPNext is the system of record |
| Price snapshots | ERPNext custom doctype | Immutable, auditable |
| Queue positions | Redis (ephemeral) | High-write, real-time; recalculated daily |
| AI flow executions | ERPNext or local DB | Audit trail for cost accounting |
| Communication logs | Redis streams (hot) + ERPNext (cold) | Avoid bloating primary DB |

### Decision 2: Action Pattern — No God Services

Each business operation = one `Action` function with single responsibility:

```typescript
// ✅ Clean single-responsibility action
export async function bookAppointmentAction(input: BookingInput): Promise<BookingResult> {
  const slot   = await validateSlotAvailability(input.slot, input.providerId);
  const snap   = await snapshotPrice(input.productId, input.providerId);
  const appt   = await createERPNextAppointment({ ...input, snapshot: snap });
  await enqueueNotification('appointment_booked', { patientId: input.patientId });
  return { appointmentId: appt.id, snapshot: snap };
}
```

### Decision 3: Event-Driven Decoupling via BullMQ

Modules communicate via events — never by importing each other's internals:

```
appointment.confirmed
  → billing: generateAppointmentInvoice()
  → notifications: send confirmation email/SMS
  → queue: assignQueuePosition()

payment.received  
  → billing: recordPaymentEntry() [existing, idempotent]
  → subscriptions: transitionState(active)
  → notifications: sendReceipt()
```

### Decision 4: Caching Strategy

| Data | Cache | TTL / Invalidation |
|---|---|---|
| Service catalog | `unstable_cache` + tag `catalog` | 1h / webhook on catalog change |
| Provider schedules | `unstable_cache` + tag `schedule:{id}:{date}` | 15min / on booking |
| Available time slots | Redis key `slots:{providerId}:{date}` | 5min / on booking |
| Patient entitlements | None (pure function) | Always computed fresh |
| AI prompt results | Redis hash (SHA-256 key) | 24h |

---

## Execution Order

```mermaid
flowchart LR
  A["Phase 1A\nCatalog & Pricing"] --> B["Phase 1B\nBooking & Slots"]
  B --> C["Phase 1C\nRefund Engine"]
  C --> D["Phase 2\nProration & Trial"]
  D --> E["Phase 3\nComms Router"]
  E --> F["Phase 4\nAI Flow Engine"]
  F --> G["Phase 5\nProvider Profiles"]
  G --> H["Phase 6\nFinance Dashboard"]
```

---

## What NOT to Migrate

| Legacy Pattern | Why to Skip |
|---|---|
| PHP Repository "God Classes" | You already have clean Action pattern — keep it |
| Spatie roles stored in `departments` table | Your auth uses NextAuth + ERPNext roles — already cleaner |
| Synchronous PDF generation in HTTP thread | Use BullMQ job → store to S3/Drive → email link |
| IPD (inpatient department) billing | Not applicable — nutrition clinic context only |
| Pharmacy / medicine bills | Not applicable to Nutrishift domain |
| `UserObserver` tight coupling | Use event bus instead — already your pattern |

---

> [!TIP]
> **Start with Phase 1A** — the catalog & pricing engine. It is the foundational layer everything else depends on: booking needs pricing, billing needs snapshots, AI context needs service data. Unblock all other phases by building this first.
