# Git Feature-Based Atomic Commits Implementation Plan (Batch 3)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Group all 55 modified and newly created files in `Nutrishift-Portal` into 10 coherent, atomic feature commits with comprehensive per-file descriptions, including the newly finished Clinic Financial Hub desk (`specs/002-financial-tab/*`), and execute automated staging and committing with real-time progress logging to `project-docs/git-commit-progress.log`.

**Architecture:** A 10-stage commit pipeline ordered by architectural dependency:
1. `refactor(appointments)`: Application action services boundary (`server-only`)
2. `feat(admin)`: Backend server actions & domain services for reception, queue, and patient lookup
3. `feat(admin)`: Patient search combobox with recent patients, size variants, and document upload integration
4. `feat(admin)`: Quick patient intake modal redesign with accordion sections & Egyptian carrier detection
5. `feat(admin)`: Reception booking success voucher with print ticket, cancel, and reschedule dialogs
6. `feat(admin)`: Quick appointment dialog & 1-click patient booking from directory
7. `feat(admin)`: Reception desk interactive 5-KPI ribbon, date stepper, and golden flare styling
8. `feat(admin)`: Live patient queue and waiting room board with sidebar navigation
9. `feat(financial)`: Clinic financial desk, payment collection, shift closeout, and thermal receipts
10. `docs`: Batch 3 commit execution plan, progress log, and automation script

An automated PowerShell script (`scripts/commit-features-batch3.ps1`) handles file staging, structured multi-line UTF-8 commit message formatting, verification, and progress logging.

**Tech Stack:** Git, PowerShell, Next.js 16, TypeScript, React 19, Vitest, ERPNext API

**Spec:** User request to group related git changes into feature updates with detailed per-file descriptions, exclude residual/debug/unneeded files, and automate processing with progress logging in `Nutrishift-Portal`.

## Global Constraints

- Retain all existing commits on `main` up to `48d3de8`. No git resets.
- Strictly exclude residual files: `specs/002-financial-tab/*` (10 unstarted draft spec files for unimplemented financial feature).
- Every commit message must follow Conventional Commits and include:
  1. A concise, semantic header.
  2. A high-level architectural overview.
  3. An itemized, file-by-file description detailing the specific changes in each file.
- All actions, staged files, commit hashes, and timestamps must be logged to `project-docs/git-commit-progress.log`.
- Vitest tests must pass before and after execution.
- No uncommitted or untracked residual files must remain after execution (except the intentionally excluded `specs/002-financial-tab/`).

## Review Focus

1. Residual files: ensure `specs/002-financial-tab/` is never staged or committed.
2. Complete coverage: verify all 39 files are allocated to exactly one group with zero files left uncommitted.
3. Bisectability & build integrity: each commit group must represent a cohesive, self-contained milestone.
4. Shell escaping: multi-line commit messages in PowerShell must use clean UTF-8 temporary message files to prevent parsing errors.
5. Verification: run `git status` and `npm test` post-execution to confirm clean working tree and passing test suite.

---

### Task 1: Create Automated Commit Script (`scripts/commit-features-batch3.ps1`)

**Files:**
- Create: `scripts/commit-features-batch3.ps1`

- [ ] **Step 1: Write automated script `scripts/commit-features-batch3.ps1`**
  Script will define:
  - `Log-Message` helper writing to console and `project-docs/git-commit-progress.log`
  - `Execute-Commit` helper staging specified files, creating UTF-8 temp message file, running `git commit`, and logging commit hash
  - Exclusion verification confirming `specs/002-financial-tab/` is ignored
  - 8 group definitions with detailed multi-line descriptions
  - Dry-run capability (`-DryRun`)
  - Post-execution verification running `npm test` and reporting `git status`

---

### Task 2: Commit Group 1 - Appointment Application Services Boundary

**Files:**
- `src/modules/appointments/application/book-appointment.action.ts`
- `src/modules/appointments/application/cancel-appointment.action.ts`
- `src/modules/appointments/application/check-in-appointment.action.ts`
- `src/modules/appointments/application/get-available-slots.action.ts`
- `src/modules/appointments/application/reschedule-appointment.action.ts`

- [ ] **Step 1: Stage Group 1 files**
  ```powershell
  git add src/modules/appointments/application/book-appointment.action.ts `
          src/modules/appointments/application/cancel-appointment.action.ts `
          src/modules/appointments/application/check-in-appointment.action.ts `
          src/modules/appointments/application/get-available-slots.action.ts `
          src/modules/appointments/application/reschedule-appointment.action.ts
  ```

