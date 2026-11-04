# Security Rules

> **Scope**: Security requirements specific to the Nutrishift Portal.
> This project handles **clinical healthcare data** — security is non-negotiable.

---

## Data Classification

| Class | Examples | Treatment |
|---|---|---|
| **Critical** | Patient records, diagnoses, prescriptions | Encrypted at rest + in transit, access-logged |
| **Sensitive** | Contact info, financial records | Validated, never logged raw |
| **Internal** | User session, role data | Validated, short-lived |
| **Public** | Static UI, labels | No restrictions |

---

## Authentication & Authorization

- **Auth.js v5** with JWT strategy — configured in `src/auth.ts`
- All routes protected by default — opt-in to public access, never opt-out of protection
- Role-based access control enforced at the **server action / API route level** — never trust client-side role checks
- Session token lifetime: 7 days max; refresh on activity

```typescript
// Every server action must verify session
import { auth } from '@/auth';

export async function sensitiveAction(input: unknown) {
  const session = await auth();
  if (!session?.user) throw new Error('Unauthorized');
  if (session.user.role !== 'practitioner') throw new Error('Forbidden');
  // proceed
}
```

---

## Input Validation

- **Every** external input validated with Zod before use
- Applies to: form submissions, URL params, search params, API responses, env vars
- Validation errors → throw, never default to empty/null

---

## Secrets Management

- **Never** hardcode secrets — use `.env.local` locally, Vercel env in production
- **Never** log secrets, tokens, or patient data
- API keys validated on startup via `src/config/env.ts`

---

## ERPNext API Security

- API key + secret stored in env vars only
- All ERPNext calls server-side only — never expose credentials to client
- Timeout enforced on every request (`API_CONFIG.ERPNext.timeout`)
- Rate limiting awareness — back off on 429 responses

---

## Clinical Data Rules

- **No patient data in URLs** (no name, DOB, diagnosis in query strings)
- **No patient data in client-side logs** (`console.log` of patient objects is forbidden)
- **Audit log** every write operation on patient records
- **Minimum data principle** — fetch only the fields needed for the current view
