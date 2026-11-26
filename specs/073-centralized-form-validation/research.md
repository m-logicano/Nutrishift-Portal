# Research & Technical Decisions: 073-centralized-form-validation

## 1. Centralized Server Action Zod Error Formatter

### Decision
Implement a reusable utility `formatZodError` in `src/lib/validation/zod-error.ts`.
```typescript
import { z } from 'zod';

export function formatZodError(error: unknown): string {
  if (error instanceof z.ZodError) {
    if (error.issues.length === 0) return 'بيانات غير صالحة';
    return error.issues.map((issue) => issue.message).join('، ');
  }
  if (error instanceof Error) {
    return error.message;
  }
  return 'حدث خطأ غير متوقع';
}

export function extractZodFieldErrors(error: unknown): Record<string, string> {
  if (!(error instanceof z.ZodError)) return {};
  const fieldErrors: Record<string, string> = {};
  for (const issue of error.issues) {
    const path = issue.path[0];
    if (path && typeof path === 'string' && !fieldErrors[path]) {
      fieldErrors[path] = issue.message;
    }
  }
  return fieldErrors;
}
```

### Rationale
- In Zod v4 (and v3), `error.message` on a `ZodError` defaults to `JSON.stringify(error.issues)`.
- If an action blindly passes `error instanceof Error ? error.message : ...`, it sends a raw JSON string like `[ { "origin": "string", "code": "invalid_format", ... } ]` to the frontend.
- Using `formatZodError` extracts the developer-written Arabic strings (`"رقم الهاتف المحمول المصري غير صحيح"`) without any raw JSON artifacts.

### Alternatives Considered
- **Client-side JSON parsing of error string**: Parsing `try { JSON.parse(res.error) }` in the UI is brittle, leaks technical details over the wire, and breaks if a non-Zod error occurs.
- **Ad-hoc mapping in each server action**: Violates DRY. `src/actions/appointments.ts` already did `parsed.error.issues.map((i) => i.message).join(', ')`, while `public-booking.ts` did `error.message`. A centralized utility standardizes behavior across all actions.

---

## 2. Form Management in `PortalBookingView.tsx`

### Decision
Adopt `react-hook-form` + `@hookform/resolvers/zod` bound to `PublicBookingInputSchema` in `PortalBookingView.tsx`.
Step 4 inputs will register with `useForm`:
```typescript
const form = useForm<PublicBookingInput>({
  resolver: zodResolver(PublicBookingInputSchema),
  mode: 'onTouched',
  defaultValues: {
    patientName: registeredName,
    phone: registeredPhone,
    email: registeredEmail,
    sex: registeredSex,
    practitionerId,
    catalogItemId: selectedServiceId ?? '',
    appointmentDate: selectedDate,
    slotStartTime: selectedSlot ?? '',
    notes: '',
  },
});
```

### Rationale
- Enforces `.agents/rules/code-patterns.md § Form Pattern`.
- Replaces 6 fragmented `useState` hooks with a single unified form state.
- Binds validation directly to `PublicBookingInputSchema`, guaranteeing that client-side and server-side validation can never drift.
- Supports inline field-level errors (e.g. `form.formState.errors.phone?.message`) rendered directly under the corresponding input.

### Alternatives Considered
- **Keep `useState` and add manual regex check**: Fragile. Requires manually keeping the regex in sync with `PublicBookingInputSchema`. If the schema changes, the UI will drift.

---

## 3. Egyptian Phone Validation & Pre-fill Handling

### Decision
Maintain the canonical regex `^(\+?20|0)?1[0125][0-9]{8}$` in `PublicBookingInputSchema` and normalize using `normalizeEgyptianPhone` prior to saving.
For authenticated patients, when `isBookingForOther` is false, pre-populate from `patientProfile` and validate immediately.

### Rationale
- Egyptian mobile numbers must start with carrier prefixes `010` (Vodafone), `011` (Etisalat), `012` (Orange), or `015` (WE) and have exactly 11 digits (or 10 digits without the leading zero).
- Landlines (`02...`) and fictitious prefixes (`013...`, `014...`, `016...`) must be rejected.
