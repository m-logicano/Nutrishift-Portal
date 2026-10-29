# ==============================================================================
# NutriShift Portal - Automated Feature-Based Git Commit Processor
# ==============================================================================
param (
    [switch]$DryRun = $false
)

$ErrorActionPreference = "Stop"
$logFile = "project-docs/git-commit-progress.log"
$totalTasks = 12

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

    # Check if there is anything staged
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

# 1. Initialize Log
New-Item -ItemType Directory -Force -Path "project-docs" | Out-Null
Set-Content -Path $logFile -Value "============================================================" -Encoding utf8
Add-Content -Path $logFile -Value "NutriShift Portal - Automated Git Feature Commit Run" -Encoding utf8
Add-Content -Path $logFile -Value "Started At: $(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')" -Encoding utf8
Add-Content -Path $logFile -Value "============================================================" -Encoding utf8

Log-Message "Starting Automated Processing. DryRun mode: $DryRun"

# 2. Cleanup Residual & Unneeded Files
Log-Message "Cleaning up residual, debug, and unneeded files..."
if (Test-Path "mcp_config.json") {
    Log-Message "Removing duplicate root mcp_config.json"
    Remove-Item -Force "mcp_config.json"
}
if (Test-Path "public/assets/built/screen.css.map") {
    Log-Message "Removing debug sourcemap: public/assets/built/screen.css.map"
    Remove-Item -Force "public/assets/built/screen.css.map"
}
if (Test-Path "public/assets/built/source.js.map") {
    Log-Message "Removing debug sourcemap: public/assets/built/source.js.map"
    Remove-Item -Force "public/assets/built/source.js.map"
}

# Update .gitignore if needed to ignore *.map
$gitignoreContent = Get-Content ".gitignore" -Raw
if ($gitignoreContent -notmatch "\*\.map") {
    Log-Message "Appending *.map to .gitignore"
    Add-Content -Path ".gitignore" -Value "`n# Build sourcemaps`n*.map`n" -Encoding utf8
}

# Group 1: Architecture & Technical Documentation
$msg1 = @"
docs: add architecture blueprints, staged implementation plan, and dynamic content spec

- project-docs/hexagonal-strc-vs-modular-monolith.pdf: Architectural evaluation comparing Hexagonal vs Modular Monolith architectures for NutriShift Portal.
- project-docs/implementation-progress-tracker.md: Implementation status, milestone completion tracker, and verification checklist.
- project-docs/modular-monolith-staged-implementation-plan.md: Multi-stage roadmap and architectural design document for modular monolith restructuring.
- docs/superpowers/specs/2026-10-29-erpnext-ghost-dynamic-content-design.md: Detailed design spec for ERPNext clinical syncing and Ghost dynamic membership/SSO.
- docs/superpowers/plans/2026-10-29-git-atomic-feature-commits-plan.md: Implementation plan for atomic feature commit grouping and automated processing.
"@
Execute-Commit -StepNum 1 -Title "Architecture & Technical Documentation" -StagePaths @(
    "project-docs/hexagonal-strc-vs-modular-monolith.pdf",
    "project-docs/implementation-progress-tracker.md",
    "project-docs/modular-monolith-staged-implementation-plan.md",
    "docs/superpowers/specs/2026-10-29-erpnext-ghost-dynamic-content-design.md",
    "docs/superpowers/plans/2026-10-29-git-atomic-feature-commits-plan.md"
) -CommitMessage $msg1

# Group 2: Tooling, Agent Workflows & MCP
$msg2 = @"
chore(tooling): configure SpecKit workflows, Vercel MCP integration, and agent constitution

- .agents/plugins/vercel/mcp_config.json & plugin.json: Vercel MCP server connection configuration and metadata.
- .agents/skills/speckit-*: Integrated SpecKit skill suite for automated spec analysis, checklists, clarification, and task convergence.
- .specify/: SpecKit workflow templates, constitution rules, integration manifests, and PowerShell automation helpers.
- .mcp.json & .vscode/mcp.json: Project and IDE MCP server declarations for Vercel deployment tooling.
"@
Execute-Commit -StepNum 2 -Title "Developer Tooling & Agent Workflows" -StagePaths @(
    ".agents/",
    ".specify/",
    ".mcp.json",
    ".vscode/"
) -CommitMessage $msg2

