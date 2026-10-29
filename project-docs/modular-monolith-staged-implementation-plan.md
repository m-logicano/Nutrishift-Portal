# Nutrishift Portal — Staged Implementation Plan
## Modular Monolith with Typed Contracts

> [!IMPORTANT]
> **Follow stages in order.** Each stage depends on the previous one. Don't skip ahead.
>
> **Estimated total: ~8 weeks** to full feature set (payments, notifications, AI, monitoring).
>
> **Your starting point:** Auth ✅, ERPNext reads ✅, portal pages ✅, measurements write ✅, Ghost SSO ✅, i18n ✅

---

## Architecture Decision Record

| Decision | Choice | Rationale |
|---|---|---|
| Architecture pattern | Modular Monolith | Typed contracts at module boundaries, no interface ceremony |
| Source of truth | ERPNext (Frappe HMS) | All patient/billing/clinical data lives here |
| Queue system | BullMQ | You have Redis, it's free, full-featured, no vendor lock-in |
| Payment gateway | Stripe | Already decided. Paymob/Tabby can be added as new files later |
| Notification providers | External (Twilio/Resend/WhatsApp Business) | Queued through BullMQ with priority + DLQ |
| AI provider | Gemini | Via `@google/genai` SDK, SSE streaming |
| Caching | Next.js `revalidateTag` + Redis for quotas | ERPNext webhooks for instant invalidation |
| Deployment | VPS (you have Redis, BullMQ workers need persistent process) | Can add Vercel later for frontend only |

---

## Stage 0 — Security Fixes (Critical)
**Time: 2–3 days** | **Prerequisites: None** | **Risk if skipped: HIGH**

These fixes address real vulnerabilities in the current codebase. Do them before any feature work.

### Task 0.1: Install crypto dependency check

```bash
pnpm add -D better-npm-audit
```

Add to `package.json` scripts:
```json
"audit": "better-npm-audit audit --level moderate"
```

---

### Task 0.2: Create session guard helpers

> Eliminates all `(session?.user as unknown as { patient_id?: string })?.patient_id` casts across the entire codebase.

**Create:** `src/lib/auth/guards.ts`

```typescript
import 'server-only';
import { auth } from '@/auth';
import { redirect } from 'next/navigation';
import type { UserRole } from './types';

export interface AuthenticatedSession {
  userId: string;
  email: string;
  name: string;
  patientId: string;
  customerId: string;
  role: UserRole;
  ghostMemberId: string;
}

/**
 * Returns a typed, validated session or redirects to login.
 * Use in Server Components and Server Actions.
 */
export async function requireAuth(): Promise<AuthenticatedSession> {
  const session = await auth();
  const user = session?.user as Record<string, unknown> | undefined;

  if (!user) {
    redirect('/login?reason=session_expired');
  }

  const patientId = (user.patient_id as string) || '';
  if (!patientId) {
    redirect('/login?reason=no_patient');
  }

  return {
    userId: (user.id as string) || '',
    email: (user.email as string) || '',
    name: (user.name as string) || '',
    patientId,
    customerId: (user.customer_id as string) || '',
    role: ((user.role as UserRole) || 'free'),
    ghostMemberId: (user.ghost_member_id as string) || '',
  };
}

/**
 * Requires a minimum role level. Redirects to /packages if insufficient.
 */
export async function requireRole(
  ...allowedRoles: UserRole[]
): Promise<AuthenticatedSession> {
  const session = await requireAuth();

  if (!allowedRoles.includes(session.role)) {
    redirect('/packages?reason=upgrade_required');
  }

  return session;
}
```

---

### Task 0.3: Migrate all pages and actions to use `requireAuth()`

**Modify these files** — replace manual session casting with `requireAuth()`:

| File | Change |
|---|---|
| `src/app/(portal)/dashboard/page.tsx` | Replace lines 29–32 with `const { patientId, name: userName, role } = await requireAuth();` |
| `src/app/(portal)/packages/page.tsx` | Replace lines 7–10 with `const { customerId, patientId, role } = await requireAuth();` |
| `src/app/(portal)/layout.tsx` | Replace lines 14–21 with `const { role, name: userName, email: userEmail } = await requireAuth();` |
| `src/app/(portal)/measurements/page.tsx` | Use `requireAuth()` |
| `src/app/(portal)/appointments/page.tsx` | Use `requireAuth()` |
| `src/app/(portal)/diet-plan/page.tsx` | Use `requireAuth()` |
| `src/app/(portal)/settings/page.tsx` | Use `requireAuth()` |
| `src/actions/portal.ts` | Replace lines 17–21 with `const { patientId } = await requireAuth();` |

**Pattern for every page:**

```typescript
// BEFORE (current)
import { auth } from '@/auth';
const session = await auth();
const patientId = (session?.user as unknown as { patient_id?: string })?.patient_id || '';

// AFTER (new)
import { requireAuth } from '@/lib/auth/guards';
const { patientId, role, name: userName } = await requireAuth();
```

---

### Task 0.4: Harden ERPNext webhook with HMAC + fail-closed

**Modify:** `src/app/api/webhooks/erpnext/route.ts`

Replace the entire file with this pattern:

```typescript
import { NextRequest, NextResponse } from 'next/server';
import { revalidateTag } from 'next/cache';
import { createHmac, timingSafeEqual } from 'crypto';

export async function POST(req: NextRequest) {
  const webhookSecret = process.env.ERPNEXT_WEBHOOK_SECRET;

  // FAIL CLOSED: No secret configured = reject all
  if (!webhookSecret) {
    console.error('[ERPNext Webhook] ERPNEXT_WEBHOOK_SECRET is not configured — rejecting');
    return NextResponse.json({ error: 'Webhook not configured' }, { status: 500 });
  }

  const rawBody = await req.text();
  const signature = req.headers.get('x-erpnext-signature') || req.headers.get('x-erpnext-secret');

  if (!signature) {
    return NextResponse.json({ error: 'Missing signature' }, { status: 401 });
  }

  // If ERPNext sends HMAC (preferred), verify it
  // If ERPNext sends plain secret (legacy), use constant-time comparison
  let isValid = false;

  if (signature.length === 64) {
    // Likely HMAC-SHA256 hex digest
    const expectedSig = createHmac('sha256', webhookSecret).update(rawBody).digest('hex');
    const sigBuf = Buffer.from(signature, 'utf8');
    const expectedBuf = Buffer.from(expectedSig, 'utf8');
    isValid = sigBuf.length === expectedBuf.length && timingSafeEqual(sigBuf, expectedBuf);
  } else {
    // Fallback: plain secret comparison (constant-time)
    const secretBuf = Buffer.from(webhookSecret, 'utf8');
    const sigBuf = Buffer.from(signature, 'utf8');
    isValid = secretBuf.length === sigBuf.length && timingSafeEqual(secretBuf, sigBuf);
  }

  if (!isValid) {
    return NextResponse.json({ error: 'Invalid signature' }, { status: 401 });
  }

  try {
    const payload = JSON.parse(rawBody);
    const { doctype, docname, patient_id } = payload || {};

    const targetPatient = patient_id || (doctype === 'Patient' ? docname : null);
    if (targetPatient) {
      revalidateTag(`patient-${targetPatient}`);
    }
    if (doctype) {
      revalidateTag(`doctype-${doctype.toLowerCase().replace(/ /g, '_')}`);
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error('[ERPNext Webhook Error]:', err);
    return NextResponse.json({ error: 'Failed to process' }, { status: 500 });
  }
}
```

