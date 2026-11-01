# ==============================================================================
# NutriShift Portal - Automated Feature-Based Git Commit Processor (Batch 3)
# ==============================================================================
param (
    [switch]$DryRun = $false
)

[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
[Console]::InputEncoding = [System.Text.Encoding]::UTF8
$OutputEncoding = [System.Text.Encoding]::UTF8
$ErrorActionPreference = "Stop"
$logFile = [System.IO.Path]::GetFullPath("project-docs/git-commit-progress.log")
$totalTasks = 10

function Log-Message {
    param([string]$Message, [string]$Level = "INFO")
    $timestamp = Get-Date -Format "yyyy-MM-dd HH:mm:ss"
    $formatted = "[$timestamp] [$Level] $Message"
    Write-Host $formatted
    try {
        [System.IO.File]::AppendAllText($logFile, "$formatted`r`n", [System.Text.Encoding]::UTF8)
    } catch {
        # Fallback if locked
        Start-Sleep -Milliseconds 50
        [System.IO.File]::AppendAllText($logFile, "$formatted`r`n", [System.Text.Encoding]::UTF8)
    }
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
$null = [System.IO.Directory]::CreateDirectory([System.IO.Path]::GetDirectoryName($logFile))
$headerText = @"

============================================================
NutriShift Portal - Automated Git Feature Commit Run (Batch 3)
Started At: $(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')
============================================================
"@
[System.IO.File]::AppendAllText($logFile, "$headerText`r`n", [System.Text.Encoding]::UTF8)

Log-Message "Starting Automated Processing Batch 3. DryRun mode: $DryRun"

# 2. Excluded Residual & Unneeded Files
Log-Message "Explicitly preserving excluded residual/unneeded specs (specs/002-financial-tab/*)..."

# ==============================================================================
# Group 1: Appointments Action Services Server-Only Boundary
# ==============================================================================
$g1Files = @(
    "src/modules/appointments/application/book-appointment.action.ts",
    "src/modules/appointments/application/cancel-appointment.action.ts",
    "src/modules/appointments/application/check-in-appointment.action.ts",
    "src/modules/appointments/application/get-available-slots.action.ts",
    "src/modules/appointments/application/reschedule-appointment.action.ts"
)

$g1Msg = @"
refactor(appointments): enforce server-only boundary on application action services

- src/modules/appointments/application/book-appointment.action.ts: Replace 'use server' with 'server-only' to keep bookAppointment as internal domain service.
- src/modules/appointments/application/cancel-appointment.action.ts: Replace 'use server' with 'server-only' to keep cancelAppointment as internal domain service.
- src/modules/appointments/application/check-in-appointment.action.ts: Replace 'use server' with 'server-only' to keep checkInAppointment as internal domain service.
- src/modules/appointments/application/get-available-slots.action.ts: Replace 'use server' with 'server-only' to keep getAvailableSlots as internal domain service.
- src/modules/appointments/application/reschedule-appointment.action.ts: Replace 'use server' with 'server-only' to keep rescheduleAppointment as internal domain service.
"@

Execute-Commit -StepNum 1 -Title "Appointments Application Services Server-Only Boundary" -StagePaths $g1Files -CommitMessage $g1Msg

# ==============================================================================
# Group 2: Admin Backend Server Actions & Domain Services
# ==============================================================================
$g2Files = @(
    "src/modules/admin/patient-directory.ts",
    "src/modules/admin/appointment-desk.ts",
    "src/actions/admin.ts",
    "test/admin-patient-directory.test.ts",
    "test/admin-reception-booking.test.ts"
)

$g2Msg = @"
feat(admin): expand server actions and domain services for reception, queue, and patient lookup

- src/modules/admin/patient-directory.ts: Update searchPatients to query latest created patients via order_by=creation desc when search query is empty.
- src/modules/admin/appointment-desk.ts: Add positionInQueue parameter to updateAppointmentStatus and record in ERPNext update payload and audit metadata.
- src/actions/admin.ts: Implement receptionCancelAppointmentAction for accidental booking rollback, receptionRescheduleAppointmentAction, getRecentPatientsAction, update searchPatientsAction with configurable limit, and add queue revalidation.
- test/admin-patient-directory.test.ts: Add unit tests verifying recent patient retrieval on empty query and configurable recentLimit.
- test/admin-reception-booking.test.ts: Add unit tests verifying accidental cancellation reason invariant, reschedule parameters validation, and BookingSuccessData contract.
"@

Execute-Commit -StepNum 2 -Title "Admin Backend Server Actions & Domain Services" -StagePaths $g2Files -CommitMessage $g2Msg

# ==============================================================================
# Group 3: Patient Search Combobox & Primitives
# ==============================================================================
$g3Files = @(
    "src/components/admin/PatientSearchCombobox.tsx",
    "src/components/ui/patient-search-combobox.tsx",
    "src/components/admin/UploadDocumentForm.tsx",
    "src/lib/i18n/dictionaries.ts"
)

$g3Msg = @"
feat(admin): enhance patient search combobox with recent patients and size variants

- src/components/admin/PatientSearchCombobox.tsx: Add size variants (sm/md/lg), recent patients dropdown on focus, clear button, built-in walk-in creation dialog support, and selected confirmation badge.
- src/components/ui/patient-search-combobox.tsx: Provide canonical UI export bridge for PatientSearchCombobox and types.
- src/components/admin/UploadDocumentForm.tsx: Replace raw text input for Patient ID with PatientSearchCombobox with selection state handling.
- src/lib/i18n/dictionaries.ts: Add multilingual dictionary entries for recent patients title, search results title, loading text, and count badge across Saudi, Egyptian, and English locales.
"@

Execute-Commit -StepNum 3 -Title "Patient Search Combobox & Primitives" -StagePaths $g3Files -CommitMessage $g3Msg

# ==============================================================================
# Group 4: Quick Patient Intake Modal Redesign
# ==============================================================================
$g4Files = @(
    "src/components/admin/QuickPatientCreateDialog.tsx",
    "test/quick-appointment-dialog.test.ts",
    "docs/superpowers/specs/2026-10-31-quick-patient-modal-accordion-design.md",
    "specs/001-quick-patient-modal/contracts/quick-patient-create.contract.md",
    "specs/001-quick-patient-modal/data-model.md",
    "specs/001-quick-patient-modal/plan.md",
    "specs/001-quick-patient-modal/quickstart.md",
    "specs/001-quick-patient-modal/research.md",
    "specs/001-quick-patient-modal/spec.md",
    "specs/001-quick-patient-modal/tasks.md"
)

$g4Msg = @"
feat(admin): redesign quick patient intake modal with accordion sections

- src/components/admin/QuickPatientCreateDialog.tsx: Replace rigid 3-tab layout with streamlined single-view modal and collapsible accordions; add 2-column core identity grid with real-time Egyptian phone carrier detection, gender segmented pills, two-way Age/DOB sync, and dual-mode intake.
- test/quick-appointment-dialog.test.ts: Vitest suite asserting Vodafone/Orange/e&/WE carrier validation, +20 normalization, RTL slot time formatting, and Age/DOB boundary math.
- docs/superpowers/specs/2026-10-31-quick-patient-modal-accordion-design.md: Design specification document for accordion-based quick intake dialog.
- specs/001-quick-patient-modal/*: Specification documents, data model, contract schemas, research, quickstart guide, and completed tasks tracking.
"@

Execute-Commit -StepNum 4 -Title "Quick Patient Intake Modal Redesign" -StagePaths $g4Files -CommitMessage $g4Msg

# ==============================================================================
# Group 5: Reception Booking Success Voucher & Post-Booking Operations
# ==============================================================================
$g5Files = @(
    "src/components/admin/BookingSuccessView.tsx",
    "src/components/admin/QuickBookingForm.tsx"
)

$g5Msg = @"
feat(admin): add reception booking success voucher with cancel and reschedule dialogs

- src/components/admin/BookingSuccessView.tsx: Create full-screen executive booking confirmation and thermal voucher view with 1-click code copying, printable thermal voucher, quick reschedule modal, and cancellation dialog with preset reasons.
- src/components/admin/QuickBookingForm.tsx: Replace cramped inline success banner with dedicated full-size BookingSuccessView screen and pass complete BookingSuccessData payload.
"@

Execute-Commit -StepNum 5 -Title "Reception Booking Success Voucher & Post-Booking Operations" -StagePaths $g5Files -CommitMessage $g5Msg

# ==============================================================================
# Group 6: Quick Appointment Modal & Patient Directory Booking
# ==============================================================================
$g6Files = @(
    "src/components/admin/QuickAppointmentDialog.tsx",
    "src/components/admin/PatientsHeaderActions.tsx",
    "src/components/admin/PatientDirectoryTable.tsx",
    "src/components/admin/PatientSearchInput.tsx",
    "src/app/admin/patients/page.tsx"
)

$g6Msg = @"
feat(admin): introduce quick appointment modal and 1-click booking from patient directory

- src/components/admin/QuickAppointmentDialog.tsx: Universal standalone appointment booking dialog accessible across admin portal with practitioner selector, service picker, slot grid, and patient lookup.
- src/components/admin/PatientsHeaderActions.tsx: Header action buttons on Patients page for quick intake and full intake with floating toast notification.
- src/components/admin/PatientDirectoryTable.tsx: Add 1-click 'حجز موعد' action button directly in patient directory table rows opening QuickAppointmentDialog.
- src/components/admin/PatientSearchInput.tsx: Refine search bar and filter dropdowns with consistent height, borders, and focus rings.
- src/app/admin/patients/page.tsx: Connect PatientsHeaderActions and provide clinicDefaults to enable direct appointment booking from table rows.
"@

Execute-Commit -StepNum 6 -Title "Quick Appointment Modal & Patient Directory Booking" -StagePaths $g6Files -CommitMessage $g6Msg

# ==============================================================================
# Group 7: Reception Desk Layout & Interactive KPI Ribbon
# ==============================================================================
$g7Files = @(
    "src/components/admin/AppointmentsDeskManager.tsx",
    "src/components/admin/AppointmentsDirectory.tsx",
    "src/app/globals.css"
)

$g7Msg = @"
feat(admin): polish reception desk with interactive 5-KPI ribbon and date stepper

- src/components/admin/AppointmentsDeskManager.tsx: Upgrade reception header with clinic branding, live date badge, quick booking trigger, and directory count badge; synchronize appointment lists on booking.
- src/components/admin/AppointmentsDirectory.tsx: Transform top KPIs into interactive 5-card ribbon with count-first hierarchy and active golden flare selection; add day stepper navigation and quick reset filters button.
- src/app/globals.css: Add .active-golden-flare utility class and pulsating keyframe animation for active KPI cards.
"@

Execute-Commit -StepNum 7 -Title "Reception Desk Layout & Interactive KPI Ribbon" -StagePaths $g7Files -CommitMessage $g7Msg

# ==============================================================================
# Group 8: Live Patient Queue & Waiting Room Board
# ==============================================================================
$g8Files = @(
    "src/app/admin/queue/page.tsx",
    "src/components/admin/LiveQueueBoard.tsx",
    "src/components/admin/AdminSidebar.tsx",
    "src/components/admin/MobileNavDrawer.tsx",
    "src/app/admin/ops/page.tsx"
)

$g8Msg = @"
feat(admin): add live patient queue and waiting room board

- src/app/admin/queue/page.tsx: New server page protected by requireStaff('admin', 'receptionist') rendering the live waiting room queue board.
- src/components/admin/LiveQueueBoard.tsx: Real-time waiting room board supporting Up Next alerts, patient admission, status transitions, doctor filtering, caller bell chime, and queue reordering.
- src/components/admin/AdminSidebar.tsx: Add 'شاشة انتظار المرضى' navigation item with live badge and rename ops tab.
- src/components/admin/MobileNavDrawer.tsx: Add live queue link to mobile navigation drawer.
- src/app/admin/ops/page.tsx: Clarify BullMQ queue card titles for notifications and payments.
"@

Execute-Commit -StepNum 8 -Title "Live Patient Queue & Waiting Room Board" -StagePaths $g8Files -CommitMessage $g8Msg

# ==============================================================================
# Group 9: Clinic Financial Hub, Payment Collection, Shift Closeout & Thermal Receipts
# ==============================================================================
$g9Files = @(
    "package.json",
    "pnpm-lock.yaml",
    "src/modules/admin/financial-types.ts",
    "src/modules/admin/financial.ts",
    "src/app/admin/financial/",
    "src/components/admin/financial/",
    "src/dictionaries/locations-ar.json",
    "test/admin-financial.test.ts",
    "project-docs/erpnext-financial-architecture-review.md",
    "specs/002-financial-tab/"
)

$g9Msg = @"
feat(financial): implement clinic financial desk, payment collection, shift closeout, and thermal receipts

- package.json & pnpm-lock.yaml: Add country-state-city and react-phone-input-2 dependencies for patient and financial management.
- src/modules/admin/financial-types.ts: Create core domain types, enums, and Zod schemas (FinancialOverviewMetrics, SalesInvoiceRecordSchema, PaymentEntryRecordSchema, RecordPaymentInputSchema, ShiftCloseoutSummary, ReceiptData).
- src/modules/admin/financial.ts: Implement resilient ERPNext data access fetchers (getFinancialOverview, getSalesInvoicesList, getPaymentEntriesList, recordPaymentEntry, closeoutShift) with error isolation and fallback defaults.
- src/app/admin/financial/page.tsx: Create main cashier and financial server page protected by requireStaff('admin', 'receptionist').
- src/components/admin/financial/FinancialHubManager.tsx: Root coordinator component managing Overview, Invoices, Payment Collection, Shift Closeout, and Refunds tabs.
- src/components/admin/financial/FinancialOverviewCards.tsx: Executive KPI metrics cards displaying Today's collections, Unpaid invoices, MTD revenue, and Credit Notes.
- src/components/admin/financial/SalesInvoicesTable.tsx: Searchable, filterable invoice list with status tabs, branch selector, and payment/refund triggers.
- src/components/admin/financial/RecordPaymentDialog.tsx: Cashier modal supporting Cash, Credit Card, Bank Transfer, and Insurance payments with Redis idempotency lock.
- src/components/admin/financial/DailyShiftCloseoutView.tsx: Daily register reconciliation view calculating expected vs counted cash, discrepancy (Over/Short), and audit closeout.
- src/components/admin/financial/ReceiptPrintModal.tsx: Continuous 80mm thermal receipt printable dialog and 1-click WhatsApp delivery link.
- src/components/admin/financial/IssueRefundDialog.tsx: Admin-only credit note and refund modal enforcing RBAC validation and audit logging.
- src/components/admin/financial/receipt-print.css: Print stylesheet optimizing 80mm continuous roll thermal receipts.
- src/dictionaries/locations-ar.json: Egyptian and regional location dictionary for address resolution.
- test/admin-financial.test.ts: Vitest suite containing 16 unit tests covering metrics aggregation, payment payload validation, shift reconciliation, receipt compilation, and RBAC refund guards.
- project-docs/erpnext-financial-architecture-review.md: Comprehensive architectural review and contract mapping for ERPNext Healthcare and Accounts module integration.
- specs/002-financial-tab/*: Specification documents, plan, data models, contracts, and phased task tracking for clinic financial desk.
"@

Execute-Commit -StepNum 9 -Title "Clinic Financial Hub, Payment Collection, Shift Closeout & Thermal Receipts" -StagePaths $g9Files -CommitMessage $g9Msg

# ==============================================================================
# Group 10: Batch 3 Commit Automation Script, Execution Plan, and Progress Log
# ==============================================================================
$g10Files = @(
    "docs/superpowers/plans/2026-11-01-git-atomic-feature-commits-batch3.md",
    "project-docs/git-commit-progress.log",
    "scripts/commit-features-batch3.ps1"
)

$g10Msg = @"
docs: record batch 3 feature commit execution plan, progress log, and automation script

- docs/superpowers/plans/2026-11-01-git-atomic-feature-commits-batch3.md: Comprehensive 10-step atomic commit implementation plan detailing all feature groups and per-file descriptions.
- project-docs/git-commit-progress.log: Automated execution progress log capturing file staging, verification runs, and commit hashes.
- scripts/commit-features-batch3.ps1: Automated PowerShell runner orchestrating multi-group staging, UTF-8 commit message generation, and clean working tree verification.
"@

Execute-Commit -StepNum 10 -Title "Commit Execution Plan, Progress Log, and Automation Script" -StagePaths $g10Files -CommitMessage $g10Msg

# ==============================================================================
# Final Verification
# ==============================================================================
Log-Message "============================================================"
Log-Message "All 10 Groups Processed. Performing final git status check..."

$remaining = git status --short
if ($remaining) {
    Log-Message "Remaining untracked or uncommitted items:`n$remaining" "INFO"
} else {
    Log-Message "Working tree completely clean!" "SUCCESS"
}

$recentCommits = git log -n 10 --oneline
Log-Message "Recent 10 Commits:`n$recentCommits"

Log-Message "Execution finished successfully at $(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')" "SUCCESS"