# Group 3: Build Tooling, Dependencies & Observability
$msg3 = @"
build(deps): update dependencies, configure Sentry observability, and environment variables

- package.json & pnpm-lock.yaml: Add @google/genai, bullmq, ioredis, stripe, resend, @sentry/nextjs, and radix-ui dependencies; add worker scripts.
- pnpm-workspace.yaml & .npmrc: Configure pnpm workspace isolation and dependency resolution settings.
- .env.example: Document required environment variables for Redis, Stripe, Resend, Gemini AI, and Sentry.
- .gitignore: Add ignore rules for scratch files and build maps.
- next.config.ts: Configure Next.js headers, remote image domains, and Sentry build plugin options.
- tsconfig.json & eslint.config.mjs: Update path aliases and lint rules for modular monolith directories.
- sentry.client.config.ts, sentry.edge.config.ts, sentry.server.config.ts: Initialize Sentry error reporting across client, edge, and server runtimes.
- scripts/commit-features.ps1: Automated commit pipeline script for feature-based git staging.
"@
Execute-Commit -StepNum 3 -Title "Build Tooling, Dependencies & Observability" -StagePaths @(
    "package.json",
    "pnpm-lock.yaml",
    "pnpm-workspace.yaml",
    ".npmrc",
    ".env.example",
    ".gitignore",
    "next.config.ts",
    "tsconfig.json",
    "eslint.config.mjs",
    "sentry.client.config.ts",
    "sentry.edge.config.ts",
    "sentry.server.config.ts",
    "scripts/"
) -CommitMessage $msg3

# Group 4: Asynchronous Infrastructure, Redis & Error Handling
$msg4 = @"
feat(infra): add Redis client, BullMQ job queue, rate limiter, and error hierarchy

- src/lib/redis/client.ts: Singleton ioredis connection manager with automated retry, logging, and graceful shutdown hooks.
- src/lib/redis/idempotency.ts: Distributed idempotency manager caching request hashes to prevent duplicate webhook/payment actions.
- src/lib/redis/rate-limit.ts: Sliding-window rate limiter utilizing Redis sorted sets for protecting sensitive API endpoints.
- src/lib/queue/client.ts: BullMQ queue initializer defining queues for notifications, clinical syncing, and background jobs.
- src/lib/queue/workers.ts: Background worker runners processing queued email dispatches and async integration jobs.
- src/lib/errors.ts: Typed application error hierarchy (AppError, ValidationError, UnauthorizedError, NotFoundError, RateLimitError).
- src/app/api/health/route.ts: System health check API inspecting Redis connectivity, memory, and runtime status.
- src/app/api/admin/queues/route.ts: Queue administration endpoint exposing job metrics, waiting counts, and retry triggers.
"@
Execute-Commit -StepNum 4 -Title "Infrastructure, Redis & Error Handling" -StagePaths @(
    "src/lib/redis/",
    "src/lib/queue/",
    "src/lib/errors.ts",
    "src/app/api/health/",
    "src/app/api/admin/queues/"
) -CommitMessage $msg4

# Group 5: Localization & Internationalization
$msg5 = @"
feat(i18n): implement multi-locale support with Arabic RTL and regional dictionaries

- src/lib/i18n/types.ts: Type definitions for supported locales ('ar', 'en', 'sa', 'eg', 'ae') and translation schema dictionary.
- src/lib/i18n/dictionaries.ts: Comprehensive Arabic and English translation dictionaries covering auth, dashboard, vitals, store, and clinical terms.
- src/lib/i18n/LocaleContext.tsx: React context and custom hooks (useLocale, useTranslation) with automatic HTML dir/lang attribute synchronization and cookie persistence.
"@
Execute-Commit -StepNum 5 -Title "Localization & Internationalization" -StagePaths @(
    "src/lib/i18n/"
) -CommitMessage $msg5

# Group 6: Clinical Domain & ERPNext Medical Integration
$msg6 = @"
feat(clinical): implement clinical calculation formulas and ERPNext medical record services

