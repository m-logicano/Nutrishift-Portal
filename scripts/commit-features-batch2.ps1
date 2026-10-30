# ==============================================================================
# NutriShift Portal - Automated Feature-Based Git Commit Processor (Batch 2)
# ==============================================================================
param (
    [switch]$DryRun = $false
)

$ErrorActionPreference = "Stop"
$logFile = "project-docs/git-commit-progress.log"
$totalTasks = 13

function Log-Message {
    param([string]$Message, [string]$Level = "INFO")
    $timestamp = Get-Date -Format "yyyy-MM-dd HH:mm:ss"
    $formatted = "[$timestamp] [$Level] $Message"
    Write-Host $formatted
    Add-Content -Path $logFile -Value $formatted -Encoding utf8
}

function Execute-Commit {
    param(
        [int]$StepNum,
        [string]$Title,
        [string[]]$StagePaths,
        [string]$CommitMessage
    )

    Log-Message "------------------------------------------------------------"
    Log-Message "Processing Step $StepNum of ${totalTasks}: $Title"

    foreach ($path in $StagePaths) {
        if (Test-Path $path) {
            Log-Message "Staging: $path"
            if (-not $DryRun) {
                git add $path
            }
        } else {
            Log-Message "Wildcard or path: $path"
            if (-not $DryRun) {
                git add $path
            }
        }
    }

    if ($DryRun) {
        Log-Message "[DRY-RUN] Would commit with message:`n$CommitMessage"
        return
    }

    $cached = git diff --cached --name-only
    if (-not $cached) {
        Log-Message "No changes staged for this group, skipping commit." "WARN"
        return
    }

    $tempMsgFile = [System.IO.Path]::GetTempFileName()
    try {
        [System.IO.File]::WriteAllText($tempMsgFile, $CommitMessage, [System.Text.Encoding]::UTF8)
        git commit -F $tempMsgFile
        $commitHash = git rev-parse --short HEAD
        Log-Message "Successfully committed: $commitHash - $Title" "SUCCESS"
    }
    finally {
        if (Test-Path $tempMsgFile) {
            Remove-Item -Force $tempMsgFile
        }
    }
}

# 1. Initialize Log Header
New-Item -ItemType Directory -Force -Path "project-docs" | Out-Null
Add-Content -Path $logFile -Value "`n============================================================" -Encoding utf8
Add-Content -Path $logFile -Value "NutriShift Portal - Automated Git Feature Commit Run (Batch 2)" -Encoding utf8
Add-Content -Path $logFile -Value "Started At: $(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')" -Encoding utf8
Add-Content -Path $logFile -Value "============================================================" -Encoding utf8

Log-Message "Starting Automated Processing Batch 2. DryRun mode: $DryRun"

# 2. Reset HEAD to baseline commit 959e952 to re-stage batch 2 changes
if (-not $DryRun) {
    Log-Message "Resetting HEAD soft to baseline commit 959e952..."
    git reset --soft 959e952
    git reset
}

# 3. Cleanup Residual & Unneeded Files
Log-Message "Cleaning up residual, debug, and unneeded files..."
if (Test-Path "erpnext_hms_seeders/__pycache__/seed_remote_api.cpython-313.pyc") {
    Log-Message "Removing residual compiled cache: erpnext_hms_seeders/__pycache__/seed_remote_api.cpython-313.pyc"
    git rm --cached -f "erpnext_hms_seeders/__pycache__/seed_remote_api.cpython-313.pyc" 2>$null
    Remove-Item -Force "erpnext_hms_seeders/__pycache__/seed_remote_api.cpython-313.pyc" -ErrorAction SilentlyContinue
}

# Stage & Commit .gitignore if modified
$giDiff = git diff .gitignore
if ($giDiff) {
    git add .gitignore
}

# ==============================================================================
# GROUP 1: Reference Architecture & Mediprove Inspiration Documentation
# ==============================================================================
$msg1 = @"
docs: add HMS reference plans, Mediprove architecture analysis, and seeder design specs