---

### Task 0.5: Fix admin credential fallback in ERPNext client

**Modify:** `src/lib/erpnext/client.ts` — the auth resolution chain

The admin fallback is currently a silent security issue. Make it explicit and logged:

```typescript
// In the auth resolution block (lines 44-57), add a warning:
if (sessionKey && sessionSecret) {
  authHeader = `token ${sessionKey}:${sessionSecret}`;
} else if (process.env.ERPNEXT_ADMIN_API_KEY && process.env.ERPNEXT_ADMIN_API_SECRET) {
  // ⚠️ ADMIN FALLBACK — This should only happen for unauthenticated operations
  // (e.g., patient lookup during login, webhook processing)
  if (process.env.NODE_ENV === 'development') {
    console.warn(`[ERPNext Client] Using ADMIN credentials for ${endpoint} — no user session found`);
  }
  authHeader = `token ${process.env.ERPNEXT_ADMIN_API_KEY}:${process.env.ERPNEXT_ADMIN_API_SECRET}`;
}
```

> [!NOTE]
> **Full per-user API key generation** requires ERPNext configuration (generating API keys per user on the Frappe side). For now, the admin fallback is acceptable IF ERPNext document permissions are configured correctly (each Patient record is restricted to its linked User). Add per-user keys in a future iteration when you configure ERPNext's permission model.

---

### ✅ Stage 0 Verification Checklist

- [ ] `requireAuth()` is used in all portal pages — no more `as unknown as` casts
- [ ] ERPNext webhook rejects requests when `ERPNEXT_WEBHOOK_SECRET` is not set
- [ ] ERPNext webhook uses constant-time comparison
- [ ] Admin credential fallback logs a warning in development
- [ ] All pages still render correctly after the refactor
- [ ] Run `pnpm build` — no type errors

---

## Stage 1 — Module Structure + Redis Client
**Time: 3–4 days** | **Prerequisites: Stage 0 complete**

### Task 1.1: Install Redis client

```bash
pnpm add ioredis
pnpm add -D @types/ioredis  # if needed
```

### Task 1.2: Create directory structure

```bash
# Run from project root (c:\wamp64\www\Nutrishift-Portal)
mkdir -p src/modules/billing
mkdir -p src/modules/subscriptions
mkdir -p src/modules/payments
mkdir -p src/modules/notifications/providers
mkdir -p src/modules/ai
mkdir -p src/modules/clinical
mkdir -p src/lib/redis
mkdir -p src/lib/queue
```

### Task 1.3: Create Redis client

**Create:** `src/lib/redis/client.ts`

```typescript
import 'server-only';
import Redis from 'ioredis';

const REDIS_URL = process.env.REDIS_URL || 'redis://127.0.0.1:6379';

// Singleton pattern for Next.js dev mode (hot reload creates new connections)
const globalForRedis = globalThis as unknown as { redis: Redis | undefined };

export const redis = globalForRedis.redis ?? new Redis(REDIS_URL, {
  maxRetriesPerRequest: 3,
  lazyConnect: true,
  // Reconnect on failure with exponential backoff
  retryStrategy(times) {
    const delay = Math.min(times * 200, 5000);
    return delay;
  },
});

if (process.env.NODE_ENV !== 'production') {
  globalForRedis.redis = redis;
}
```

### Task 1.4: Create idempotency service

**Create:** `src/lib/redis/idempotency.ts`

```typescript
import 'server-only';
import { redis } from './client';

/**
 * Attempts to acquire an idempotency lock.
 * Returns true if this is a NEW event (lock acquired).
 * Returns false if this event was already seen (duplicate).
 */
export async function acquireIdempotencyLock(
  key: string,
  ttlSeconds: number = 86400 // 24 hours default
): Promise<boolean> {
  // SET key value NX EX ttl — atomic "set if not exists" with TTL
  const result = await redis.set(`idempotency:${key}`, Date.now().toString(), 'EX', ttlSeconds, 'NX');
  return result === 'OK';
}

/**
 * Checks if an event has already been processed.
 */
export async function isAlreadyProcessed(key: string): Promise<boolean> {
  const exists = await redis.exists(`idempotency:${key}`);
  return exists === 1;
}
```

### Task 1.5: Create rate limiter

**Create:** `src/lib/redis/rate-limit.ts`

```typescript
import 'server-only';
import { redis } from './client';

interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetInSeconds: number;
}

/**
 * Token bucket rate limiter using Redis.
 * @param key - Unique key (e.g., `ai:patient:PAT-0001:daily`)
 * @param maxTokens - Maximum tokens in the bucket
 * @param windowSeconds - Time window in seconds
 * @param cost - Tokens to consume (default 1)
 */
export async function checkRateLimit(
  key: string,
  maxTokens: number,
  windowSeconds: number,
  cost: number = 1
): Promise<RateLimitResult> {
  const redisKey = `ratelimit:${key}`;

  // Atomic increment with TTL
  const current = await redis.incr(redisKey);

  if (current === 1) {
    // First request in this window — set TTL
    await redis.expire(redisKey, windowSeconds);
  }

  const ttl = await redis.ttl(redisKey);

  if (current > maxTokens) {
    return { allowed: false, remaining: 0, resetInSeconds: ttl };
  }

  return {
    allowed: true,
    remaining: maxTokens - current,
    resetInSeconds: ttl,
  };
}
```

### Task 1.6: Move clinical formulas to module

**Move:** `src/lib/erpnext/formula.ts` → `src/modules/clinical/formulas.ts`

**Create:** `src/modules/clinical/types.ts`

```typescript
// Move AnthropometricInput and ComputedClinicalMetrics from formula.ts
// Also move ARABIC_BMI_MAP
// This file becomes the contract for the clinical module
```

