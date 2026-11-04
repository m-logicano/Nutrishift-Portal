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

Use Next.js Server Actions for all mutations. Never expose mutation endpoints as raw API routes.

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
    defaultValues,
  });

  async function onSubmit(data: PatientFormData) {
    await updatePatient(data); // server action
  }

  return <form onSubmit={form.handleSubmit(onSubmit)} />;
}
```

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