- docs/Appointment System Full Implementation Plan.pdf: Comprehensive PDF detailing full enterprise appointment system architecture and clinical workflows.
- docs/Appointment System Review.pdf: Architectural review documentation evaluating clinical appointment engine requirements and invariants.
- docs/superpowers/plans/2026-10-29-clinical-obsidian-shadcn-admin-design.md: Implementation plan for the obsidian emerald and gold clinical design system.
- docs/superpowers/plans/2026-10-29-dynamic-purchased-library-and-store-plan.md: Architecture plan for dynamic digital products store and customer library access.
- docs/superpowers/plans/2026-10-30-admin-sidebar-branding-typography.md: Design and execution plan for collapsible admin sidebar, branding, and Cairo/Alexandria typography.
- docs/superpowers/plans/2026-10-30-quick-patient-registration-modal-plan.md: Multi-step plan for fast receptionist patient registration dialog and validation.
- docs/superpowers/plans/2026-10-31-doctor-onboarding-seeder-plan.md: Specification and plan for the ERPNext doctor onboarding automation script and test suites.
- docs/superpowers/plans/2026-10-31-git-atomic-feature-commits-plan.md: Feature-based atomic commit plan and automation roadmap for batch 2 changes.
- docs/superpowers/specs/2026-10-30-admin-sidebar-branding-typography-design.md: Design specifications for admin navigation, drawer responsiveness, and typography rules.
- docs/superpowers/specs/2026-10-30-doctor-onboarding-seeder-design.md: Specifications for doctor user, practitioner, schedule, and service unit provisioning.
- docs/superpowers/specs/2026-10-30-quick-patient-registration-modal-design.md: UI/UX specification and validation schemas for receptionist quick patient creation.
- project-docs/mdiprove-inspiration/business-logic-from-mdiprove-local-to-impement-plan.md: Extraction of core clinical business rules and workflows from reference codebase.
- project-docs/mdiprove-inspiration/phases-1-3-imple-plan-appoi.md: Staged implementation roadmap mapping clinical appointment lifecycle across phases 1 to 3.
- project-docs/erpnext-fixtures/patient-appointment-custom-fields.json: Custom field schema fixtures required for Frappe/ERPNext Patient Appointment DocType.
- AGENTS.md: Update reference codebases policy explicitly marking mdiprove-local as read-only.
- scripts/commit-features-batch2.ps1: Automated feature-based git commit processor script.
"@
Execute-Commit -StepNum 1 -Title "Reference Architecture & Specifications" -StagePaths @(
    "docs/Appointment System Full Implementation Plan.pdf",
    "docs/Appointment System Review.pdf",
    "docs/superpowers/plans/2026-10-29-clinical-obsidian-shadcn-admin-design.md",
    "docs/superpowers/plans/2026-10-29-dynamic-purchased-library-and-store-plan.md",
    "docs/superpowers/plans/2026-10-30-admin-sidebar-branding-typography.md",
    "docs/superpowers/plans/2026-10-30-quick-patient-registration-modal-plan.md",
    "docs/superpowers/plans/2026-10-31-doctor-onboarding-seeder-plan.md",
    "docs/superpowers/plans/2026-10-31-git-atomic-feature-commits-plan.md",
    "docs/superpowers/specs/2026-10-30-admin-sidebar-branding-typography-design.md",
    "docs/superpowers/specs/2026-10-30-doctor-onboarding-seeder-design.md",
    "docs/superpowers/specs/2026-10-30-quick-patient-registration-modal-design.md",
    "project-docs/mdiprove-inspiration/business-logic-from-mdiprove-local-to-impement-plan.md",
    "project-docs/mdiprove-inspiration/phases-1-3-imple-plan-appoi.md",
    "project-docs/erpnext-fixtures/patient-appointment-custom-fields.json",
    "AGENTS.md",
    "scripts/commit-features-batch2.ps1"
) -CommitMessage $msg1

# ==============================================================================
# GROUP 2: Core Dependencies, UI Primitives (shadcn/radix) & Test Harness
# ==============================================================================
$msg2 = @"
feat(ui): add Shadcn UI primitives, Vitest configuration, and mock testing harnesses

- package.json & pnpm-lock.yaml: Add Radix UI primitive packages (dialog, tabs, separator, slot) and class-variance-authority for styling.
- components.json: Configure Shadcn CLI schema, aliases, and Tailwind integration paths.
- vitest.config.ts: Setup Vitest test runner with path alias resolution and environment isolation.
- src/components/ui/badge.tsx: Accessible badge component with variant styling (default, secondary, destructive, outline, success).
- src/components/ui/button.tsx: Button component supporting primary, outline, ghost, destructive, and link variants with size presets.
- src/components/ui/card.tsx: Compound card components (Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter).
- src/components/ui/input.tsx: Accessible form input component with custom focus states and placeholder styling.
- src/components/ui/separator.tsx: Radix UI separator component supporting horizontal and vertical dividers.
- src/components/ui/table.tsx: Composable table components (Table, TableHeader, TableBody, TableRow, TableHead, TableCell).
- src/components/ui/tabs.tsx: Accessible tab switching primitives with keyboard navigation and active state indicator.
- test/shadcn-components.test.ts: Unit tests validating render behavior and class applications across all UI primitives.
- test/mocks/auth.ts & test/mocks/server-only.ts: Test environment stubs mocking NextAuth sessions and server-only execution boundaries.
"@
Execute-Commit -StepNum 2 -Title "Dependencies, UI Primitives & Test Harness" -StagePaths @(
    "package.json",
    "pnpm-lock.yaml",
    "components.json",
    "vitest.config.ts",
    "src/components/ui/badge.tsx",
    "src/components/ui/button.tsx",
    "src/components/ui/card.tsx",
    "src/components/ui/input.tsx",
    "src/components/ui/separator.tsx",
    "src/components/ui/table.tsx",
    "src/components/ui/tabs.tsx",
    "test/shadcn-components.test.ts",
    "test/mocks/auth.ts",
    "test/mocks/server-only.ts"
) -CommitMessage $msg2