- [ ] **Step 2: Commit Group 1 with detailed per-file descriptions**
  Message:
  ```
  refactor(appointments): enforce server-only boundary on application action services

  - src/modules/appointments/application/book-appointment.action.ts: Replace 'use server' with 'server-only' to keep bookAppointment as internal domain service.
  - src/modules/appointments/application/cancel-appointment.action.ts: Replace 'use server' with 'server-only' to keep cancelAppointment as internal domain service.
  - src/modules/appointments/application/check-in-appointment.action.ts: Replace 'use server' with 'server-only' to keep checkInAppointment as internal domain service.
  - src/modules/appointments/application/get-available-slots.action.ts: Replace 'use server' with 'server-only' to keep getAvailableSlots as internal domain service.
  - src/modules/appointments/application/reschedule-appointment.action.ts: Replace 'use server' with 'server-only' to keep rescheduleAppointment as internal domain service.
  ```

---

### Task 3: Commit Group 2 - Admin Backend Server Actions & Domain Services

**Files:**
- `src/modules/admin/patient-directory.ts`
- `src/modules/admin/appointment-desk.ts`
- `src/actions/admin.ts`
- `test/admin-patient-directory.test.ts`
- `test/admin-reception-booking.test.ts`

- [ ] **Step 1: Stage Group 2 files**
  ```powershell
  git add src/modules/admin/patient-directory.ts `
          src/modules/admin/appointment-desk.ts `
          src/actions/admin.ts `
          test/admin-patient-directory.test.ts `
          test/admin-reception-booking.test.ts
  ```

- [ ] **Step 2: Commit Group 2 with detailed per-file descriptions**
  Message:
  ```
  feat(admin): expand server actions and domain services for reception, queue, and patient lookup

  - src/modules/admin/patient-directory.ts: Update searchPatients to query latest created patients via order_by=creation desc when search query is empty.
  - src/modules/admin/appointment-desk.ts: Add positionInQueue parameter to updateAppointmentStatus and record in ERPNext update payload and audit metadata.
  - src/actions/admin.ts: Implement receptionCancelAppointmentAction for accidental booking rollback, receptionRescheduleAppointmentAction, getRecentPatientsAction, update searchPatientsAction with configurable limit, and add queue revalidation.
  - test/admin-patient-directory.test.ts: Add unit tests verifying recent patient retrieval on empty query and configurable recentLimit.
  - test/admin-reception-booking.test.ts: Add unit tests verifying accidental cancellation reason invariant, reschedule parameters validation, and BookingSuccessData contract.
  ```

---

### Task 4: Commit Group 3 - Patient Search Combobox & Primitives

**Files:**
- `src/components/admin/PatientSearchCombobox.tsx`
- `src/components/ui/patient-search-combobox.tsx`
- `src/components/admin/UploadDocumentForm.tsx`
- `src/lib/i18n/dictionaries.ts`

- [ ] **Step 1: Stage Group 3 files**
  ```powershell
  git add src/components/admin/PatientSearchCombobox.tsx `
          src/components/ui/patient-search-combobox.tsx `
          src/components/admin/UploadDocumentForm.tsx `
          src/lib/i18n/dictionaries.ts
  ```

- [ ] **Step 2: Commit Group 3 with detailed per-file descriptions**
  Message:
  ```
  feat(admin): enhance patient search combobox with recent patients and size variants

  - src/components/admin/PatientSearchCombobox.tsx: Add size variants (sm/md/lg), recent patients dropdown on focus, clear button, built-in walk-in creation dialog support, and selected confirmation badge.
  - src/components/ui/patient-search-combobox.tsx: Provide canonical UI export bridge for PatientSearchCombobox and types.
  - src/components/admin/UploadDocumentForm.tsx: Replace raw text input for Patient ID with PatientSearchCombobox with selection state handling.
  - src/lib/i18n/dictionaries.ts: Add multilingual dictionary entries for recent patients title, search results title, loading text, and count badge across Saudi, Egyptian, and English locales.
  ```

---

### Task 5: Commit Group 4 - Quick Patient Intake Modal Redesign

**Files:**
- `src/components/admin/QuickPatientCreateDialog.tsx`
- `test/quick-appointment-dialog.test.ts`
- `docs/superpowers/specs/2026-10-31-quick-patient-modal-accordion-design.md`
- `specs/001-quick-patient-modal/contracts/quick-patient-create.contract.md`
- `specs/001-quick-patient-modal/data-model.md`
- `specs/001-quick-patient-modal/plan.md`
- `specs/001-quick-patient-modal/quickstart.md`
- `specs/001-quick-patient-modal/research.md`
- `specs/001-quick-patient-modal/spec.md`
- `specs/001-quick-patient-modal/tasks.md`

- [ ] **Step 1: Stage Group 4 files**
  ```powershell
  git add src/components/admin/QuickPatientCreateDialog.tsx `
          test/quick-appointment-dialog.test.ts `
          docs/superpowers/specs/2026-10-31-quick-patient-modal-accordion-design.md `
          specs/001-quick-patient-modal/
  ```

