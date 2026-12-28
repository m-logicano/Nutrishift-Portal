# Code Patterns

> **Scope**: Project-specific implementation patterns. These are the approved ways to solve recurring problems.
> Using a different pattern requires discussion and approval.

---

## API Layer — ERPNext Integration

### Pattern: Typed Repository
All ERPNext access goes through a typed repository interface. Never call `fetch` for ERPNext directly from components or hooks.

```typescript
// src/server/erpnext/patient/patient.repository.ts

interface PatientRepository {
  findById(id: string): Promise<Patient>;
  search(query: PatientSearchQuery): Promise<PatientSummary[]>;
}

// src/server/erpnext/patient/patient.repository.impl.ts
export class ERPNextPatientRepository implements PatientRepository {
  async findById(id: string): Promise<Patient> {
    const res = await erpFetch(`/api/resource/Patient/${id}`, {
      next: { revalidate: 60 }, // cache for 60s
    });
    if (!res.ok) {
      throw new ERPNextError(`Patient not found: ${id}`, res.status);
    }
    const raw = await res.json();
    return PatientSchema.parse(raw.data); // validate at boundary
  }
}
```

---

## Server Actions

Use Next.js Server Actions **exclusively for state mutations** (Create, Update, Delete). Never expose mutation endpoints as raw API routes — mutations go through Server Actions, while read queries for client-side background warming use HTTP `GET` Route Handlers (see [§Client-Side Background Data Warming & Read Queries](#client-side-background-data-warming--read-queries) below).

> 🔴 **Strict Prohibition**: Never use Server Actions (`'use server'`) for data fetching, read queries, or background cache warming in `useEffect`. Server Actions trigger automatic Next.js router revalidation (`POST` -> `GET`), causing infinite revalidation ping-pong loops and disconnecting SSE streams.

```typescript
// src/features/patient-modal/actions.ts
'use server';

import { z } from 'zod';
import { revalidatePath } from 'next/cache';

const UpdatePatientSchema = z.object({
  id: z.string().min(1),
  phone: z.string().regex(/^\+?[\d\s\-]{8,15}$/),
});

export async function updatePatient(input: unknown) {
  const data = UpdatePatientSchema.parse(input); // throws on invalid
  await patientRepo.update(data);
  revalidatePath('/patients');
}
```

---

## Client-Side Background Data Warming & Read Queries

When a client component must fetch or warm data in the background after initial render (e.g. warming secondary tabs of a single dossier):

1. **Pure Service (`src/lib/<domain>/...service.ts`)**: Implement the query logic as a pure async function without `'use server'`.
2. **Route Handler (`src/app/api/.../route.ts`)**: Expose the service via an HTTP `GET` handler (`export const dynamic = 'force-dynamic'`), enforcing `await requireStaff()`.
3. **Config Builder (`src/config/<domain>.ts`)**: Add the URL builder to `api.<endpointName>`.
4. **Client Fetch (`src/views/...`)**: Call via standard `fetch(url, { signal })` with `AbortController` in `useEffect`.

```typescript
// Client View Effect
useEffect(() => {
  const controller = new AbortController();

  async function warmData(): Promise<void> {
    try {
      const res = await fetch(CONFIG.api.bundle(id), { signal: controller.signal });
      if (!res.ok) throw new Error(copy.loadFailed);
      const data = await res.json();
      setData(data);
    } catch (err) {
      if (controller.signal.aborted) return;
      setError(err instanceof Error ? err.message : copy.loadFailed);
    }
  }

  void warmData();
  return () => {
    controller.abort();
  };
}, [id]);
```

---

## Error Handling

### Three error categories:

| Category | Handling | Example |
|---|---|---|
| **Expected failure** | `Result<T>` or try/catch with user message | Patient not found |
| **Unexpected error** | Throw — let boundary catch it | Null reference, schema mismatch |
| **Infrastructure error** | Throw with context — Sentry captures | DB down, network timeout |

### Error Boundary Pattern
```typescript
// src/components/ErrorBoundary.tsx — wrap every major feature section
// Renders a fallback UI and reports to Sentry
```

---

## Data Fetching

- **Server Components** fetch data — never fetch in client components unless real-time
- **`use cache`** directive for expensive ERPNext queries
- **Suspense** for streaming — every data-fetching server component must have a `<Suspense>` wrapper above it
- **Nested Routes over Query Tabs**: Each sub-view/sub-ledger (`/admin/financial/payments`, `/invoices`) has its own Server Component `page.tsx`. Never bundle multiple disparate queries into a single page and never use client `useEffect` to fetch sub-tab data after mount.

```typescript
// ✅ Correct — server component fetches, client component renders
// app/patients/[id]/page.tsx
export default async function PatientPage({ params }: { params: { id: string } }) {
  const patient = await patientRepo.findById(params.id); // throws if not found
  return <PatientView patient={patient} />;
}
```

---

## Form Pattern

All forms MUST use `react-hook-form` + `@hookform/resolvers/zod` with canonical Zod schemas and inline field-level localized error messages. Never manage multi-field forms with ad-hoc `useState` chains + imperative validation checks.

```typescript
// src/features/patient-modal/PatientForm.tsx
'use client';

import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { PatientFormSchema, type PatientFormData } from './types';
import { updatePatient } from './actions';

export function PatientForm({ defaultValues }: { defaultValues: PatientFormData }) {
  const form = useForm<PatientFormData>({
    resolver: zodResolver(PatientFormSchema),
    mode: 'onTouched',
    defaultValues,
  });

  async function onSubmit(data: PatientFormData) {
    await updatePatient(data); // server action using formatZodError on boundary
  }

  return <form onSubmit={form.handleSubmit(onSubmit)} />;
}
```

### Canonical Reusable Form Controls Registry (Mandatory)

Always reuse these canonical field components and utilities instead of writing raw HTML inputs or duplicating validation logic:

| Domain Field | Canonical Component | Canonical Logic / Validation | Forbidden Anti-Pattern |
|---|---|---|---|
| **Phone / WhatsApp** | `src/components/forms/PhoneNumberField.tsx` | `src/lib/phoneUtils.ts` (`validatePhoneNumber`, `cleanPhoneNumber`, `getEgyptianCarrier`) + `react-phone-input-2` | Raw `<input type="tel">` with `min(8)` |
| **Country → Gov → City** | `src/components/forms/LocationCascadeFields.tsx` | `src/lib/locations/location-helpers.ts` (`getCountries`, `getStates`, `getCities`, Spec 043 curated EG/SA datasets) | Hardcoded 5–6 country `<select>`, missing governorate, or plain text-only city `<input>` |
| **Date / DOB** | `src/components/ui/date-input.tsx` (`DateInput`) | `src/lib/formatters/date.ts` (`DD/MM/YYYY` UI ↔ `YYYY-MM-DD` ISO value) | Raw `<input type="date">` (browser locale `mm/dd/yyyy`) |
| **Gender / Sex** | `src/components/forms/GenderSelectorField.tsx` | Canonical `'Female' | 'Male'` enum | Unstyled raw `<select>` |
| **Server Validation Errors** | — | `formatZodError` / `extractZodFieldErrors` in `src/lib/validation/zod-error.ts` | Returning raw `ZodError.message` or English-only schema messages to Arabic users |

### Portal Modal Visual Standard

All patient/customer portal dialogs (`src/components/portal/*`) MUST follow Nutrishift's light clinical design system (matching `NutriAuthModal.tsx` and `src/app/ghost-portal.css`):
- **Surface**: Clean `bg-white` dialog card with subtle `ring-1 ring-[#C59B48]/25` and rounded corners (`rounded-[24px]`).
- **Header**: Deep clinical forest green gradient (`#163022 → #1C3B2B → #27503B`), ochre badge (`#E7C67A` / `#C59B48`), and gold bottom hairline divider — or clean white header with `#1C3B2B` title and `#E6EAE7` divider.
- **Inputs**: Light surface (`bg-[#F9F8F6]` / `bg-slate-50/75` → `focus:bg-white`), `#1C3B2B` focus border & ring, `border-slate-200/90` resting border, inline `text-rose-600` field errors.
- **Primary CTA**: Forest green (`bg-[#1C3B2B] hover:bg-[#12251B] text-white`) or brand ochre accent (`bg-[#C59B48] hover:bg-[#b58b3a] text-[#12251B]`).
- **Forbidden**: Dark `bg-slate-900` / `bg-slate-950` / `bg-blue-600` modal themes inside the light portal shell, or hardcoded single-language JSX strings (all copy must live in `src/copy/` with AR + EN support).

---

## Constants and Configuration

All config centralized — never inline:

```typescript
// src/config/index.ts — re-exports all config modules
export { env } from './env';
export { API_CONFIG } from './api';
export { ROUTES } from './routes';
export { PAGINATION } from './pagination';

// src/config/routes.ts
export const ROUTES = {
  patients: {
    list: '/patients',
    detail: (id: string) => `/patients/${id}`,
    edit: (id: string) => `/patients/${id}/edit`,
  },
} as const;
```

---

## Testing Patterns

```typescript
// co-located test: src/features/patient-modal/patient-form.test.ts
import { describe, it, expect, vi } from 'vitest';

describe('PatientForm', () => {
  it('should reject empty phone number', async () => {
    // Arrange
    const input = { id: 'P-001', phone: '' };
    // Act + Assert
    expect(() => PatientFormSchema.parse(input)).toThrow();
  });
});
```

- **Vitest** for unit and integration tests
- **Testing Library** for component tests
- **Mock** ERPNext at the repository interface level — never mock `fetch` directly

---

## Extensible Port & Adapter Registry (Open/Closed + DIP)

When a module dispatches operations across extensible targets or domain calculators, **never** import concrete implementations inside a central `switch` statement. Define a small Port interface (`domain/`), a central Registry (`infrastructure/`), and let each adapter register itself.

```typescript
// domain/sync-target.port.ts
export interface TargetSyncResult {
  externalId?: string;
}

export interface ITargetSyncAdapter<TContext = Record<string, unknown>> {
  readonly targetId: string;
  sync(sourceId: string, verifiedPayload: Record<string, unknown>, context: TContext): Promise<TargetSyncResult>;
}

// infrastructure/sync-adapter-registry.ts
const adapters = new Map<string, ITargetSyncAdapter>();

export function registerSyncAdapter(adapter: ITargetSyncAdapter): void {
  if (adapters.has(adapter.targetId)) {
    throw new Error(`[SyncAdapterRegistry] Duplicate adapter targetId="${adapter.targetId}"`);
  }
  adapters.set(adapter.targetId, adapter);
}

export function getSyncAdapter(targetId: string): ITargetSyncAdapter {
  const adapter = adapters.get(targetId);
  if (!adapter) {
    throw new Error(`[SyncAdapterRegistry] No adapter registered for targetId="${targetId}"`);
  }
  return adapter;
}
```

---

## Multi-Target Idempotent Sync & Optimistic Locking

1. **Governance before Side Effects**: Promote/verify the record in its own service using optimistic concurrency (`version` or `updatedAt` guard), persisting an immutable diff audit before triggering projections.
2. **Idempotent Per-Target Execution**: Separate sync orchestration into its own service. Pass `sourceId` as the idempotency key to each adapter and record per-target state (`pending | synced | failed`) so retries never duplicate downstream records.

```typescript
// Expected state check (optimistic lock)
const affectedRows = await repo.markVerifiedIfVersionMatches({
  id: recordId,
  expectedVersion,
  auditSnapshot,
});
if (affectedRows === 0) {
  throw new ConflictError(`[Verify] Record ${recordId} was modified by another actor.`);
}
```

---

## Schema-Driven AI / External Pipeline Resilience

- **Prompt & Schema Generation**: Build JSON schemas (`z.toJSONSchema()`) and structured prompt field lists directly from authoritative domain field registries; prose instructions may only act as optional supplementary context.
- **Explicit Failure Classification**:
  - *Expected domain failure* (unreadable document, unparseable output): transition record to an explicit failed/manual state and prompt the operator.
  - *Transient infrastructure failure*: 5xx/timeout retries strictly bounded with backoff; **HTTP 429 / quota exhaustion MUST NOT retry immediately** — fail loud or enqueue deferred job and alert Sentry.
  - *Unexpected schema/invariant error*: throw with full structured context and capture in Sentry.

---

## Appointment Billing & Patient Identity Primitives (Single Source of Truth)

Never hand-roll ad-hoc fee/discount math (`custom_fee_gross ?? ...`), ERPNext Sales Invoice payloads, payment status badge switch blocks, or non-clickable plain-text patient names in appointment views or modals. Always import the canonical primitives:

| Concern | Canonical Primitive | Location |
|---|---|---|
| Persisted gross / discount / net resolution | `resolvePersistedAppointmentAmounts`, `resolvePersistedAppointmentFinancialSnapshot` | `src/modules/billing/appointment-pricing-resolver.ts` |
| Payment status reconciliation | `reconcileAppointmentPaymentStatus` | `src/modules/billing/appointment-pricing-resolver.ts` |
| ERPNext Sales Invoice payload builder | `buildAppointmentSalesInvoicePayload` | `src/modules/billing/appointment-pricing-resolver.ts` |
| UI fee display (post-discount net + strikethrough gross) | `<AppointmentFeeDisplay />` + `resolveAppointmentFeeDisplayModel` | `src/components/admin/appointments/AppointmentFeeDisplay.tsx` |
| UI payment status badge (all 7 statuses, AR/EN) | `<AppointmentPaymentStatusBadge />` + `resolveAppointmentPaymentStatusPresentation` | `src/components/admin/appointments/AppointmentPaymentStatusBadge.tsx` |
| Clickable patient name (Quick Card or Profile Link + hover preview) | `<AppointmentPatientTrigger />` | `src/components/admin/appointments/AppointmentPatientTrigger.tsx` |

- **Top-level appointment views** (Directory, Calendar, Live Queue): pass `onOpenQuickCard` to `<AppointmentPatientTrigger />` so clicking opens `PatientQuickCardModal` with full patient & appointment data.
- **Appointment modals & confirmations** (Fee Collection, Vitals, Assessments, Workflows, Booking Success): omit `onOpenQuickCard` so `<AppointmentPatientTrigger />` renders `<PatientProfileLink />` with hover preview.