# ==============================================================================
# GROUP 3: Obsidian Emerald Design System, Typography & Global Layout
# ==============================================================================
$msg3 = @"
style(admin): implement clinical obsidian emerald theme, standard REM typography, and admin shell

- src/app/globals.css: Normalize base font sizing to eliminate 62.5% html rem conflict, define obsidian emerald color tokens, and custom scrollbars.
- src/app/screen.css & public/assets/built/screen.css: Update Casper styles to honor standard 16px rem scaling and Arabic font fallbacks.
- src/app/ghost-portal.css: Dark mode portal adjustments, glassmorphism filters, and emerald glowing card accents.
- src/app/layout.tsx: Inject web fonts (Alexandria, Cairo, Zain) and set default RTL direction and dark theme attributes.
- src/app/(auth)/layout.tsx & src/app/(auth)/login/page.tsx: Unified auth shell featuring branded backdrop and responsive login layout.
- src/app/admin/layout.tsx: Responsive admin application shell integrating sidebar, header breadcrumbs, and command palette.
- src/app/admin/page.tsx: Admin root entry redirecting authenticated staff directly to dashboard.
- src/components/admin/AdminBodyClass.tsx: Client utility syncing admin-specific CSS classes with the document root.
- test/admin-layout-structure.test.ts: Integration test verifying admin shell layout rendering and responsive container constraints.
- test/admin-typography.test.ts: Typography tests ensuring Cairo, Alexandria, and Zain fonts are properly configured without scaling regressions.
"@
Execute-Commit -StepNum 3 -Title "Obsidian Emerald Theme & Typography Normalization" -StagePaths @(
    "src/app/globals.css",
    "src/app/screen.css",
    "src/app/ghost-portal.css",
    "public/assets/built/screen.css",
    "src/app/layout.tsx",
    "src/app/(auth)/layout.tsx",
    "src/app/(auth)/login/page.tsx",
    "src/app/admin/layout.tsx",
    "src/app/admin/page.tsx",
    "src/components/admin/AdminBodyClass.tsx",
    "test/admin-layout-structure.test.ts",
    "test/admin-typography.test.ts"
) -CommitMessage $msg3

# ==============================================================================
# GROUP 4: Admin Navigation, Collapsible Sidebar & Command Palette
# ==============================================================================
$msg4 = @"
feat(admin): implement collapsible AdminSidebar, mobile navigation drawer, and command palette

- src/components/admin/AdminSidebar.tsx: Collapsible admin navigation sidebar featuring section cards, badges, logo display, and collapse state persistence.
- src/components/admin/MobileNavDrawer.tsx: Accessible mobile sliding drawer with smooth touch interactions and backdrop blur.
- src/components/admin/NavLink.tsx: Reusable navigation link with active state detection, hover glows, and accessibility attributes.
- src/components/admin/CommandPalette.tsx: Global command palette (Cmd+K / Ctrl+K) offering keyboard-driven navigation across admin modules.
- src/components/layout/Header.tsx: Header component with navigation shortcuts, user profile menu, and language switch controls.
- src/components/layout/Footer.tsx: Global layout footer with version badges, legal disclosures, and system status indicators.
- src/components/layout/Sidebar.tsx: Portal user sidebar navigation with subscription indicators and active route highlighting.
- test/admin-sidebar.test.ts: Unit tests covering sidebar toggle state, active item highlighting, and responsive drawer behavior.
"@
Execute-Commit -StepNum 4 -Title "Admin Navigation & Collapsible Sidebar" -StagePaths @(
    "src/components/admin/AdminSidebar.tsx",
    "src/components/admin/MobileNavDrawer.tsx",
    "src/components/admin/NavLink.tsx",
    "src/components/admin/CommandPalette.tsx",
    "src/components/layout/Header.tsx",
    "src/components/layout/Footer.tsx",
    "src/components/layout/Sidebar.tsx",
    "test/admin-sidebar.test.ts"
) -CommitMessage $msg4

# ==============================================================================
# GROUP 5: Clinical Appointment Engine, Slots & Queue Management
# ==============================================================================
$msg5 = @"
feat(appointments): implement clinical appointment engine, slot generation, queue calculator, and lifecycle actions