- [ ] **Step 2: Commit Group 4 with detailed per-file descriptions**
  Message:
  ```
  feat(admin): redesign quick patient intake modal with accordion sections

  - src/components/admin/QuickPatientCreateDialog.tsx: Replace rigid 3-tab layout with streamlined single-view modal and collapsible accordions; add 2-column core identity grid with real-time Egyptian phone carrier detection, gender segmented pills, two-way Age/DOB sync, and dual-mode intake.
  - test/quick-appointment-dialog.test.ts: Vitest suite asserting Vodafone/Orange/e&/WE carrier validation, +20 normalization, RTL slot time formatting, and Age/DOB boundary math.
  - docs/superpowers/specs/2026-10-31-quick-patient-modal-accordion-design.md: Design specification document for accordion-based quick intake dialog.
  - specs/001-quick-patient-modal/*: Specification documents, data model, contract schemas, research, quickstart guide, and completed tasks tracking.
  ```

---

### Task 6: Commit Group 5 - Reception Booking Voucher & Post-Booking Operations

**Files:**
- `src/components/admin/BookingSuccessView.tsx`
- `src/components/admin/QuickBookingForm.tsx`

- [ ] **Step 1: Stage Group 5 files**
  ```powershell
  git add src/components/admin/BookingSuccessView.tsx `
          src/components/admin/QuickBookingForm.tsx
  ```

- [ ] **Step 2: Commit Group 5 with detailed per-file descriptions**
  Message:
  ```
  feat(admin): add reception booking success voucher with cancel and reschedule dialogs

  - src/components/admin/BookingSuccessView.tsx: Create full-screen executive booking confirmation and thermal voucher view with 1-click code copying, printable thermal voucher, quick reschedule modal, and cancellation dialog with preset reasons.
  - src/components/admin/QuickBookingForm.tsx: Replace cramped inline success banner with dedicated full-size BookingSuccessView screen and pass complete BookingSuccessData payload.
  ```

---

### Task 7: Commit Group 6 - Quick Appointment Modal & Patient Directory Booking

**Files:**
- `src/components/admin/QuickAppointmentDialog.tsx`
- `src/components/admin/PatientsHeaderActions.tsx`
- `src/components/admin/PatientDirectoryTable.tsx`
- `src/components/admin/PatientSearchInput.tsx`
- `src/app/admin/patients/page.tsx`

- [ ] **Step 1: Stage Group 6 files**
  ```powershell
  git add src/components/admin/QuickAppointmentDialog.tsx `
          src/components/admin/PatientsHeaderActions.tsx `
          src/components/admin/PatientDirectoryTable.tsx `
          src/components/admin/PatientSearchInput.tsx `
          src/app/admin/patients/page.tsx
  ```

- [ ] **Step 2: Commit Group 6 with detailed per-file descriptions**
  Message:
  ```
  feat(admin): introduce quick appointment modal and 1-click booking from patient directory

  - src/components/admin/QuickAppointmentDialog.tsx: Universal standalone appointment booking dialog accessible across admin portal with practitioner selector, service picker, slot grid, and patient lookup.
  - src/components/admin/PatientsHeaderActions.tsx: Header action buttons on Patients page for quick intake and full intake with floating toast notification.
  - src/components/admin/PatientDirectoryTable.tsx: Add 1-click 'حجز موعد' action button directly in patient directory table rows opening QuickAppointmentDialog.
  - src/components/admin/PatientSearchInput.tsx: Refine search bar and filter dropdowns with consistent height, borders, and focus rings.
  - src/app/admin/patients/page.tsx: Connect PatientsHeaderActions and provide clinicDefaults to enable direct appointment booking from table rows.
  ```

---

### Task 8: Commit Group 7 - Reception Desk Layout & Interactive KPI Ribbon

**Files:**
- `src/components/admin/AppointmentsDeskManager.tsx`
- `src/components/admin/AppointmentsDirectory.tsx`
- `src/app/globals.css`

- [ ] **Step 1: Stage Group 7 files**
  ```powershell
  git add src/components/admin/AppointmentsDeskManager.tsx `
          src/components/admin/AppointmentsDirectory.tsx `
          src/app/globals.css
  ```

- [ ] **Step 2: Commit Group 7 with detailed per-file descriptions**
  Message:
  ```
  feat(admin): polish reception desk with interactive 5-KPI ribbon and date stepper

  - src/components/admin/AppointmentsDeskManager.tsx: Upgrade reception header with clinic branding, live date badge, quick booking trigger, and directory count badge; synchronize appointment lists on booking.
  - src/components/admin/AppointmentsDirectory.tsx: Transform top KPIs into interactive 5-card ribbon with count-first hierarchy and active golden flare selection; add day stepper navigation and quick reset filters button.
  - src/app/globals.css: Add .active-golden-flare utility class and pulsating keyframe animation for active KPI cards.
  ```

---

### Task 9: Commit Group 8 - Live Patient Queue & Waiting Room Board

**Files:**
- `src/modules/admin/appointment-desk.ts` (already staged in Task 3)
- `src/app/admin/queue/page.tsx`
- `src/components/admin/LiveQueueBoard.tsx`
- `src/components/admin/AdminSidebar.tsx`
- `src/components/admin/MobileNavDrawer.tsx`
- `src/app/admin/ops/page.tsx`

- [ ] **Step 1: Stage Group 8 files**
  ```powershell
  git add src/app/admin/queue/page.tsx `
          src/components/admin/LiveQueueBoard.tsx `
          src/components/admin/AdminSidebar.tsx `
          src/components/admin/MobileNavDrawer.tsx `
          src/app/admin/ops/page.tsx
  ```

- [ ] **Step 2: Commit Group 8 with detailed per-file descriptions**
  Message:
  ```
  feat(admin): add live patient queue and waiting room board

  - src/app/admin/queue/page.tsx: New server page protected by requireStaff('admin', 'receptionist') rendering the live waiting room queue board.
  - src/components/admin/LiveQueueBoard.tsx: Real-time waiting room board supporting Up Next alerts, patient admission, status transitions, doctor filtering, caller bell chime, and queue reordering.
  - src/components/admin/AdminSidebar.tsx: Add 'شاشة انتظار المرضى' navigation item with live badge and rename ops tab.
  - src/components/admin/MobileNavDrawer.tsx: Add live queue link to mobile navigation drawer.
  - src/app/admin/ops/page.tsx: Clarify BullMQ queue card titles for notifications and payments.
  ```

---

### Task 10: Commit Group 9 - Clinic Financial Hub, Payment Collection, Shift Closeout & Thermal Receipts

**Files:**
- `package.json`
- `pnpm-lock.yaml`
- `src/modules/admin/financial-types.ts`
- `src/modules/admin/financial.ts`
- `src/app/admin/financial/page.tsx`
- `src/components/admin/financial/`
- `src/dictionaries/locations-ar.json`
- `test/admin-financial.test.ts`
- `project-docs/erpnext-financial-architecture-review.md`
- `specs/002-financial-tab/`

- [ ] **Step 1: Stage Group 9 files**
  ```powershell
  git add package.json pnpm-lock.yaml `
          src/modules/admin/financial-types.ts `
          src/modules/admin/financial.ts `
          src/app/admin/financial/ `
          src/components/admin/financial/ `
          src/dictionaries/locations-ar.json `
          test/admin-financial.test.ts `
          project-docs/erpnext-financial-architecture-review.md `
          specs/002-financial-tab/
  ```

- [ ] **Step 2: Commit Group 9 with detailed per-file descriptions**

---

### Task 11: Commit Group 10 - Commit Execution Plan, Progress Log, and Automation Script

**Files:**
- `docs/superpowers/plans/2026-11-01-git-atomic-feature-commits-batch3.md`
- `project-docs/git-commit-progress.log`
- `scripts/commit-features-batch3.ps1`

- [ ] **Step 1: Stage Group 10 files**
  ```powershell
  git add docs/superpowers/plans/2026-11-01-git-atomic-feature-commits-batch3.md `
          project-docs/git-commit-progress.log `
          scripts/commit-features-batch3.ps1
  ```

- [ ] **Step 2: Commit Group 10 with detailed per-file descriptions**

---

### Task 12: Execution, Verification, and Progress Logging

- [ ] **Step 1: Run automated commit script**
  ```powershell
  powershell -ExecutionPolicy Bypass -File scripts/commit-features-batch3.ps1
  ```
- [ ] **Step 2: Verify all 34 test files pass**
  ```powershell
  npm test
  ```
- [ ] **Step 3: Verify git status confirms clean working directory with only excluded files untracked**
  ```powershell
  git status --short
  ```
- [ ] **Step 4: Verify recent commit log**
  ```powershell
  git log -n 8 --oneline
  ```