- src/modules/clinical/types.ts: Domain types for patient biometric vitals, body composition metrics, and calculation parameters.
- src/modules/clinical/formulas.ts: Validated clinical nutrition formulas (BMI, Mifflin-St Jeor BMR, Harris-Benedict, TDEE, Body Fat %, Ideal Weight).
- src/lib/erpnext/formula.ts: Utility formulas integrating clinical calculations directly with ERPNext vital sign entries.
- src/lib/erpnext/client.ts: ERPNext REST client configuration supporting authentication headers and dynamic base URL resolution.
- src/lib/erpnext/services.ts: Expanded ERPNext clinical service methods for fetching diet plans, appointments, patient histories, and measurement entries.
- src/lib/erpnext/types.ts: TypeScript definitions for Frappe/ERPNext DocTypes (Patient, Vital Signs, Appointment, Patient Diet Plan).
- src/app/api/webhooks/erpnext/route.ts: Secure ERPNext webhook listener verifying HMAC signatures and invalidating Next.js cache tags on clinical updates.
"@
Execute-Commit -StepNum 6 -Title "Clinical Domain & ERPNext Integration" -StagePaths @(
    "src/modules/clinical/",
    "src/lib/erpnext/",
    "src/app/api/webhooks/erpnext/"
) -CommitMessage $msg6

# Group 7: Subscriptions, Billing & Stripe Payments
$msg7 = @"
feat(billing): implement subscription lifecycle, Stripe payments, and invoice management

- src/modules/subscriptions/types.ts: Definitions for subscription tiers (Starter, VIP, Intensive, Elite), billing intervals, and statuses.
- src/modules/subscriptions/plans.ts: Tier catalog configuration mapping plan features, Stripe price IDs, and localized pricing.
- src/modules/subscriptions/state-machine.ts: Deterministic subscription state machine governing transitions (active, trialing, past_due, canceled).
- src/modules/subscriptions/entitlements.ts: Feature entitlement engine enforcing plan-based permissions (dietitian visits, AI chats, diet plan downloads).
- src/modules/billing/types.ts & service.ts: Billing domain service and types querying ERPNext sales invoices, receipts, and outstanding balances.
- src/modules/payments/types.ts & stripe.ts: Stripe SDK integration initializing Checkout sessions, customer billing portals, and webhook signature verification.
- src/actions/billing.ts: Next.js Server Actions managing Stripe checkout redirects and customer portal session links.
- src/app/api/webhooks/payments/route.ts: Stripe webhook endpoint handling checkout completions, recurring renewals, and subscription cancellations.
- src/components/portal/InvoiceReceiptModal.tsx: Accessible modal component rendering detailed tax invoices, itemized charges, and payment download receipts.
"@
Execute-Commit -StepNum 7 -Title "Subscriptions, Billing & Payments" -StagePaths @(
    "src/modules/subscriptions/",
    "src/modules/billing/",
    "src/modules/payments/",
    "src/actions/billing.ts",
    "src/app/api/webhooks/payments/",
    "src/components/portal/InvoiceReceiptModal.tsx"
) -CommitMessage $msg7

# Group 8: Transactional Notifications & Templates
$msg8 = @"
feat(notifications): implement Resend email provider and branded transactional templates

- src/modules/notifications/types.ts: Interfaces for notification messages, delivery channels (email, sms), and recipient metadata.
- src/modules/notifications/templates.ts: Responsive HTML and text email templates for appointment confirmations, payment receipts, and password resets.
- src/modules/notifications/service.ts: Multi-channel notification dispatcher queuing outgoing emails via BullMQ and fallback direct delivery.
- src/modules/notifications/providers/resend.ts: Resend API client handling email dispatch, delivery tracking, and error handling.
"@
Execute-Commit -StepNum 8 -Title "Notifications & Transactional Templates" -StagePaths @(
    "src/modules/notifications/"
) -CommitMessage $msg8

# Group 9: AI Nutritionist Consultation
$msg9 = @"
feat(ai): implement Gemini-powered AI nutritionist consultation and quota system