- src/lib/timezone.ts: Timezone utility handling Cairo/UTC conversions, DST handling, and date formatting.
- src/modules/appointments/types.ts & domain/appointment.types.ts: Core domain types for appointment statuses, visit types, slot intervals, and queues.
- src/modules/appointments/domain/duration-resolver.ts: Dynamic duration calculator resolving appointment lengths based on medical service requirements.
- src/modules/appointments/domain/queue-calculator.ts: Real-time queue calculator estimating patient waiting times and current clinic flow.
- src/modules/appointments/domain/slot-generator.ts: Deterministic slot generator computing available appointment windows from practitioner schedules and booked slots.
- src/modules/appointments/infrastructure/appointment.repo.ts: Repository layer querying and persisting appointment DocTypes in ERPNext.
- src/modules/appointments/infrastructure/practitioner.repo.ts: Repository layer querying healthcare practitioner profiles, departments, and linked schedules.
- src/modules/appointments/infrastructure/schedule.repo.ts: Repository fetching practitioner schedule configurations and time slot rules.
- src/modules/appointments/infrastructure/queue.cache.ts: Redis-backed queue state cache providing sub-millisecond wait time estimations.
- src/modules/appointments/slots.ts & booking.ts: Domain services orchestrating slot validation, concurrency locks, and appointment booking logic.
- src/modules/appointments/application/book-appointment.action.ts: Server action validating input, creating ERPNext appointment, and triggering notifications.
- src/modules/appointments/application/cancel-appointment.action.ts: Server action processing cancellations, freeing slots, and updating queue positions.
- src/modules/appointments/application/check-in-appointment.action.ts: Server action transitioning appointments to 'Checked In' and advancing queue.
- src/modules/appointments/application/get-available-slots.action.ts: Server action returning filtered available appointment slots for booking calendars.
- src/modules/appointments/application/process-no-shows.job.ts: Automated background worker identifying overdue appointments and marking them as No Show.
- src/modules/appointments/application/recalculate-queue.job.ts: Background job updating estimated queue times across active clinic service units.
- src/modules/appointments/application/reschedule-appointment.action.ts: Server action handling appointment date/time shifts with conflict checks.
- test/appointment-slots.test.ts & test/appointment-service-driven-slots.test.ts: Tests verifying slot generation, break filtering, and service duration overrides.
- test/appointment-state-guards.test.ts & test/appointment-reschedule-and-noshow.test.ts: Tests enforcing state machine transitions, rescheduling rules, and no-show processing.
- test/timezone.test.ts: Tests ensuring timezone calculations match Africa/Cairo local clinic schedules.
"@
Execute-Commit -StepNum 5 -Title "Clinical Appointment Engine & Lifecycle" -StagePaths @(
    "src/lib/timezone.ts",
    "src/modules/appointments/types.ts",
    "src/modules/appointments/domain/appointment.types.ts",
    "src/modules/appointments/domain/duration-resolver.ts",
    "src/modules/appointments/domain/queue-calculator.ts",
    "src/modules/appointments/domain/slot-generator.ts",
    "src/modules/appointments/infrastructure/appointment.repo.ts",
    "src/modules/appointments/infrastructure/practitioner.repo.ts",
    "src/modules/appointments/infrastructure/schedule.repo.ts",
    "src/modules/appointments/infrastructure/queue.cache.ts",
    "src/modules/appointments/slots.ts",
    "src/modules/appointments/booking.ts",
    "src/modules/appointments/application/book-appointment.action.ts",
    "src/modules/appointments/application/cancel-appointment.action.ts",
    "src/modules/appointments/application/check-in-appointment.action.ts",
    "src/modules/appointments/application/get-available-slots.action.ts",
    "src/modules/appointments/application/process-no-shows.job.ts",
    "src/modules/appointments/application/recalculate-queue.job.ts",
    "src/modules/appointments/application/reschedule-appointment.action.ts",
    "test/appointment-slots.test.ts",
    "test/appointment-service-driven-slots.test.ts",
    "test/appointment-state-guards.test.ts",
    "test/appointment-reschedule-and-noshow.test.ts",
    "test/timezone.test.ts"
) -CommitMessage $msg5

# ==============================================================================
# GROUP 6: Omni-Channel Communications & Background Workers
# ==============================================================================
$msg6 = @"
feat(communications): implement omni-channel WhatsApp dispatching, BullMQ workers, and error hierarchy

- src/modules/communications/types.ts: Type contracts for omni-channel messages, recipient profiles, and channel delivery receipts.
- src/modules/communications/dispatcher.ts: Central communication dispatcher orchestrating message routing across SMS, WhatsApp, and email.
- src/modules/communications/providers/registry.ts: Provider registry supporting runtime selection and fallbacks between communication providers.
- src/modules/communications/providers/whatsapp.ts: Direct Meta WhatsApp Business API integration for template messaging.
- src/modules/communications/providers/twilio-whatsapp.ts: Twilio WhatsApp client provider implementation for fallback messaging.
- src/modules/notifications/templates.ts: Enhanced transactional templates including appointment reminders and reception check-in notices.
- src/lib/errors.ts: Extended error classes covering appointment conflict errors, queue recalculation failures, and provider timeouts.
- src/lib/queue/client.ts & src/lib/queue/workers.ts: BullMQ worker definitions for processing queue recalculation and no-show cron executions.
- test/communications-dispatcher.test.ts: Unit tests validating provider selection, message dispatching, and fallback routing.
"@
Execute-Commit -StepNum 6 -Title "Omni-Channel Communications & Workers" -StagePaths @(
    "src/modules/communications/types.ts",
    "src/modules/communications/dispatcher.ts",
    "src/modules/communications/providers/registry.ts",
    "src/modules/communications/providers/whatsapp.ts",
    "src/modules/communications/providers/twilio-whatsapp.ts",
    "src/modules/notifications/templates.ts",
    "src/lib/errors.ts",
    "src/lib/queue/client.ts",
    "src/lib/queue/workers.ts",
    "test/communications-dispatcher.test.ts"
) -CommitMessage $msg6

