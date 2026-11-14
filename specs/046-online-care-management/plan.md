# Implementation Plan: Online Care Management & Telehealth Decoupling (المتابعات الأونلاين)

**Branch**: `046-online-care-management` | **Date**: 2026-11-10 | **Spec**: [specs/046-online-care-management/spec.md](file:///c:/wamp64/www/Nutrishift-Portal/specs/046-online-care-management/spec.md)

**Input**: Feature specification from `specs/046-online-care-management/spec.md`

---

## Summary

Establishes a dedicated, decoupled **Online Care Management Hub** (`/admin/online-care` / `المتابعات الأونلاين`) separated completely from physical clinic waiting room queues (`/admin/queue`). Introduces the 5 atomic remote care services and 4 official Nutrishift subscription tiers (`basic`, `comprehensive`, `intensive`, `vip`), a live Telehealth Session Cockpit with Google Meet integration, an asynchronous taskboard for dietitians, and an automated dual-write webhook ingesting Fillout assessment surveys (`evu5SnvQzaus`) into ERPNext with secondary Google Sheets archiving.

---

## Technical Context

**Language/Version**: TypeScript 5.x (`strict: true`)  
**Primary Dependencies**: Next.js 16 (App Router), React 19, Zod 3.x, Tailwind CSS 4, Radix UI / shadcn/ui, Redis (ioredis)  
**Storage**: ERPNext Healthcare v15 (MariaDB), Redis 6379, Google Sheets / Drive API  
**Testing**: Vitest (`pnpm test`)  
**Target Platform**: Web application (Desktop for dietitians/doctors + Mobile responsive for patients)  
**Project Type**: Healthcare Clinical SaaS & Patient Portal  
**Performance Goals**: < 200ms page load for online care taskboard, zero queue lock contention with physical desk  
**Constraints**: Zero silent fallbacks (Fail Loud), MariaDB strict datetime formatting (`YYYY-MM-DD HH:mm:ss`), no monkey-patching of ERPNext core DocTypes  
**Scale/Scope**: 4 online tiers, 5 atomic services, 3 sub-views (`/sessions`, `/assessments`, `/plans`)  

---

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-checked after Phase 1 design.*

| Principle | Compliance Status | Evidence / Implementation Mechanism |
| :--- | :--- | :--- |
| **I. Fail Loud** | ✅ PASS | All webhook ingestion and appointment scheduling errors throw contextual exceptions or return explicit `{ success: false, error }` results. |
| **II. No Hardcoded Values** | ✅ PASS | All labels, titles, and Arabic text centralized in `src/copy/online-care.ts`; route paths in `src/config/online-care.ts`. |
| **III. Plan Before Act** | ✅ PASS | Complete spec, research, data model, contracts, and plan generated before touching code. |
| **IV. Non-Destructive External Integration** | ✅ PASS | ERPNext extended via standard custom fields (`custom_modality`, `custom_meeting_link`) and custom DocType `Patient Assessment`. Core DocTypes untouched. |
| **V. SOLID & View-Component Separation** | ✅ PASS | Route views in `src/app/admin/online-care/views/` decoupled from reusable UI components in `src/components/admin/online-care/`. |
| **VI. Strict Type Safety** | ✅ PASS | Full Zod validation in `contracts/online-care.contract.ts`; zero use of `any`. |
| **VII. Quality Gate** | ✅ PASS | Pre-commit and pre-completion verification required: `pnpm lint && pnpm type-check && pnpm test && pnpm build`. |

---

## Project Structure

### Documentation (this feature)

```text
specs/046-online-care-management/
├── spec.md              # Feature specification
├── plan.md              # This implementation plan
├── research.md          # Architectural research & decisions
├── data-model.md        # Entity definitions & catalog structures
├── quickstart.md        # Developer setup & testing guide
└── contracts/
    └── online-care.contract.ts  # Zod boundary contracts
```

### Source Code Changes

```text
src/
├── app/
│   ├── admin/
│   │   └── online-care/             # New dedicated route
│   │       ├── layout.tsx           # Online care sub-navigation layout
│   │       ├── page.tsx             # Redirect to /sessions
│   │       ├── sessions/page.tsx    # Live Telehealth Video Cockpit
│   │       ├── assessments/page.tsx # Fillout Assessment Audits
│   │       └── plans/page.tsx       # Meal Plan Generation Taskboard
│   └── api/
│       └── webhooks/
│           └── assessments/route.ts # Fillout webhook receiver (dual-write)
├── components/
│   └── admin/
│       ├── AdminSidebar.tsx         # Add "المتابعات الأونلاين" navigation item
│       ├── LiveQueueBoard.tsx       # Filter out custom_modality === 'Telehealth'
│       └── online-care/             # Reusable UI widgets
│           ├── TelehealthSessionCard.tsx
│           ├── AssessmentPreviewDrawer.tsx
│           └── OnlineCareTaskCard.tsx
├── config/
│   └── online-care.ts               # Routes, statuses, thresholds
├── copy/
│   ├── online-care.ar.ts            # Arabic localization
│   └── online-care.en.ts            # English localization
├── modules/
│   ├── appointments/
│   │   └── application/
│   │       └── book-appointment.action.ts  # Add custom_modality & meeting link
│   └── catalog/
│       └── domain/
│           └── catalog.types.ts     # Add 'online_nutrition_program' to ServiceTypeEnum
└── lib/
    └── erpnext/
        └── assessments.ts           # ERPNext Patient Assessment & Vitals gateway
```

---

## Execution Phases

### Phase 0: Catalog & Modality Foundation
1. Add `'online_nutrition_program'` to `ServiceTypeEnum` in `src/modules/catalog/domain/catalog.types.ts`.
2. Add `custom_modality: z.enum(['In-Clinic', 'Telehealth']).default('In-Clinic')` to `BookAppointmentInputSchema`.
3. Add `OFFICIAL_ONLINE_PACKAGES` and `REMOTE_CARE_SERVICES` to the catalog repository and seeders.

### Phase 1: Physical Queue Decoupling
1. Update `LiveQueueBoard.tsx` and `appointment.repo.ts` to filter out `custom_modality === 'Telehealth'`.
2. Verify physical queue metrics (delay, wait time, TV caller) are isolated to in-clinic arrivals.

### Phase 2: Online Care Desk UI (`/admin/online-care`)
1. Create `src/app/admin/online-care/layout.tsx` with tabs:
   - `جلسات الفيديو المباشرة` (`/sessions`)
   - `تدقيق الاستبيانات` (`/assessments`)
   - `الخطط الغذائية` (`/plans`)
2. Build `TelehealthSessionCard.tsx` with Google Meet launch and countdown.
3. Build `AssessmentPreviewDrawer.tsx` rendering Fillout question answers.
4. Add `AdminSidebar` entry for `المتابعات الأونلاين`.

### Phase 3: Fillout Assessment Webhook & Dual-Write
1. Implement `POST /api/webhooks/assessments/route.ts`.
2. Extract Vitals (`weight`, `height`, `bmi`) and upsert ERPNext `Vital Signs`.
3. Save full JSON payload to ERPNext `Patient Assessment`.
4. Append backup record to Google Sheets.

### Phase 4: Verification & Quality Gate
1. Unit tests for `TelehealthSessionSchema`, `FilloutWebhookPayloadSchema`, and catalog packages.
2. Run `pnpm lint && pnpm type-check && pnpm test && pnpm build`.