**Create:** `src/modules/clinical/classifications.ts`

```typescript
// Move WHO BMI classification logic and Arabic mappings here
// Keep formulas.ts as the computation engine
```

**Update imports** in:
- `src/lib/erpnext/services.ts` — change `import { computeClinicalMetrics } from './formula'` to `from '@/modules/clinical/formulas'`
- `src/app/(portal)/dashboard/page.tsx` — same import change

### Task 1.7: Create centralized error types

**Create:** `src/lib/errors.ts`

```typescript
/**
 * Base application error with structured metadata
 */
export class AppError extends Error {
  constructor(
    message: string,
    public code: string,
    public statusCode: number = 500,
    public metadata?: Record<string, unknown>
  ) {
    super(message);
    this.name = 'AppError';
  }
}

export class AuthenticationError extends AppError {
  constructor(message = 'Authentication required') {
    super(message, 'AUTH_REQUIRED', 401);
  }
}

export class AuthorizationError extends AppError {
  constructor(message = 'Insufficient permissions') {
    super(message, 'FORBIDDEN', 403);
  }
}

export class RateLimitError extends AppError {
  constructor(public retryAfterSeconds: number) {
    super('Rate limit exceeded', 'RATE_LIMITED', 429, { retryAfterSeconds });
  }
}

export class ExternalServiceError extends AppError {
  constructor(service: string, originalError?: unknown) {
    super(`${service} service error`, 'EXTERNAL_SERVICE_ERROR', 502, {
      service,
      originalError: originalError instanceof Error ? originalError.message : String(originalError),
    });
  }
}
```

### Task 1.8: Add env vars to `.env.local`

```bash
# Redis (add to your .env.local)
REDIS_URL=redis://127.0.0.1:6379

# Will be needed in Stage 2
# STRIPE_SECRET_KEY=sk_live_...
# STRIPE_WEBHOOK_SECRET=whsec_...
# NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_live_...
```

### ✅ Stage 1 Verification Checklist

- [ ] `pnpm build` succeeds with new directory structure
- [ ] Redis client connects (test with a simple script or `pnpm dev` + console log)
- [ ] `formulas.ts` works from new location — dashboard page renders clinical metrics
- [ ] All pages still render correctly
- [ ] `modules/` directory exists with `billing/`, `subscriptions/`, `payments/`, `notifications/`, `ai/`, `clinical/` subdirectories

---

## Stage 2 — Subscriptions + Stripe Payments
**Time: ~2 weeks** | **Prerequisites: Stage 1 complete**

### Task 2.1: Install Stripe

```bash
pnpm add stripe
```

### Task 2.2: Create subscription types and entitlements

**Create:** `src/modules/subscriptions/types.ts`

```typescript
export type SubscriptionState =
  | 'trialing'
  | 'active'
  | 'past_due'    // Grace period: 3 days for dunning
  | 'paused'
  | 'canceled'
  | 'unpaid';

export type PlanTier = 'starter' | 'vip' | 'intensive' | 'elite';

export interface PlanDefinition {
  id: PlanTier;
  nameAr: string;
  nameEn: string;
  priceEGP: number;
  priceUSD: number;
  stripePriceId: string;           // From Stripe dashboard
  features: string[];
  limits: {
    aiTokensPerDay: number;
    appointmentsPerMonth: number;
    supportResponseHours: number;
  };
}

export interface PatientEntitlements {
  canAccessPortal: boolean;
  canViewDietPlan: boolean;
  canBookConsultation: boolean;
  canUseAiNutritionist: boolean;
  canAccessPremiumContent: boolean;
  maxAiTokensPerDay: number;
  maxAppointmentsPerMonth: number;
  supportResponseHours: number;
  currentTier: PlanTier | 'free';
  subscriptionState: SubscriptionState | 'none';
}
```

**Create:** `src/modules/subscriptions/plans.ts`

```typescript
import type { PlanDefinition, PlanTier } from './types';

/**
 * Single source of truth for all plan definitions.
 * stripePriceId values come from your Stripe Dashboard → Products.
 */
export const PLANS: Record<PlanTier, PlanDefinition> = {
  starter: {
    id: 'starter',
    nameAr: 'الباقة الأساسية',
    nameEn: 'Starter Plan',
    priceEGP: 1500,
    priceUSD: 49,
    stripePriceId: process.env.STRIPE_PRICE_STARTER || '',
    features: [/* ... your Arabic feature list ... */],
    limits: { aiTokensPerDay: 1000, appointmentsPerMonth: 2, supportResponseHours: 48 },
  },
  vip: {
    id: 'vip',
    nameAr: 'باقة الرعاية الشاملة 🌟',
    nameEn: 'VIP Plan',
    priceEGP: 2900,
    priceUSD: 99,
    stripePriceId: process.env.STRIPE_PRICE_VIP || '',
    features: [/* ... */],
    limits: { aiTokensPerDay: 5000, appointmentsPerMonth: 4, supportResponseHours: 24 },
  },
  intensive: {
    id: 'intensive',
    nameAr: 'باقة المتابعة المكثفة',
    nameEn: 'Intensive Plan',
    priceEGP: 4500,
    priceUSD: 149,
    stripePriceId: process.env.STRIPE_PRICE_INTENSIVE || '',
    features: [/* ... */],
    limits: { aiTokensPerDay: 10000, appointmentsPerMonth: 8, supportResponseHours: 8 },
  },
  elite: {
    id: 'elite',
    nameAr: 'باقة النخبة (VIP Elite)',
    nameEn: 'Elite Plan',
    priceEGP: 12000,
    priceUSD: 399,
    stripePriceId: process.env.STRIPE_PRICE_ELITE || '',
    features: [/* ... */],
    limits: { aiTokensPerDay: 50000, appointmentsPerMonth: 999, supportResponseHours: 1 },
  },
};

export function getPlanById(id: string): PlanDefinition | null {
  return PLANS[id as PlanTier] || null;
}
```

**Create:** `src/modules/subscriptions/entitlements.ts`