- src/modules/ai/types.ts: Type definitions for AI consultation messages, conversation context, and quota statuses.
- src/modules/ai/quota.ts: Redis-backed consultation quota tracker enforcing tier-based daily prompt limits per patient.
- src/modules/ai/gemini.ts: Google Gemini API integration (@google/genai) with clinical nutrition system prompt and safety settings.
- src/app/api/ai/consult/route.ts: Protected consultation API endpoint validating authentication, quota availability, and streaming AI responses.
- src/components/portal/AiConsultationChat.tsx: Interactive conversational chat component with markdown rendering, quick prompts, and remaining quota badge.
- src/app/(portal)/ai-consult/page.tsx: Dedicated portal consultation page providing patient AI nutrition guidance with disclaimers.
"@
Execute-Commit -StepNum 9 -Title "AI Nutritionist Consultation" -StagePaths @(
    "src/modules/ai/",
    "src/app/api/ai/consult/",
    "src/components/portal/AiConsultationChat.tsx",
    "src/app/(portal)/ai-consult/"
) -CommitMessage $msg9

# Group 10: Authentication, Registration & Ghost SSO
$msg10 = @"
feat(auth): enhance Auth.js v5 authentication, user registration, and Ghost SSO sync

- src/auth.config.ts: Update NextAuth configuration with credentials and Google providers, enhanced JWT session callbacks, and cookie domains.
- src/lib/auth/erpnext-login.ts: Authenticate credentials against ERPNext Frappe user system and resolve linked Patient ID.
- src/lib/auth/google-sync.ts: Synchronize Google OAuth accounts with ERPNext patient profiles and Ghost member database.
- src/lib/auth/guards.ts: Server-side authorization utilities verifying authenticated session, patient identity, and active subscription status.
- src/lib/ghost/admin.ts: Ghost Admin API integration for automated member creation, tier tagging, and profile synchronization.
- src/lib/ghost/sso.ts: Cryptographic JWT token creation for transparent single sign-on between Next.js portal and Ghost CMS.
- src/app/api/auth/ghost-sso/route.ts: Dedicated SSO redirect endpoint establishing Ghost authentication cookies.
- src/app/api/auth/google/route.ts: Google OAuth callback handler linking external identities to clinical patient records.
- src/app/api/auth/register/route.ts: User registration API creating linked ERPNext customer, patient file, and Ghost member.
- src/app/api/auth/forgot-password/route.ts: Password reset trigger validating email and dispatching secure reset instructions.
- src/app/api/auth/config/route.ts: Safe public authentication configuration endpoint returning active provider states.
- src/app/(auth)/login/page.tsx & src/app/auth-error/page.tsx: Redesigned responsive login and error views with Arabic translations and error badges.
"@
Execute-Commit -StepNum 10 -Title "Authentication, Registration & Ghost SSO" -StagePaths @(
    "src/auth.config.ts",
    "src/lib/auth/",
    "src/lib/ghost/",
    "src/app/api/auth/",
    "src/app/(auth)/login/",
    "src/app/auth-error/"
) -CommitMessage $msg10

# Group 11: Design System, Ghost Theme Styling & Shell Components
$msg11 = @"
feat(ui): integrate Ghost Casper typography, layout shell components, and brand assets