# ==============================================================================
# GROUP 7: Billing, Proration, Subscriptions & Manual Payments
# ==============================================================================
$msg7 = @"
feat(billing): implement subscription proration, catalog pricing, manual payments, and refund processing

- src/modules/billing/refund.ts: Clinical refund engine calculating refundable amounts based on completed sessions and cancellation windows.
- src/modules/catalog/types.ts, pricing.ts & service.ts: Catalog domain service managing package pricing, promotional discounts, and localized currencies.
- src/modules/subscriptions/proration.ts: Subscription upgrade and downgrade proration calculator computing net credit or charge.
- src/modules/subscriptions/trial.ts: Free trial lifecycle manager governing trial start, extension, and expiration rules.
- src/modules/subscriptions/manual-payment.ts: Cash and bank transfer verification service recording receipts in ERPNext.
- src/modules/payments/stripe.ts & types.ts: Stripe payment intent integration supporting recurring subscriptions and one-off consult checkout.
- src/actions/billing.ts & actions/catalog.ts: Next.js server actions for initiating checkout, requesting upgrades, and submitting manual payment proofs.
- src/components/portal/ManualPaymentModal.tsx: Dialog enabling patients to submit bank transfer receipts and transaction reference IDs.
- src/components/portal/PlanUpgradeDrawer.tsx: Sliding drawer showing tier comparison, proration difference, and direct upgrade trigger.
- src/components/portal/InvoiceReceiptModal.tsx: Updated modal rendering itemized breakdowns and printable VAT invoices.
- src/app/api/webhooks/payments/route.ts: Stripe webhook handler updating customer subscription state on invoice payment and failure events.
- test/catalog-pricing.test.ts: Tests covering package tier pricing, localized currency conversions, and discount rules.
- test/subscription-proration.test.ts: Tests validating proration calculations across mid-cycle plan changes and tier shifts.
"@
Execute-Commit -StepNum 7 -Title "Billing, Proration & Manual Payments" -StagePaths @(
    "src/modules/billing/refund.ts",
    "src/modules/catalog/types.ts",
    "src/modules/catalog/pricing.ts",
    "src/modules/catalog/service.ts",
    "src/modules/subscriptions/proration.ts",
    "src/modules/subscriptions/trial.ts",
    "src/modules/subscriptions/manual-payment.ts",
    "src/modules/payments/stripe.ts",
    "src/modules/payments/types.ts",
    "src/actions/billing.ts",
    "src/actions/catalog.ts",
    "src/components/portal/ManualPaymentModal.tsx",
    "src/components/portal/PlanUpgradeDrawer.tsx",
    "src/components/portal/InvoiceReceiptModal.tsx",
    "src/app/api/webhooks/payments/route.ts",
    "test/catalog-pricing.test.ts",
    "test/subscription-proration.test.ts"
) -CommitMessage $msg7

# ==============================================================================
# GROUP 8: Digital Products Store & Customer Purchased Library
# ==============================================================================
$msg8 = @"
feat(portal): implement secure digital product library access API and validation test suite

- src/app/api/portal/library/[itemCode]/access/route.ts: Secured API route validating customer purchase ownership and generating time-limited download tokens for digital books and guides.
- test/store-products-schema.test.ts: Validation tests verifying Zod schemas for digital store products, pricing rules, and item metadata.
- test/customer-purchased-products.test.ts: Tests asserting accurate retrieval and mapping of customer purchased products from ERPNext sales invoices.
- test/library-access-route.test.ts: Route tests validating authorization checks, unpurchased item rejections (403), and valid token grants.
- test/home-page-library-flow.test.ts: End-to-end integration tests verifying customer navigation from storefront purchase to library access.
- test/unified-portal-library-ui.test.ts: Component tests verifying library empty states, product card rendering, and access button triggers.
"@
Execute-Commit -StepNum 8 -Title "Digital Store & Customer Library Access" -StagePaths @(
    "src/app/api/portal/library/[itemCode]/access/route.ts",
    "test/store-products-schema.test.ts",
    "test/customer-purchased-products.test.ts",
    "test/library-access-route.test.ts",
    "test/home-page-library-flow.test.ts",
    "test/unified-portal-library-ui.test.ts"
) -CommitMessage $msg8

# ==============================================================================
# GROUP 9: Admin Reception Desk & Fast Patient Onboarding
# ==============================================================================
$msg9 = @"
feat(admin): implement receptionist quick patient registration modal, live slot booking grid, and reception desk