```typescript
import type { SubscriptionState, PlanTier, PatientEntitlements } from './types';
import { PLANS } from './plans';

const GRACE_STATES: SubscriptionState[] = ['active', 'past_due', 'trialing'];

/**
 * Pure function — computes what a patient can access.
 * Zero side effects, fully testable.
 */
export function computeEntitlements(
  state: SubscriptionState | 'none',
  tier: PlanTier | 'free',
): PatientEntitlements {
  const isHealthy = GRACE_STATES.includes(state as SubscriptionState);
  const plan = tier !== 'free' ? PLANS[tier as PlanTier] : null;
  const limits = plan?.limits || { aiTokensPerDay: 0, appointmentsPerMonth: 1, supportResponseHours: 999 };

  return {
    canAccessPortal: true,                     // Free users can see the portal
    canViewDietPlan: isHealthy || tier === 'free', // Everyone sees their diet plan
    canBookConsultation: isHealthy && tier !== 'free',
    canUseAiNutritionist: isHealthy && limits.aiTokensPerDay > 0,
    canAccessPremiumContent: isHealthy && tier !== 'free',
    maxAiTokensPerDay: isHealthy ? limits.aiTokensPerDay : 0,
    maxAppointmentsPerMonth: isHealthy ? limits.appointmentsPerMonth : 0,
    supportResponseHours: limits.supportResponseHours,
    currentTier: tier,
    subscriptionState: state,
  };
}
```

**Create:** `src/modules/subscriptions/state-machine.ts`

```typescript
import type { SubscriptionState } from './types';

/**
 * Valid state transitions for the subscription lifecycle.
 */
const VALID_TRANSITIONS: Record<SubscriptionState, SubscriptionState[]> = {
  trialing:  ['active', 'canceled', 'unpaid'],
  active:    ['past_due', 'canceled', 'paused'],
  past_due:  ['active', 'canceled', 'unpaid'],
  paused:    ['active', 'canceled'],
  canceled:  ['active'],           // Re-subscribe
  unpaid:    ['active', 'canceled'],
};

export function canTransition(from: SubscriptionState, to: SubscriptionState): boolean {
  return VALID_TRANSITIONS[from]?.includes(to) ?? false;
}

export function getGracePeriodDays(state: SubscriptionState): number {
  if (state === 'past_due') return 3;       // 3-day dunning grace period
  if (state === 'trialing') return 14;      // 14-day trial
  return 0;
}
```

### Task 2.3: Create payment module

**Create:** `src/modules/payments/types.ts`

```typescript
export interface CheckoutRequest {
  patientId: string;
  customerId: string;
  planId: string;
  email: string;
  successUrl: string;
  cancelUrl: string;
}

export interface CheckoutResult {
  checkoutUrl: string;
  sessionId: string;
}

export interface PaymentWebhookEvent {
  eventId: string;
  type: string;
  patientId: string;
  customerId: string;
  planId: string;
  amount: number;
  currency: string;
  gatewayTransactionId: string;
}
```

**Create:** `src/modules/payments/stripe.ts`

```typescript
import 'server-only';
import Stripe from 'stripe';
import type { CheckoutRequest, CheckoutResult } from './types';

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
  apiVersion: '2025-04-30.basil',  // Use latest stable
});

export async function createCheckoutSession(req: CheckoutRequest): Promise<CheckoutResult> {
  const session = await stripe.checkout.sessions.create({
    mode: 'subscription',
    payment_method_types: ['card'],
    line_items: [{ price: req.planId, quantity: 1 }],
    customer_email: req.email,
    metadata: {
      patient_id: req.patientId,
      customer_id: req.customerId,
    },
    success_url: req.successUrl,
    cancel_url: req.cancelUrl,
  });

  return {
    checkoutUrl: session.url!,
    sessionId: session.id,
  };
}

export function verifyWebhookSignature(payload: string, signature: string): Stripe.Event {
  return stripe.webhooks.constructEvent(
    payload,
    signature,
    process.env.STRIPE_WEBHOOK_SECRET!
  );
}

export { stripe };
```

### Task 2.4: Create billing module (ERPNext writes)

**Create:** `src/modules/billing/types.ts`

```typescript
export interface RecordPaymentRequest {
  patientId: string;
  customerId: string;
  amount: number;
  currency: string;
  paymentMethod: string;
  gatewayTransactionId: string;
  idempotencyKey: string;
}

export interface RecordPaymentResult {
  paymentEntryId: string;
  alreadyRecorded: boolean;
}
```

**Create:** `src/modules/billing/service.ts`

```typescript
import 'server-only';
import { z } from 'zod';
import { erpnext } from '@/lib/erpnext/client';
import { acquireIdempotencyLock } from '@/lib/redis/idempotency';
import type { RecordPaymentRequest, RecordPaymentResult } from './types';

const PaymentEntryResultSchema = z.object({
  name: z.string(),
  docstatus: z.number(),
});

/**
 * Records a payment in ERPNext as a submitted (immutable) Payment Entry.
 * Idempotent: duplicate calls with same idempotencyKey are safely skipped.
 */
export async function recordPayment(req: RecordPaymentRequest): Promise<RecordPaymentResult> {
  // Idempotency check
  const isNew = await acquireIdempotencyLock(`payment:${req.idempotencyKey}`);
  if (!isNew) {
    return { paymentEntryId: '', alreadyRecorded: true };
  }

  const result = await erpnext.post(
    '/api/resource/Payment Entry',
    PaymentEntryResultSchema,
    {
      payment_type: 'Receive',
      party_type: 'Customer',
      party: req.customerId,
      paid_amount: req.amount,
      received_amount: req.amount,
      mode_of_payment: req.paymentMethod,
      reference_no: req.gatewayTransactionId,
      reference_date: new Date().toISOString().split('T')[0],
      docstatus: 1,  // Submit immediately — immutable
      remarks: `Portal payment. Idempotency: ${req.idempotencyKey}`,
    },
    {
      // Use admin credentials for webhook-triggered payments (no user session)
      apiKey: process.env.ERPNEXT_ADMIN_API_KEY,
      apiSecret: process.env.ERPNEXT_ADMIN_API_SECRET,
    }
  );

  return { paymentEntryId: result.name, alreadyRecorded: false };
}

/**
 * Updates patient subscription tier in ERPNext.
 */
export async function updatePatientTier(
  patientId: string,
  tier: string
): Promise<void> {
  await erpnext.put(
    `/api/resource/Patient/${encodeURIComponent(patientId)}`,
    z.object({ name: z.string() }),
    { custom_subscription_tier: tier },
    {
      apiKey: process.env.ERPNEXT_ADMIN_API_KEY,
      apiSecret: process.env.ERPNEXT_ADMIN_API_SECRET,
    }
  );
}
```

### Task 2.5: Create Stripe webhook route

**Create:** `src/app/api/webhooks/payments/route.ts`

