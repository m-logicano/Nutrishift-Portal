# Tasks: 034 - Reception Fee Collection Modal Redesign

**Input**: Design documents from `/specs/034-fee-collection-modal/`  
**Prerequisites**: `spec.md`, `plan.md`, `research.md`, `data-model.md`, `contracts/`  
**Status**: Completed

---

## Phase 1: Setup & Localized Copy

- [x] T001 [P] Add centralized Arabic copy for the fee collection modal in `src/copy/appointments.ts` under `feeCollectionModal` (title, ledger headers, preset chips, contextual placeholders, submit actions).

---

## Phase 2: Foundational & Dialog Framing

- [x] T002 [US1] Update `Dialog.Content` and overlay in `src/components/admin/AppointmentsDirectory.tsx` to provide a spacious, clean dialog container (`max-w-xl`, `rounded-3xl`, `p-0`, `overflow-hidden`).

---

## Phase 3: Modern Collection Header & 3-Tier Ledger

- [x] T003 [US1] Implement dedicated patient summary header in `src/components/admin/FinancialPaymentControl.tsx` with patient name, ID badge, payment status pill, and accessible dismiss button (`X`).
- [x] T004 [US2] Implement 3-tier financial ledger cards in `src/components/admin/FinancialPaymentControl.tsx` for `mode === 'collection'` displaying:
  1. `إجمالي تكلفة الخدمة` (Gross - Discount)
  2. `المسدد مسبقاً` (Historical paid amount)
  3. `المتبقي المطلوب للتحصيل` (Outstanding balance to collect).

---

## Phase 4: Rapid Preset Chips & Tactile Payment Modes

- [x] T005 [US3] Replace cramped HTML `<select>` with interactive one-tap preset chips (`كامل المتبقي`, `النصف`, `25%`, `مبلغ مخصص`) and clean stepper in `src/components/admin/FinancialPaymentControl.tsx`.
- [x] T006 [US4] Upgrade payment mode cards in `src/components/admin/FinancialPaymentControl.tsx` with high-contrast tactile active states and dynamic contextual placeholders for reference input.

---

## Phase 5: Action Bar & Verification Gate

- [x] T007 [US5] Elevate modal action footer with clear "إلغاء" and high-emphasis "تأكيد تحصيل {amount} ج.م" CTA with loading spinner in `src/components/admin/FinancialPaymentControl.tsx`.
- [x] T008 [P] Add unit/integration test in `test/financial-payment-control.test.tsx` verifying ledger calculations, preset chips, and collection mode rendering.
- [x] T009 Run verification gate (`pnpm lint`, `pnpm type-check`, `pnpm test`) to guarantee zero regressions.