- src/components/admin/QuickPatientCreateDialog.tsx: Fast modal dialog for receptionists to register walk-in patients with Egyptian mobile validation, national ID, and instant ERPNext synchronization.
- src/components/admin/QuickBookingForm.tsx: High-speed appointment booking form with instant slot calculation and service duration adaptation.
- src/components/admin/ReceptionSlotGrid.tsx: Visual time-slot grid displaying practitioner availability, occupied slots, and instant booking slots.
- src/components/admin/PatientSearchCombobox.tsx: Debounced search combobox querying ERPNext patients by name, mobile, or medical record number.
- src/components/admin/PatientSearchInput.tsx: Compact search bar component for table filtering and fast patient lookup.
- src/components/admin/AppointmentStatusBtn.tsx: Interactive status transition dropdown allowing receptionists to Check In, Complete, or Cancel visits.
- src/modules/admin/appointment-desk.ts: Reception desk service managing daily appointment rosters, room allocations, and patient check-ins.
- src/actions/admin.ts: Admin server actions handling quick patient creation, appointment scheduling, and receptionist overrides.
- src/actions/appointments.ts: Server actions powering appointment status updates and real-time reception roster refreshing.
- src/app/admin/appointments/page.tsx: Admin appointment schedule page with day/week views, doctor filters, and direct booking drawer.
- src/app/admin/dashboard/page.tsx: Admin clinical dashboard featuring live queue stats, today's appointments, and quick action bar.
- test/quick-patient-types.test.ts & test/quick-patient-dialog-helpers.test.ts: Tests covering validation helpers, phone formatting, and form state sanitization.
- test/quick-patient-action.test.ts: Integration tests for server action verifying patient record creation and error handling.
- test/admin-reception-booking.test.ts: Tests verifying reception desk booking flows, conflict detection, and slot reservations.
"@
Execute-Commit -StepNum 9 -Title "Admin Reception Desk & Quick Onboarding" -StagePaths @(
    "src/components/admin/QuickPatientCreateDialog.tsx",
    "src/components/admin/QuickBookingForm.tsx",
    "src/components/admin/ReceptionSlotGrid.tsx",
    "src/components/admin/PatientSearchCombobox.tsx",
    "src/components/admin/PatientSearchInput.tsx",
    "src/components/admin/AppointmentStatusBtn.tsx",
    "src/modules/admin/appointment-desk.ts",
    "src/actions/admin.ts",
    "src/actions/appointments.ts",
    "src/app/admin/appointments/page.tsx",
    "src/app/admin/dashboard/page.tsx",
    "test/quick-patient-types.test.ts",
    "test/quick-patient-dialog-helpers.test.ts",
    "test/quick-patient-action.test.ts",
    "test/admin-reception-booking.test.ts"
) -CommitMessage $msg9

# ==============================================================================
# GROUP 10: Admin Operations, Clinical Records & Governance
# ==============================================================================
$msg10 = @"
feat(admin): implement document vault verification, clinic settings management, and patient directory

- src/modules/admin/document-vault.ts: Secure clinical document service managing lab reports, medical scans, and approval workflows.
- src/modules/admin/clinic-settings.ts: Operational configuration manager persisting default appointment durations, room names, and clinic operating hours.
- src/modules/admin/subscription-override.ts: Admin entitlement override service granting custom plan features or extending patient trials.
- src/modules/admin/patient-directory.ts: Directory service querying paginated patient records, active diagnoses, and vital history.
- src/components/admin/ClinicSettingsForm.tsx: Settings form allowing clinic managers to configure working days, slot intervals, and notification channels.
- src/components/admin/ApproveDocumentBtn.tsx: Action button allowing clinicians to verify or reject uploaded lab and radiology reports.
- src/components/admin/UploadDocumentForm.tsx: Drag-and-drop document uploader with file type validation and metadata tagging.
- src/components/admin/TierOverrideDialog.tsx: Dialog for administrative subscription tier adjustments with required reason logging.
- src/components/admin/PatientDirectoryTable.tsx: Data table displaying patient rosters with search, status filters, and quick view drawer.
- src/components/admin/PatientDetailsTabs.tsx: Detailed patient profile view organizing vitals, appointments, diet plans, and medical documents.
- src/app/admin/documents/page.tsx: Medical document management view for reviewing pending patient test results and doctor notes.
- src/app/admin/ops/page.tsx: Clinic operations overview displaying queue metrics, active room statuses, and daily throughput.
- src/app/admin/patients/[id]/page.tsx & src/app/admin/patients/page.tsx: Comprehensive patient directory and individual medical record views.
- src/app/admin/settings/page.tsx: Clinic settings administration view for operational and schedule preferences.
- src/lib/audit/logger.ts: Structured audit logger tracking admin security actions, overrides, and document reviews.
- test/admin-clinic-defaults.test.ts: Tests asserting correct clinic configuration defaults and schedule boundary validation.
- test/admin-patient-directory.test.ts: Tests covering pagination, filtering, and search performance of patient directory.
- test/admin-subscription-override.test.ts: Tests validating administrative tier overrides and audit trail generation.
"@
Execute-Commit -StepNum 10 -Title "Admin Operations, Document Vault & Directory" -StagePaths @(
    "src/modules/admin/document-vault.ts",
    "src/modules/admin/clinic-settings.ts",
    "src/modules/admin/subscription-override.ts",
    "src/modules/admin/patient-directory.ts",
    "src/components/admin/ClinicSettingsForm.tsx",
    "src/components/admin/ApproveDocumentBtn.tsx",
    "src/components/admin/UploadDocumentForm.tsx",
    "src/components/admin/TierOverrideDialog.tsx",
    "src/components/admin/PatientDirectoryTable.tsx",
    "src/components/admin/PatientDetailsTabs.tsx",
    "src/app/admin/documents/page.tsx",
    "src/app/admin/ops/page.tsx",
    "src/app/admin/patients/[id]/page.tsx",
    "src/app/admin/patients/page.tsx",
    "src/app/admin/settings/page.tsx",
    "src/lib/audit/logger.ts",
    "test/admin-clinic-defaults.test.ts",
    "test/admin-patient-directory.test.ts",
    "test/admin-subscription-override.test.ts"
) -CommitMessage $msg10