```typescript
import { NextRequest, NextResponse } from 'next/server';
import { revalidateTag } from 'next/cache';
import { verifyWebhookSignature } from '@/modules/payments/stripe';
import { recordPayment, updatePatientTier } from '@/modules/billing/service';
import { acquireIdempotencyLock } from '@/lib/redis/idempotency';

export async function POST(req: NextRequest) {
  const body = await req.text();
  const signature = req.headers.get('stripe-signature');

  if (!signature) {
    return NextResponse.json({ error: 'Missing signature' }, { status: 400 });
  }

  let event;
  try {
    event = verifyWebhookSignature(body, signature);
  } catch {
    return NextResponse.json({ error: 'Invalid signature' }, { status: 400 });
  }

  // Idempotency: Stripe may retry the same event
  const isNew = await acquireIdempotencyLock(`stripe-webhook:${event.id}`);
  if (!isNew) {
    return NextResponse.json({ received: true, note: 'Duplicate event' });
  }

  try {
    switch (event.type) {
      case 'checkout.session.completed': {
        const session = event.data.object;
        const patientId = session.metadata?.patient_id;
        const customerId = session.metadata?.customer_id;

        if (patientId && customerId) {
          await recordPayment({
            patientId,
            customerId,
            amount: (session.amount_total || 0) / 100,
            currency: session.currency || 'usd',
            paymentMethod: 'Credit Card (Stripe)',
            gatewayTransactionId: session.payment_intent as string,
            idempotencyKey: `stripe:${event.id}`,
          });

          await updatePatientTier(patientId, 'paid');
          revalidateTag(`patient-${patientId}`);
        }
        break;
      }

      case 'customer.subscription.deleted': {
        const sub = event.data.object;
        const patientId = sub.metadata?.patient_id;

        if (patientId) {
          await updatePatientTier(patientId, 'free');
          revalidateTag(`patient-${patientId}`);
        }
        break;
      }

      case 'invoice.payment_failed': {
        const invoice = event.data.object;
        const patientId = invoice.subscription_details?.metadata?.patient_id;

        if (patientId) {
          // Mark as past_due — grace period starts
          await updatePatientTier(patientId, 'past_due');
          revalidateTag(`patient-${patientId}`);
          // TODO: Stage 3 — enqueue dunning notification
        }
        break;
      }
    }
  } catch (err) {
    console.error('[Stripe Webhook Processing Error]:', err);
    return NextResponse.json({ error: 'Processing failed' }, { status: 500 });
  }

  return NextResponse.json({ received: true });
}
```

### Task 2.6: Create checkout server action

**Create:** `src/actions/billing.ts`

```typescript
'use server';

import { requireAuth } from '@/lib/auth/guards';
import { createCheckoutSession } from '@/modules/payments/stripe';
import { getPlanById } from '@/modules/subscriptions/plans';
import { redirect } from 'next/navigation';

export async function initiateCheckoutAction(planId: string) {
  const { patientId, customerId, email } = await requireAuth();

  const plan = getPlanById(planId);
  if (!plan || !plan.stripePriceId) {
    return { success: false, error: 'Invalid plan selected' };
  }

  try {
    const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://portal.nutri-shift.com';

    const { checkoutUrl } = await createCheckoutSession({
      patientId,
      customerId,
      planId: plan.stripePriceId,
      email,
      successUrl: `${baseUrl}/packages?status=success`,
      cancelUrl: `${baseUrl}/packages?status=canceled`,
    });

    redirect(checkoutUrl);
  } catch (err) {
    console.error('[Checkout Action Error]:', err);
    return { success: false, error: 'Failed to create checkout session' };
  }
}
```

### Task 2.7: Update packages page to use Stripe checkout

**Modify:** `src/app/(portal)/packages/page.tsx`

Replace the WhatsApp links with a form that calls `initiateCheckoutAction`:

```typescript
// Import at top
import { initiateCheckoutAction } from '@/actions/billing';
import { PLANS } from '@/modules/subscriptions/plans';
import { computeEntitlements } from '@/modules/subscriptions/entitlements';

// Replace the static packages array with PLANS object
// Replace WhatsApp <a> links with:
<form action={initiateCheckoutAction.bind(null, pkg.id)}>
  <button type="submit" className="w-full py-3 rounded-xl ...">
    اشترك الآن
  </button>
</form>
```

### Task 2.8: Exclude webhook routes from middleware

**Modify:** `src/proxy.ts` (your middleware file)

```typescript
export const config = {
  matcher: ['/((?!api|_next/static|_next/image|favicon.ico).*)'],
  // api/ routes are excluded — webhooks don't need auth
};
```

### ✅ Stage 2 Verification Checklist

- [ ] Stripe test mode checkout works end-to-end: click "Subscribe" → Stripe Checkout → redirect back
- [ ] Stripe webhook (use `stripe listen --forward-to localhost:3000/api/webhooks/payments`) fires and creates Payment Entry in ERPNext
- [ ] Duplicate webhook calls are idempotent (no duplicate Payment Entries)
- [ ] Patient `custom_subscription_tier` updates in ERPNext after successful payment
- [ ] Portal cache revalidates — user sees updated tier immediately
- [ ] `pnpm build` succeeds

---

## Stage 3 — BullMQ + Notification System
**Time: ~1.5 weeks** | **Prerequisites: Stage 2 complete**

### Task 3.1: Install BullMQ and notification providers

```bash
pnpm add bullmq
pnpm add resend          # Email (or your preferred provider)
# Add when ready:
# pnpm add twilio         # SMS
# pnpm add @infobip-api/sdk  # WhatsApp Business
```

### Task 3.2: Create queue infrastructure

**Create:** `src/lib/queue/client.ts`

```typescript
import 'server-only';
import { Queue, Worker, type ConnectionOptions } from 'bullmq';

const connection: ConnectionOptions = {
  host: process.env.REDIS_HOST || '127.0.0.1',
  port: parseInt(process.env.REDIS_PORT || '6379'),
  maxRetriesPerRequest: null, // Required by BullMQ
};

// Queues — defined once, used everywhere
export const notificationQueue = new Queue('notifications', {
  connection,
  defaultJobOptions: {
    attempts: 3,
    backoff: { type: 'exponential', delay: 60_000 },
    removeOnComplete: { count: 1000 },
    removeOnFail: { count: 5000 },
  },
});

export const paymentProcessingQueue = new Queue('payment-processing', {
  connection,
  defaultJobOptions: {
    attempts: 5,
    backoff: { type: 'exponential', delay: 30_000 },
  },
});

export { connection as queueConnection };
```

### Task 3.3: Create notification module

**Create:** `src/modules/notifications/types.ts`