- src/app/globals.css: Global styles, custom scrollbars, RTL helper utilities, and Radix UI dialog animations.
- src/app/screen.css & ghost-portal.css: Port of Ghost Casper core styling and portal overrides for visual parity across blog and portal.
- src/app/layout.tsx: Root HTML layout with RTL pre-hydration script, font prefetching, and Ghost viewport container.
- public/assets/fonts/: Self-hosted webfonts (EB Garamond, Inter, JetBrains Mono) for rapid rendering without external CDN blockers.
- public/assets/images/ & public/logo_Nutri-General_smooth_lines.jpg: Static brand imagery, high-resolution logos, and UI icons.
- src/components/layout/Header.tsx: Responsive navigation header featuring language switcher, dynamic auth triggers, and mobile drawer.
- src/components/layout/Footer.tsx: Global footer component containing quick links, social channels, and accreditation notices.
- src/components/layout/Sidebar.tsx: Redesigned portal sidebar navigation with active path highlighting, badges, and subscription indicator.
- src/components/portal/PublicHomeAuthBox.tsx: Embedded landing page authentication widget allowing instant login or registration.
- src/components/portal/NutriAuthModal.tsx: Accessible modal auth dialog with phone/email credentials and Google social login tabs.
- public/assets/built/: Compiled theme stylesheets and client scripts.
"@
Execute-Commit -StepNum 11 -Title "Design System & Shell Components" -StagePaths @(
    "src/app/globals.css",
    "src/app/screen.css",
    "src/app/ghost-portal.css",
    "src/app/layout.tsx",
    "public/assets/fonts/",
    "public/assets/images/",
    "public/logo_Nutri-General_smooth_lines.jpg",
    "src/components/layout/",
    "src/components/portal/PublicHomeAuthBox.tsx",
    "src/components/portal/NutriAuthModal.tsx",
    "public/assets/built/"
) -CommitMessage $msg11

# Group 12: Customer Portal Pages & Patient Experience
$msg12 = @"
feat(portal): implement patient portal dashboard, medical views, and storefront pages

- src/app/page.tsx: Modernized public landing page showcasing clinical programs, interactive auth box, and feature highlights.
- src/app/(portal)/layout.tsx: Authenticated portal shell integrating Sidebar, Header, LocaleContext, and breadcrumb header.
- src/app/(portal)/dashboard/page.tsx: Revamped patient dashboard rendering vital summary cards, active diet plan status, and upcoming visits.
- src/app/(portal)/appointments/page.tsx: Appointment management interface displaying scheduled dietitian sessions and booking options.
- src/app/(portal)/diet-plan/page.tsx: Clinical diet plan viewer presenting daily meal schedules, macro distributions, and downloadable plans.
- src/app/(portal)/measurements/page.tsx: Biometric measurement tracker with historical records and progress trends.
- src/app/(portal)/settings/page.tsx: Patient preferences panel managing personal profiles, language selection, and notification channels.
- src/app/(portal)/packages/page.tsx: Membership packages catalog highlighting plan comparison, benefits, and checkout triggers.
- src/app/(portal)/products/page.tsx: E-commerce digital products and nutritional supplements showcase.
- src/app/(portal)/topics/page.tsx: Curated educational feed featuring nutrition articles and health guidelines.
- src/app/(portal)/contact/page.tsx: Localized customer support and inquiry submission page.
- src/actions/portal.ts: Server action handling biometric submission, measurement validation, and cache revalidation.
- src/components/portal/UnifiedPortalApp.tsx: Top-level portal client state orchestrator managing modals and session lifecycle.
- src/components/portal/DashboardWidgets.tsx: Modular dashboard widgets presenting quick stats, hydration goals, and appointment previews.
- src/components/portal/MeasurementModal.tsx & MeasurementForm.tsx: Interactive measurement logging modal with real-time BMI and BMR calculations.
"@
Execute-Commit -StepNum 12 -Title "Customer Portal Pages & Patient Experience" -StagePaths @(
    "src/app/page.tsx",
    "src/app/(portal)/",
    "src/actions/portal.ts",
    "src/components/portal/UnifiedPortalApp.tsx",
    "src/components/portal/DashboardWidgets.tsx",
    "src/components/portal/MeasurementModal.tsx",
    "src/components/portal/MeasurementForm.tsx"
) -CommitMessage $msg12

# 3. Final Verification
Log-Message "============================================================"
Log-Message "All 12 Groups Processed. Performing final git status check..."
$finalStatus = git status --short
if (-not $finalStatus) {
    Log-Message "Working directory is completely clean!" "SUCCESS"
} else {
    Log-Message "Remaining uncommitted changes or untracked files:" "WARN"
    Write-Host $finalStatus
    Add-Content -Path $logFile -Value $finalStatus -Encoding utf8
}

Log-Message "Recent 12 Commits:"
$recentCommits = git log -n 12 --oneline
Write-Host $recentCommits
Add-Content -Path $logFile -Value $recentCommits -Encoding utf8

Log-Message "Execution finished successfully at $(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')" "SUCCESS"