# ==============================================================================
# GROUP 11: Patient Portal Experience & Clinical Synchronizations
# ==============================================================================
$msg11 = @"
feat(portal): enhance patient appointment booking, diet plan webhooks, ERPNext sync, and Arabic localization

- src/components/portal/AppointmentsWidget.tsx: Revamped dashboard widget displaying patient's upcoming visits with countdown timer and reschedule button.
- src/components/portal/AppointmentBookingModal.tsx: Patient self-service booking modal with service selection, doctor choice, and live slot grid.
- src/components/portal/PublicHomeAuthBox.tsx: Homepage auth card integrating seamless switching between phone login and Google sign-in.
- src/components/portal/UnifiedPortalApp.tsx: Root portal state coordinator managing active modals, toast notifications, and user context.
- src/app/page.tsx: Modernized landing page highlighting clinical nutrition services and online booking CTA.
- src/app/(portal)/layout.tsx: Updated portal shell connecting breadcrumbs, navigation drawer, and locale state.
- src/app/api/health/route.ts: Extended health check verifying ERPNext REST endpoint connectivity and Redis response times.
- src/app/api/dev-login/route.ts: Development-only bypass endpoint enabling instantaneous role switching for local testing.
- src/app/api/webhooks/diet-plans/route.ts: Webhook endpoint receiving diet plan publication events from ERPNext and notifying patients.
- src/app/api/webhooks/erpnext/route.ts: Webhook route revalidating Next.js tags on patient, vital sign, and appointment updates.
- src/auth.config.ts, src/lib/auth/erpnext-login.ts & src/lib/auth/google-sync.ts: Updated authentication handlers resolving patient records.
- src/lib/auth/guards.ts & src/lib/auth/types.ts: Route protection guards enforcing verified patient roles and permissions.
- src/lib/erpnext/client.ts, src/lib/erpnext/services.ts & src/lib/erpnext/types.ts: Enhanced ERPNext API methods for appointment booking and custom field persistence.
- src/lib/i18n/LocaleContext.tsx & src/lib/i18n/dictionaries.ts: Comprehensive Arabic and English localization dictionary expansion for HMS and reception terms.
- .env.example: Updated documentation with environment keys for HMS appointment notifications and seeder credentials.
- test/localization-i18n.test.ts: Tests asserting dictionary completeness and RTL alignment across all translation keys.
"@
Execute-Commit -StepNum 11 -Title "Patient Portal Experience & Synchronizations" -StagePaths @(
    "src/components/portal/AppointmentsWidget.tsx",
    "src/components/portal/AppointmentBookingModal.tsx",
    "src/components/portal/PublicHomeAuthBox.tsx",
    "src/components/portal/UnifiedPortalApp.tsx",
    "src/app/page.tsx",
    "src/app/(portal)/layout.tsx",
    "src/app/api/health/route.ts",
    "src/app/api/dev-login/route.ts",
    "src/app/api/webhooks/diet-plans/route.ts",
    "src/app/api/webhooks/erpnext/route.ts",
    "src/auth.config.ts",
    "src/lib/auth/erpnext-login.ts",
    "src/lib/auth/google-sync.ts",
    "src/lib/auth/guards.ts",
    "src/lib/auth/types.ts",
    "src/lib/erpnext/client.ts",
    "src/lib/erpnext/services.ts",
    "src/lib/erpnext/types.ts",
    "src/lib/i18n/LocaleContext.tsx",
    "src/lib/i18n/dictionaries.ts",
    ".env.example",
    "test/localization-i18n.test.ts"
) -CommitMessage $msg11

# ==============================================================================
# GROUP 12: ERPNext Clinical Seeders & Medical Datasets Suite
# ==============================================================================
$msg12 = @"
feat(seeders): implement clinical dataset generator, Egyptian healthcare insurance, and 4,500+ lab templates