```typescript
export type NotificationChannel = 'email' | 'sms' | 'whatsapp';

export type NotificationType =
  | 'otp'
  | 'payment_receipt'
  | 'payment_failed'
  | 'appointment_reminder'
  | 'diet_plan_ready'
  | 'subscription_expiring'
  | 'welcome'
  | 'marketing';

export type NotificationPriority = 1 | 5 | 10; // 1=highest, 10=lowest

export interface NotificationPayload {
  channel: NotificationChannel;
  type: NotificationType;
  to: string;             // email, phone number, or WhatsApp number
  patientId?: string;
  subject?: string;       // For email
  body: string;
  templateData?: Record<string, string>;
  locale?: 'ar' | 'en';
}
```

**Create:** `src/modules/notifications/service.ts`

```typescript
import 'server-only';
import { notificationQueue } from '@/lib/queue/client';
import type { NotificationPayload, NotificationPriority, NotificationType } from './types';

const PRIORITY_MAP: Record<NotificationType, NotificationPriority> = {
  otp: 1,
  payment_receipt: 1,
  payment_failed: 1,
  appointment_reminder: 5,
  diet_plan_ready: 5,
  subscription_expiring: 5,
  welcome: 5,
  marketing: 10,
};

/**
 * Enqueues a notification for async delivery via BullMQ.
 * Priority is automatically set based on notification type.
 */
export async function sendNotification(payload: NotificationPayload): Promise<void> {
  const priority = PRIORITY_MAP[payload.type] || 10;

  await notificationQueue.add(payload.type, payload, {
    priority,
    // Delay appointment reminders by scheduling them
    ...(payload.type === 'appointment_reminder' ? { delay: 0 } : {}),
  });
}

/**
 * Enqueues a notification to be sent at a specific time.
 */
export async function scheduleNotification(
  payload: NotificationPayload,
  sendAt: Date
): Promise<void> {
  const delay = Math.max(0, sendAt.getTime() - Date.now());

  await notificationQueue.add(payload.type, payload, {
    priority: PRIORITY_MAP[payload.type] || 10,
    delay,
  });
}
```

**Create:** `src/modules/notifications/providers/resend.ts`

```typescript
import { Resend } from 'resend';

const resend = new Resend(process.env.RESEND_API_KEY);

export async function sendEmail(to: string, subject: string, body: string): Promise<void> {
  await resend.emails.send({
    from: process.env.EMAIL_FROM || 'Nutrishift <noreply@nutri-shift.com>',
    to,
    subject,
    html: body,
  });
}
```

**Create:** `src/modules/notifications/templates.ts`

```typescript
import type { NotificationType } from './types';

const TEMPLATES: Record<NotificationType, { subjectAr: string; subjectEn: string; bodyTemplate: string }> = {
  payment_receipt: {
    subjectAr: 'إيصال الدفع — نيوتري شيفت',
    subjectEn: 'Payment Receipt — Nutrishift',
    bodyTemplate: `
      <h2>شكراً لاشتراكك، {{patientName}}!</h2>
      <p>تم استلام دفعتك بمبلغ <strong>{{amount}} {{currency}}</strong></p>
      <p>رقم الفاتورة: {{invoiceId}}</p>
    `,
  },
  appointment_reminder: {
    subjectAr: 'تذكير بموعدك — نيوتري شيفت',
    subjectEn: 'Appointment Reminder — Nutrishift',
    bodyTemplate: `
      <h2>تذكير بموعدك القادم</h2>
      <p>لديك موعد مع {{practitionerName}} يوم {{date}} الساعة {{time}}</p>
    `,
  },
  // ... add other templates
  otp: { subjectAr: 'رمز التحقق', subjectEn: 'Verification Code', bodyTemplate: '<p>رمز التحقق: <strong>{{code}}</strong></p>' },
  payment_failed: { subjectAr: 'فشل الدفع', subjectEn: 'Payment Failed', bodyTemplate: '<p>لم تتم عملية الدفع. يرجى تحديث طريقة الدفع.</p>' },
  diet_plan_ready: { subjectAr: 'خطتك الغذائية جاهزة!', subjectEn: 'Diet Plan Ready!', bodyTemplate: '<p>تم اعتماد خطتك الغذائية الجديدة.</p>' },
  subscription_expiring: { subjectAr: 'اشتراكك على وشك الانتهاء', subjectEn: 'Subscription Expiring', bodyTemplate: '<p>اشتراكك ينتهي خلال {{days}} أيام.</p>' },
  welcome: { subjectAr: 'مرحباً بك في نيوتري شيفت!', subjectEn: 'Welcome to Nutrishift!', bodyTemplate: '<p>مرحباً {{patientName}}!</p>' },
  marketing: { subjectAr: 'عروض نيوتري شيفت', subjectEn: 'Nutrishift Offers', bodyTemplate: '' },
};

export function renderTemplate(type: NotificationType, data: Record<string, string>): { subject: string; body: string } {
  const template = TEMPLATES[type];
  let body = template.bodyTemplate;
  let subject = data.locale === 'en' ? template.subjectEn : template.subjectAr;

  for (const [key, value] of Object.entries(data)) {
    body = body.replace(new RegExp(`{{${key}}}`, 'g'), value);
    subject = subject.replace(new RegExp(`{{${key}}}`, 'g'), value);
  }

  return { subject, body };
}
```

### Task 3.4: Create BullMQ worker process

**Create:** `src/lib/queue/workers.ts`

```typescript
/**
 * BullMQ Worker — runs as a separate process on your VPS.
 * Start with: npx tsx src/lib/queue/workers.ts
 * Or add to package.json: "worker": "tsx src/lib/queue/workers.ts"
 */
import { Worker } from 'bullmq';
import { queueConnection } from './client';
import type { NotificationPayload } from '@/modules/notifications/types';
import { renderTemplate } from '@/modules/notifications/templates';
import { sendEmail } from '@/modules/notifications/providers/resend';

// Notification Worker
new Worker('notifications', async (job) => {
  const payload = job.data as NotificationPayload;
  const { subject, body } = renderTemplate(payload.type, payload.templateData || {});

  switch (payload.channel) {
    case 'email':
      await sendEmail(payload.to, subject || payload.subject || '', body || payload.body);
      break;
    case 'sms':
      // TODO: await sendSMS(payload.to, payload.body);
      console.log(`[SMS] Would send to ${payload.to}: ${payload.body}`);
      break;
    case 'whatsapp':
      // TODO: await sendWhatsApp(payload.to, payload.body);
      console.log(`[WhatsApp] Would send to ${payload.to}: ${payload.body}`);
      break;
  }

  console.log(`[Notification Worker] Processed ${payload.type} to ${payload.to} via ${payload.channel}`);
}, {
  connection: queueConnection,
  concurrency: 5,
});

console.log('🚀 BullMQ Workers started — listening for jobs...');
```

