# Implementation Plan: Doctor Duty Telemetry Cockpit Refinements

**Branch**: `036-doctor-duty-telemetry` | **Date**: 2026-11-07 | **Spec**: [spec.md](file:///c:/wamp64/www/Nutrishift-Portal/specs/036-doctor-duty-telemetry/spec.md)

**Input**: User request:
1. Make items in "لوحة متابعة دوام الطبيب والطابور" a bit smaller to be compact size.
2. Delete "تحديث فوري عبر نظام البصمة وجدول المواعيد".
3. Move "حالات الانتظار الحالية: 3•الحالات المتبقية: 4•مؤشر الالتزام: 100%" to card of مسار الدوام الفعلي اليوم.
4. Fix "لوحة متابعة دوام الطبيب والطابورعيادة [--] جميع الأطباء" (load doctor data properly and add doctor filter to filter content shown).

---

## Summary

Refine the Doctor Duty Telemetry Cockpit component (`DoctorDutyTelemetryCard`) on `/admin/queue` by:
1. Scaling down padding and typography across the cockpit and its 6 bento metric cards into an executive compact layout.
2. Deleting the redundant static tagline `"تحديث فوري عبر نظام البصمة وجدول المواعيد"`.
3. Moving the operational live metrics strip into `DoctorDutyTimelineGauge` (`مسار الدوام الفعلي اليوم`), eliminating the redundant bottom footer.
4. Adding an interactive doctor selection dropdown to the cockpit header, computing real aggregate schedule/attendance metrics when "جميع الأطباء" is active (displaying `كافة العيادات` instead of `عيادة [--]`), and updating the queue table filter upon selection.

---

## Technical Context

**Language/Version**: TypeScript 5.x, React 19, Next.js 16 (App Router)  
**Primary Dependencies**: Tailwind CSS, Lucide React, Zod  
**Storage**: ERPNext Healthcare DocTypes, Redis (queue cache & schedules)  
**Testing**: Vitest (`DoctorDutyTelemetryCard.test.tsx`)  
**Target Platform**: Modern desktop & mobile browsers (Clinic Admin Portal)  
**Constraints**: Follow Constitution Rule §1 (Fail Loud), Rule §2 (No Hardcoded Values), strict TypeScript, backward compatibility with TV signage.

---

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- **Fail Loud**: If calculations fail or data is missing, errors are surfaced contextually without silent fallbacks.
- **No Hardcoded Values**: All copy resides in `src/copy/tv-display.ts` or `src/copy/appointments.ts`.
- **Plan Before Act**: Detailed plan stated with explicit user acknowledgment before modifying implementation files.
- **Strict Type Safety**: TypeScript `strict: true`, no `any`, typed props matching `doctor-duty-telemetry.contract.ts`.
- **Verification Gate**: `pnpm lint && pnpm type-check && pnpm test && pnpm build` must pass.

---

## Project Structure & Affected Files

```text
src/
├── components/
│   └── admin/
│       ├── LiveQueueBoard.tsx                        # Pass practitioners, wire onSelectPractitioner, aggregate schedule bounds
│       └── queue/
│           ├── DoctorDutyTelemetryCard.tsx           # Compact layout, delete static text, remove bottom strip, doctor filter in header
│           ├── DoctorDutyTimelineGauge.tsx           # Incorporate waiting, remaining, punctuality metrics into timeline card
│           └── DoctorDutyTelemetryCard.test.tsx      # Comprehensive tests for compact layout, string deletion, metric move, filter
├── copy/
│   └── tv-display.ts                                 # Centralized labels (allClinics, allSpecialties)
specs/036-doctor-duty-telemetry/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
└── contracts/
    └── doctor-duty-telemetry.contract.ts
```

---

## Implementation Steps & Approach

### Step 1: Update `DoctorDutyTimelineGauge.tsx`
- Add optional props: `waitingQueueCount?: number`, `remainingCount?: number`, `punctualityPercentage?: number`.
- Render the live operational metrics badge strip inside the timeline card container below the progress bar / timestamps.
- Adjust spacing and padding for compact density (`p-3 sm:p-3.5`).

### Step 2: Refactor `DoctorDutyTelemetryCard.tsx`
- Reduce outer padding (`p-4 sm:p-5`) and inner spacing (`space-y-4`).
- Shrink Stethoscope avatar container (`h-11 w-11 sm:h-12 sm:w-12`).
- Replace static text / `عيادة [--]` with dynamic room badge (`كافة العيادات` when `all` or `--`).
- Add doctor selection dropdown in header when `practitioners` list is supplied.
- Scale down bento card grid padding (`p-3 sm:p-3.5`) and font sizes (`text-lg sm:text-xl font-black`).
- Delete `"تحديث فوري عبر نظام البصمة وجدول المواعيد"`.
- Remove the bottom operational footer strip (since its metrics now live inside `DoctorDutyTimelineGauge`).

### Step 3: Enhance `LiveQueueBoard.tsx`
- Aggregate doctor schedules when `selectedPractitioner === 'all'` (earliest `schedStart`, latest `schedEnd`).
- Merge all active and appointment-present practitioners into `allAvailablePractitioners`.
- Pass `practitioners`, `selectedPractitionerId`, and `onSelectPractitioner` to `DoctorDutyTelemetryCard`.
- Ensure selecting a doctor in either the cockpit or the table search bar updates the shared `selectedPractitioner` state.

### Step 4: Verification & Test Suite
- Update `DoctorDutyTelemetryCard.test.tsx` with assertions for compact classes, string removal, timeline gauge metrics, and doctor filter.
- Run `pnpm test src/components/admin/queue/DoctorDutyTelemetryCard.test.tsx`.
- Run full verification gate (`pnpm lint && pnpm type-check && pnpm test`).