- erpnext_hms_seeders/README.md: Complete documentation guide for executing ERPNext clinical seeding pipelines and API runners.
- erpnext_hms_seeders/build_datasets.py: Dataset generation script transforming raw medical definitions into normalized CSV/JSON fixtures.
- erpnext_hms_seeders/inspect_doctypes.py: Introspection tool querying ERPNext schema definitions and required DocType fields.
- erpnext_hms_seeders/manifest.json: Seeder execution manifest defining execution order and dependency relationships.
- erpnext_hms_seeders/seed_erpnext.py: Python seeder inserting clinical fixtures directly into ERPNext via REST API.
- erpnext_hms_seeders/seed_remote_api.py: Remote API runner executing batched seeder imports against cloud ERPNext instances.
- erpnext_hms_seeders/seed_to_erpnext_api.ts: TypeScript seeder equivalent using Next.js backend configuration.
- erpnext_hms_seeders/data/01_medical_departments.csv: Standard clinical department definitions (Clinical Nutrition, Bariatrics, Endocrinology).
- erpnext_hms_seeders/data/02_service_item_groups.csv & 02_service_items.csv: Healthcare service item groups and consulting charge items.
- erpnext_hms_seeders/data/03_healthcare_packages.csv & 03_healthcare_packages.json: Pre-configured clinical nutrition and weight management packages.
- erpnext_hms_seeders/data/04_egyptian_insurance_and_tpa.csv & 04_egyptian_insurance_and_tpa.json: Comprehensive database of Egyptian healthcare insurance companies and TPAs.
- erpnext_hms_seeders/data/05_radiology_procedure_templates.csv: Radiology and body composition imaging procedure templates.
- erpnext_hms_seeders/data/06_lab_test_template_categories.csv: Laboratory test template categories (Lipid Profile, CBC, Metabolic Panels).
- erpnext_hms_seeders/data/06_lab_test_templates.csv & 06_lab_test_templates.json: 4,500+ standardized lab test templates with clinical reference ranges.
- erpnext_hms_seeders/data/07_common_diagnoses.csv: ICD-10 mapped common clinical nutrition and metabolic diagnosis codes.
"@
Execute-Commit -StepNum 12 -Title "ERPNext Clinical Seeders & Datasets" -StagePaths @(
    "erpnext_hms_seeders/README.md",
    "erpnext_hms_seeders/build_datasets.py",
    "erpnext_hms_seeders/inspect_doctypes.py",
    "erpnext_hms_seeders/manifest.json",
    "erpnext_hms_seeders/seed_erpnext.py",
    "erpnext_hms_seeders/seed_remote_api.py",
    "erpnext_hms_seeders/seed_to_erpnext_api.ts",
    "erpnext_hms_seeders/data/01_medical_departments.csv",
    "erpnext_hms_seeders/data/02_service_item_groups.csv",
    "erpnext_hms_seeders/data/02_service_items.csv",
    "erpnext_hms_seeders/data/03_healthcare_packages.csv",
    "erpnext_hms_seeders/data/03_healthcare_packages.json",
    "erpnext_hms_seeders/data/04_egyptian_insurance_and_tpa.csv",
    "erpnext_hms_seeders/data/04_egyptian_insurance_and_tpa.json",
    "erpnext_hms_seeders/data/05_radiology_procedure_templates.csv",
    "erpnext_hms_seeders/data/06_lab_test_template_categories.csv",
    "erpnext_hms_seeders/data/06_lab_test_templates.csv",
    "erpnext_hms_seeders/data/06_lab_test_templates.json",
    "erpnext_hms_seeders/data/07_common_diagnoses.csv"
) -CommitMessage $msg12

# ==============================================================================
# GROUP 13: Doctor Onboarding Automation CLI & Seeder Engine
# ==============================================================================
$msg13 = @"
feat(seeders): implement doctor onboarding automation CLI runner, schedule slot linking, and verification tests

- erpnext_hms_seeders/data/doctor_onboarding_template.json: Doctor onboarding JSON template specifying practitioner profile, clinic service unit, and weekly schedule slots.
- erpnext_hms_seeders/seed_doctor_onboarding.py: Full-lifecycle automated onboarding CLI provisioning ERPNext User, Employee, Healthcare Practitioner, Healthcare Service Unit, Practitioner Schedule with populated time slots, consultation charge preflight validation, and linked sample patient.
- test/doctor-onboarding-seeder.test.ts: Vitest test suite validating doctor onboarding schema, time slot generation, and payload building invariants.
"@
Execute-Commit -StepNum 13 -Title "Doctor Onboarding Automation CLI" -StagePaths @(
    "erpnext_hms_seeders/data/doctor_onboarding_template.json",
    "erpnext_hms_seeders/seed_doctor_onboarding.py",
    "test/doctor-onboarding-seeder.test.ts"
) -CommitMessage $msg13

# ==============================================================================
# 3. Final Verification & Status Logging
# ==============================================================================
Log-Message "============================================================"
Log-Message "All 13 Groups Processed. Performing final git status check..."
$finalStatus = git status --short
if (-not $finalStatus) {
    Log-Message "Working directory is completely clean! Zero uncommitted files." "SUCCESS"
} else {
    Log-Message "Remaining uncommitted changes or untracked files:" "WARN"
    Write-Host $finalStatus
    Add-Content -Path $logFile -Value $finalStatus -Encoding utf8
}

Log-Message "Recent 13 Commits:"
$recentCommits = git log -n 13 --oneline
Write-Host $recentCommits
Add-Content -Path $logFile -Value $recentCommits -Encoding utf8

Log-Message "Execution finished successfully at $(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')" "SUCCESS"