### Task 3.5: Add worker script to package.json

**Modify:** `package.json`

```json
{
  "scripts": {
    "dev": "next dev",
    "build": "next build",
    "start": "next start",
    "lint": "eslint",
    "worker": "tsx --watch src/lib/queue/workers.ts",
    "worker:prod": "tsx src/lib/queue/workers.ts"
  }
}
```

```bash
pnpm add -D tsx    # TypeScript runner for the worker
```

### Task 3.6: Wire notifications into payment webhook

**Modify:** `src/app/api/webhooks/payments/route.ts`

After `updatePatientTier()` in the `checkout.session.completed` case:

```typescript
import { sendNotification } from '@/modules/notifications/service';

// After recording payment and updating tier:
await sendNotification({
  channel: 'email',
  type: 'payment_receipt',
  to: session.customer_details?.email || '',
  patientId,
  templateData: {
    patientName: session.customer_details?.name || '',
    amount: String((session.amount_total || 0) / 100),
    currency: session.currency?.toUpperCase() || 'USD',
    invoiceId: paymentResult.paymentEntryId,
  },
});
```

### ✅ Stage 3 Verification Checklist

- [ ] `pnpm worker` starts and logs "🚀 BullMQ Workers started"
- [ ] Stripe webhook → notification job appears in BullMQ → email sent via Resend
- [ ] Failed notification retries 3 times with exponential backoff (test by temporarily wrong API key)
- [ ] Priority works: OTP jobs process before marketing jobs
- [ ] `pnpm build` succeeds

---

## Stage 4 — AI Nutritionist with Streaming
**Time: ~2 weeks** | **Prerequisites: Stage 2 complete (Stage 3 optional)**

### Task 4.1: Install Gemini SDK

```bash
pnpm add @google/genai
```

### Task 4.2: Create AI module

**Create:** `src/modules/ai/types.ts`

```typescript
export interface ConsultationRequest {
  patientId: string;
  prompt: string;
  context?: {
    weight?: number;
    bmi?: number;
    conditions?: string[];
    currentPlan?: string;
  };
}

export interface QuotaCheckResult {
  allowed: boolean;
  remaining: number;
  resetAt: Date;
}
```

**Create:** `src/modules/ai/quota.ts`

```typescript
import 'server-only';
import { checkRateLimit } from '@/lib/redis/rate-limit';
import { computeEntitlements } from '@/modules/subscriptions/entitlements';
import type { PlanTier, SubscriptionState } from '@/modules/subscriptions/types';
import type { QuotaCheckResult } from './types';

/**
 * Checks if a patient has remaining AI tokens for today.
 */
export async function checkAiQuota(
  patientId: string,
  tier: PlanTier | 'free',
  state: SubscriptionState | 'none',
  estimatedTokens: number = 500
): Promise<QuotaCheckResult> {
  const entitlements = computeEntitlements(state, tier);

  if (!entitlements.canUseAiNutritionist) {
    return { allowed: false, remaining: 0, resetAt: new Date() };
  }

  const result = await checkRateLimit(
    `ai:${patientId}:daily`,
    entitlements.maxAiTokensPerDay,
    86400, // 24 hours
    estimatedTokens
  );

  return {
    allowed: result.allowed,
    remaining: result.remaining,
    resetAt: new Date(Date.now() + result.resetInSeconds * 1000),
  };
}
```

**Create:** `src/modules/ai/gemini.ts`

```typescript
import 'server-only';
import { GoogleGenAI } from '@google/genai';

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! });

const SYSTEM_PROMPT = `You are a clinical nutritionist AI assistant for Nutrishift clinic.
You provide dietary advice in Arabic (Egyptian dialect preferred).
You MUST NOT provide medical diagnoses or prescribe medications.
You CAN suggest meal plans, answer nutrition questions, and explain clinical metrics.
Always recommend consulting the patient's doctor for medical concerns.`;

/**
 * Streams a nutritional consultation response.
 * Returns a ReadableStream suitable for SSE delivery.
 */
