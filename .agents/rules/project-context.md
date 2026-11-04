# Project Context

> **Scope**: Project identity, tech stack, workspace layout, and integration map.
> Read this before making any architectural or dependency decision.

---

## Project Identity

- **Name**: Nutrishift Patient Portal
- **Type**: Greenfield standalone Next.js application (clinical/healthcare SaaS)
- **Repository**: `c:\wamp64\www\Nutrishift-Portal`
- **Stage**: Active development — no production traffic yet

---

## Tech Stack (Canonical — Do Not Deviate Without Authorization)

| Layer | Technology | Version / Notes |
|---|---|---|
| Framework | **Next.js 16** | App Router, Turbopack, PPR, `use cache` directive |
| Language | **TypeScript 5.x** | `strict: true` — non-negotiable |
| Auth | **Auth.js v5** (NextAuth beta) | JWT strategy, no DB adapter |
| Styling | **Tailwind CSS 4** | CSS-first, zero-config |
| UI Components | **shadcn/ui** | Copy-paste, fully owned |
| Forms | **React Hook Form + Zod** | Client + server validation |
| HTTP | **native `fetch()`** | Next.js 16 extended fetch — no axios |
| Package Manager | **pnpm** | Do not use npm or yarn |
| Error Monitoring | **Sentry** | Must wrap all critical paths |

---

## Key Integrations

| System | Role | Notes |
|---|---|---|
| **ERPNext** | Backend ERP / data source | REST API, may be slow — always timeout + retry |
| **ERPNext HMS** | Healthcare management module | Patient records, appointments, financials |

---

## Directory Contract

```
src/
├── app/               # Next.js App Router pages and layouts
├── components/        # Shared UI components (shadcn/ui base + custom)
├── features/          # Feature-scoped modules (co-located logic, hooks, types)
│   └── [feature]/
│       ├── components/
│       ├── hooks/
│       ├── types.ts
│       └── *.test.ts
├── lib/               # Pure utilities, framework-agnostic helpers
├── server/            # Server-only code (API clients, DB access)
│   └── erpnext/       # ERPNext API integration layer
├── config/            # All constants, env schema, route registry
├── copy/              # All user-facing strings, error messages, labels
└── types/             # Shared global TypeScript types and Zod schemas
```

---

## Reference Codebase Policy

> `mdiprove-local` (`c:\wamp64\www\mdiprove-local`) is a **read-only reference** codebase.
> - Study patterns and business logic there for inspiration only.
> - **Never copy code** directly — re-implement cleanly in TypeScript.
> - **Never modify** anything inside `mdiprove-local`. It is frozen.

---

## Environment Variables

All environment access must go through a validated schema:

```typescript
// src/config/env.ts — single source of truth for all env vars
import { z } from 'zod';

const EnvSchema = z.object({
  ERPNEXT_BASE_URL: z.string().url(),
  ERPNEXT_API_KEY: z.string().min(1),
  ERPNEXT_API_SECRET: z.string().min(1),
  NEXTAUTH_SECRET: z.string().min(32),
  NEXTAUTH_URL: z.string().url(),
  SENTRY_DSN: z.string().url().optional(),
  NODE_ENV: z.enum(['development', 'test', 'production']),
});

export const env = EnvSchema.parse(process.env);
// Throws at startup if any required var is missing — fail loud.
```