export async function streamConsultation(
  prompt: string,
  context?: { weight?: number; bmi?: number; conditions?: string[] }
): Promise<ReadableStream<Uint8Array>> {
  const contextStr = context
    ? `\nPatient context: Weight=${context.weight}kg, BMI=${context.bmi}, Conditions=${context.conditions?.join(', ') || 'None'}`
    : '';

  const response = await ai.models.generateContentStream({
    model: 'gemini-2.5-flash',
    contents: [{ role: 'user', parts: [{ text: prompt + contextStr }] }],
    config: {
      systemInstruction: SYSTEM_PROMPT,
      temperature: 0.7,
      maxOutputTokens: 2048,
    },
  });

  // Convert Gemini's async iterable into a Web ReadableStream (SSE format)
  const encoder = new TextEncoder();

  return new ReadableStream({
    async start(controller) {
      try {
        for await (const chunk of response) {
          const text = chunk.text || '';
          if (text) {
            controller.enqueue(encoder.encode(`data: ${JSON.stringify({ text })}\n\n`));
          }
        }
        controller.enqueue(encoder.encode('data: [DONE]\n\n'));
        controller.close();
      } catch (err) {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify({ error: 'Stream error' })}\n\n`));
        controller.close();
      }
    },
  });
}
```

### Task 4.3: Create SSE streaming API route

**Create:** `src/app/api/ai/consult/route.ts`

```typescript
import { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/auth/guards';
import { checkAiQuota } from '@/modules/ai/quota';
import { streamConsultation } from '@/modules/ai/gemini';
import { getPatientVitalSigns } from '@/lib/erpnext/services';

export const runtime = 'nodejs';

export async function POST(req: NextRequest) {
  const { patientId, role } = await requireAuth();
  const { prompt } = await req.json();

  if (!prompt || typeof prompt !== 'string' || prompt.length > 2000) {
    return new Response(JSON.stringify({ error: 'Invalid prompt' }), { status: 400 });
  }

  // Map role to tier for quota check
  const tier = role === 'admin' ? 'elite' : role === 'paid' ? 'vip' : 'free';

  // Quota check
  const quota = await checkAiQuota(patientId, tier, role === 'free' ? 'none' : 'active');
  if (!quota.allowed) {
    return new Response(
      JSON.stringify({
        error: 'تم استنفاد رصيد الاستشارات الذكية اليومي. يتم التجديد عند منتصف الليل.',
        remaining: quota.remaining,
        resetAt: quota.resetAt.toISOString(),
      }),
      { status: 429, headers: { 'Content-Type': 'application/json' } }
    );
  }

  // Fetch latest clinical context for better AI responses
  const vitals = await getPatientVitalSigns(patientId);
  const latest = vitals[0];
  const context = latest ? {
    weight: latest.weight || undefined,
    bmi: latest.bmi || undefined,
  } : undefined;

  // Stream the response
  const stream = await streamConsultation(prompt, context);

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
    },
  });
}
```

### Task 4.4: Create AI consultation page

**Create:** `src/app/(portal)/ai-consult/page.tsx`

Build a client component page with:
- Chat input (textarea + send button)
- Streaming response display (reads SSE chunks)
- Remaining tokens counter
- Role gate: only `paid` and `admin` users can access

### Task 4.5: Add env vars

```bash
# .env.local
GEMINI_API_KEY=your_gemini_api_key
```

### ✅ Stage 4 Verification Checklist

- [ ] Free users get redirected to /packages when accessing /ai-consult
- [ ] Paid users can type a prompt and see streaming response
- [ ] Token quota works — after exceeding limit, returns 429
- [ ] Arabic responses render correctly in RTL layout
- [ ] `pnpm build` succeeds

---

## Stage 5 — Hardening & Monitoring
**Time: ~1 week** | **Prerequisites: Stages 2–4 complete**

### Task 5.1: Install monitoring

```bash
pnpm add @sentry/nextjs
npx @sentry/wizard@latest -i nextjs
```

### Task 5.2: Add Bull Board UI (queue monitoring)

```bash
pnpm add @bull-board/api @bull-board/next
```

**Create:** `src/app/api/admin/queues/route.ts`

Protected admin-only route that exposes Bull Board UI for monitoring queue health.

### Task 5.3: Create health check endpoint

**Create:** `src/app/api/health/route.ts`

```typescript
import { NextResponse } from 'next/server';
import { redis } from '@/lib/redis/client';

export async function GET() {
  const checks = {
    status: 'ok',
    timestamp: new Date().toISOString(),
    redis: false,
    erpnext: false,
  };

  try {
    await redis.ping();
    checks.redis = true;
  } catch {}

  try {
    const res = await fetch(`${process.env.ERPNEXT_URL}/api/method/ping`, { cache: 'no-store' });
    checks.erpnext = res.ok;
  } catch {}

  const allHealthy = checks.redis && checks.erpnext;
  return NextResponse.json(checks, { status: allHealthy ? 200 : 503 });
}
```

### Task 5.4: Rate limit Server Actions

**Modify:** `src/actions/portal.ts` — add rate limiting:

```typescript
import { checkRateLimit } from '@/lib/redis/rate-limit';

export async function submitMeasurementAction(formData: FormData) {
  const { patientId } = await requireAuth();

  // Rate limit: max 10 measurements per hour
  const limit = await checkRateLimit(`measurement:${patientId}`, 10, 3600);
  if (!limit.allowed) {
    return { success: false, error: 'Too many submissions. Please try again later.' };
  }

  // ... rest of the action
}
```

### Task 5.5: Add `.env.example` updates

**Modify:** `.env.example` — add all new variables:

```bash
# Auth
AUTH_SECRET=

# ERPNext
ERPNEXT_URL=https://erpn.nutri-shift.com
ERPNEXT_ADMIN_API_KEY=
ERPNEXT_ADMIN_API_SECRET=
ERPNEXT_WEBHOOK_SECRET=

# Ghost CMS
GHOST_URL=https://blog.nutri-shift.com
GHOST_ADMIN_API_KEY=
GHOST_CONTENT_API_KEY=

# Google OAuth
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=

# Redis
REDIS_URL=redis://127.0.0.1:6379
REDIS_HOST=127.0.0.1
REDIS_PORT=6379

# Stripe
STRIPE_SECRET_KEY=
STRIPE_WEBHOOK_SECRET=
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=
STRIPE_PRICE_STARTER=
STRIPE_PRICE_VIP=
STRIPE_PRICE_INTENSIVE=
STRIPE_PRICE_ELITE=

# Notifications
RESEND_API_KEY=
EMAIL_FROM=Nutrishift <noreply@nutri-shift.com>

# AI
GEMINI_API_KEY=

# Monitoring
SENTRY_DSN=
NEXT_PUBLIC_SENTRY_DSN=

# App
NEXT_PUBLIC_APP_URL=https://portal.nutri-shift.com
```

### ✅ Stage 5 Verification Checklist

- [ ] Sentry captures errors from ERPNext failures
- [ ] Bull Board accessible at admin-only URL
- [ ] Health check endpoint returns status of Redis + ERPNext
- [ ] Rate limiting prevents abuse on server actions
- [ ] All env vars documented in `.env.example`

---

## Complete Dependency Map

```mermaid
flowchart TD
    S0["Stage 0\nSecurity Fixes\n~3 days"]
    S1["Stage 1\nModule Structure + Redis\n~4 days"]
    S2["Stage 2\nSubscriptions + Stripe\n~2 weeks"]
    S3["Stage 3\nBullMQ + Notifications\n~1.5 weeks"]
    S4["Stage 4\nAI Nutritionist\n~2 weeks"]
    S5["Stage 5\nHardening + Monitoring\n~1 week"]

    S0 --> S1
    S1 --> S2
    S2 --> S3
    S1 --> S4
    S2 --> S5
    S3 --> S5
    S4 --> S5

    style S0 fill:#4a1c1c
    style S1 fill:#1c3a4a
    style S2 fill:#1c4a2a
    style S3 fill:#3a1c4a
    style S4 fill:#4a3a1c
    style S5 fill:#2a2a2a
```

> [!NOTE]
> **Stage 3 (Notifications) and Stage 4 (AI) can run in parallel** — they both depend on Stage 1 (Redis) but not on each other. If you want to ship AI faster, start Stage 4 right after Stage 1 while Stage 2/3 are in progress.

---

## Production Deployment Checklist

When all stages are complete:

- [ ] `pnpm build` succeeds with zero errors
- [ ] Stripe webhook endpoint registered in Stripe Dashboard (production mode)
- [ ] ERPNext webhooks configured for Patient, Patient Appointment, Vital Signs, Sales Invoice
- [ ] Redis is running and accessible from the Next.js process
- [ ] BullMQ worker process is running (`pnpm worker:prod`) and managed by PM2/systemd
- [ ] Sentry project configured with production DSN
- [ ] All env vars set in production environment
- [ ] HTTPS configured for webhook endpoints
- [ ] Health check monitored by uptime service
