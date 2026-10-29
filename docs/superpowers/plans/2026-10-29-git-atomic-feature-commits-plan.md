# Git Feature-Based Atomic Commits Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Group all project modifications and newly introduced files into 12 coherent, atomic feature commits with detailed per-file descriptions, eliminate residual/debug files, and automate the staging and commit process with real-time progress logging.

**Architecture:** A sequenced 12-stage commit pipeline ordered by architectural dependency (Documentation → Tooling → Build/Dependencies → Core Infrastructure → i18n → Clinical Domain → Billing Domain → Notifications Domain → AI Domain → Auth & SSO → Design System & UI → Portal Customer Experience). An automated PowerShell script handles file exclusion, staging, structured commit formatting, and progress logging.

**Tech Stack:** Git, PowerShell, Next.js 16, TypeScript, Node.js

**Spec:** User request to group related changes into feature updates with detailed per-file commit descriptions, exclude residual files, and execute automated processing with logging.

## Global Constraints

- Never commit residual files or debug artifacts (`*.map`, redundant root `mcp_config.json`).
- Commit messages must follow Conventional Commits (`docs`, `chore`, `build`, `feat(infra)`, `feat(i18n)`, `feat(clinical)`, `feat(billing)`, `feat(notifications)`, `feat(ai)`, `feat(auth)`, `feat(ui)`, `feat(portal)`).
- Every commit message must contain a high-level summary followed by an itemized, file-by-file description of changes.
- Commits must be sequenced by dependency order to keep git history clean and bisectable.
- All actions must be logged to `project-docs/git-commit-progress.log`.

## Review Focus

1. Residual files inadvertently added (`public/assets/built/*.map` or duplicate root `mcp_config.json`).
2. Missing files left uncommitted in working tree after pipeline completion.
3. Git LF / CRLF line ending warnings breaking PowerShell script execution.
4. Broken commit messages due to multiline quote escaping in shell.
5. Preserving exact file paths and verifying `git diff --cached` before each commit.

---

### Task 1: Clean Residual and Debug Files & Update .gitignore

**Files:**
- Modify: `.gitignore`
- Remove: `mcp_config.json`
- Exclude / Remove: `public/assets/built/*.map`

- [ ] **Step 1: Update .gitignore to exclude build sourcemaps and local scratch files**
  Add `*.map` to `.gitignore` under build artifacts to ensure debug maps from theme builds are never tracked.

- [ ] **Step 2: Delete redundant root `mcp_config.json`**
  Remove `mcp_config.json` since `.mcp.json` and `.vscode/mcp.json` already configure the Vercel MCP server.

- [ ] **Step 3: Remove residual `.map` files from `public/assets/built/`**
  Remove `public/assets/built/screen.css.map` and `public/assets/built/source.js.map`.

---

### Task 2: Commit Group 1 - Architecture & Technical Documentation

**Files:**
- `project-docs/hexagonal-strc-vs-modular-monolith.pdf`
- `project-docs/implementation-progress-tracker.md`
- `project-docs/modular-monolith-staged-implementation-plan.md`
- `docs/superpowers/specs/2026-10-29-erpnext-ghost-dynamic-content-design.md`

- [ ] **Step 1: Stage Group 1 files**
  Run: `git add project-docs/ docs/superpowers/specs/`

- [ ] **Step 2: Commit with detailed per-file description**
  Message:
  ```
  docs: add architecture blueprints, staged implementation plan, and dynamic content spec

  - project-docs/hexagonal-strc-vs-modular-monolith.pdf: Architectural evaluation comparing Hexagonal vs Modular Monolith architectures for NutriShift Portal.
  - project-docs/implementation-progress-tracker.md: Implementation status, milestone completion tracker, and verification checklist.
  - project-docs/modular-monolith-staged-implementation-plan.md: Multi-stage roadmap and architectural design document for modular monolith restructuring.
  - docs/superpowers/specs/2026-10-29-erpnext-ghost-dynamic-content-design.md: Detailed design spec for ERPNext clinical syncing and Ghost dynamic membership/SSO.
  ```

---

### Task 3: Commit Group 2 - Developer Tooling, MCP Config & Agent Workflows

**Files:**
- `.agents/plugins/vercel/mcp_config.json`
- `.agents/plugins/vercel/plugin.json`
- `.agents/skills/speckit-*`
- `.specify/`
- `.mcp.json`
- `.vscode/mcp.json`

- [ ] **Step 1: Stage Group 2 files**
  Run: `git add .agents/ .specify/ .mcp.json .vscode/`

- [ ] **Step 2: Commit with detailed per-file description**
  Message:
  ```
  chore(tooling): configure SpecKit workflows, Vercel MCP integration, and agent constitution

  - .agents/plugins/vercel/mcp_config.json & plugin.json: Vercel MCP server connection configuration and metadata.
  - .agents/skills/speckit-*: Integrated SpecKit skill suite for automated spec analysis, checklists, clarification, and task convergence.
  - .specify/: SpecKit workflow templates, constitution rules, integration manifests, and PowerShell automation helpers.
  - .mcp.json & .vscode/mcp.json: Project and IDE MCP server declarations for Vercel deployment tooling.
  ```

---

### Task 4: Commit Group 3 - Build Tooling, Dependencies, Environment & Observability

**Files:**
- `package.json`
- `pnpm-lock.yaml`
- `pnpm-workspace.yaml`
- `.npmrc`
- `.env.example`
- `.gitignore`
- `next.config.ts`
- `tsconfig.json`
- `eslint.config.mjs`
- `sentry.client.config.ts`
- `sentry.edge.config.ts`
- `sentry.server.config.ts`

- [ ] **Step 1: Stage Group 3 files**
  Run: `git add package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc .env.example .gitignore next.config.ts tsconfig.json eslint.config.mjs sentry.*.config.ts`

- [ ] **Step 2: Commit with detailed per-file description**
  Message:
  ```
  build(deps): update dependencies, configure Sentry observability, and environment variables

  - package.json & pnpm-lock.yaml: Add @google/genai, bullmq, ioredis, stripe, resend, @sentry/nextjs, and radix-ui dependencies; add worker scripts.
  - pnpm-workspace.yaml & .npmrc: Configure pnpm workspace isolation and dependency resolution settings.
  - .env.example: Document required environment variables for Redis, Stripe, Resend, Gemini AI, and Sentry.
  - .gitignore: Add ignore rules for scratch files and build maps.
  - next.config.ts: Configure Next.js headers, remote image domains, and Sentry build plugin options.
  - tsconfig.json & eslint.config.mjs: Update path aliases and lint rules for modular monolith directories.
  - sentry.client.config.ts, sentry.edge.config.ts, sentry.server.config.ts: Initialize Sentry error reporting across client, edge, and server runtimes.
  ```

---

### Task 5: Commit Group 4 - Asynchronous Infrastructure, Redis & Error Handling

**Files:**
- `src/lib/redis/client.ts`
- `src/lib/redis/idempotency.ts`
- `src/lib/redis/rate-limit.ts`
- `src/lib/queue/client.ts`
- `src/lib/queue/workers.ts`
- `src/lib/errors.ts`
- `src/app/api/health/route.ts`
- `src/app/api/admin/queues/route.ts`

- [ ] **Step 1: Stage Group 4 files**
  Run: `git add src/lib/redis/ src/lib/queue/ src/lib/errors.ts src/app/api/health/ src/app/api/admin/queues/`

- [ ] **Step 2: Commit with detailed per-file description**
  Message:
  ```
  feat(infra): add Redis client, BullMQ job queue, rate limiter, and error hierarchy

  - src/lib/redis/client.ts: Singleton ioredis connection manager with automated retry, logging, and graceful shutdown hooks.
  - src/lib/redis/idempotency.ts: Distributed idempotency manager caching request hashes to prevent duplicate webhook/payment actions.
  - src/lib/redis/rate-limit.ts: Sliding-window rate limiter utilizing Redis sorted sets for protecting sensitive API endpoints.
  - src/lib/queue/client.ts: BullMQ queue initializer defining queues for notifications, clinical syncing, and background jobs.
  - src/lib/queue/workers.ts: Background worker runners processing queued email dispatches and async integration jobs.
  - src/lib/errors.ts: Typed application error hierarchy (AppError, ValidationError, UnauthorizedError, NotFoundError, RateLimitError).
  - src/app/api/health/route.ts: System health check API inspecting Redis connectivity, memory, and runtime status.
  - src/app/api/admin/queues/route.ts: Queue administration endpoint exposing job metrics, waiting counts, and retry triggers.
  ```

---

### Task 6: Commit Group 5 - Internationalization & Localization (i18n)

**Files:**
- `src/lib/i18n/types.ts`
- `src/lib/i18n/dictionaries.ts`
- `src/lib/i18n/LocaleContext.tsx`

- [ ] **Step 1: Stage Group 5 files**
  Run: `git add src/lib/i18n/`

- [ ] **Step 2: Commit with detailed per-file description**
  Message:
  ```
  feat(i18n): implement multi-locale support with Arabic RTL and regional dictionaries

  - src/lib/i18n/types.ts: Type definitions for supported locales ('ar', 'en', 'sa', 'eg', 'ae') and translation schema dictionary.
  - src/lib/i18n/dictionaries.ts: Comprehensive Arabic and English translation dictionaries covering auth, dashboard, vitals, store, and clinical terms.
  - src/lib/i18n/LocaleContext.tsx: React context and custom hooks (useLocale, useTranslation) with automatic HTML dir/lang attribute synchronization and cookie persistence.
  ```

---

### Task 7: Commit Group 6 - Clinical Domain: Calculations, Vitals & ERPNext Integration

**Files:**
- `src/modules/clinical/types.ts`
- `src/modules/clinical/formulas.ts`
- `src/lib/erpnext/formula.ts`
- `src/lib/erpnext/client.ts`
- `src/lib/erpnext/services.ts`
- `src/lib/erpnext/types.ts`
- `src/app/api/webhooks/erpnext/route.ts`

- [ ] **Step 1: Stage Group 6 files**
  Run: `git add src/modules/clinical/ src/lib/erpnext/ src/app/api/webhooks/erpnext/`

- [ ] **Step 2: Commit with detailed per-file description**
  Message:
  ```
  feat(clinical): implement clinical calculation formulas and ERPNext medical record services

  - src/modules/clinical/types.ts: Domain types for patient biometric vitals, body composition metrics, and calculation parameters.
  - src/modules/clinical/formulas.ts: Validated clinical nutrition formulas (BMI, Mifflin-St Jeor BMR, Harris-Benedict, TDEE, Body Fat %, Ideal Weight).
  - src/lib/erpnext/formula.ts: Utility formulas integrating clinical calculations directly with ERPNext vital sign entries.
  - src/lib/erpnext/client.ts: ERPNext REST client configuration supporting authentication headers and dynamic base URL resolution.
  - src/lib/erpnext/services.ts: Expanded ERPNext clinical service methods for fetching diet plans, appointments, patient histories, and measurement entries.
  - src/lib/erpnext/types.ts: TypeScript definitions for Frappe/ERPNext DocTypes (Patient, Vital Signs, Appointment, Patient Diet Plan).
  - src/app/api/webhooks/erpnext/route.ts: Secure ERPNext webhook listener verifying HMAC signatures and invalidating Next.js cache tags on clinical updates.
  ```

---

### Task 8: Commit Group 7 - Subscriptions, Billing & Stripe Payments

**Files:**
- `src/modules/subscriptions/types.ts`
- `src/modules/subscriptions/plans.ts`
- `src/modules/subscriptions/state-machine.ts`
- `src/modules/subscriptions/entitlements.ts`
- `src/modules/billing/types.ts`
- `src/modules/billing/service.ts`
- `src/modules/payments/types.ts`
- `src/modules/payments/stripe.ts`
- `src/actions/billing.ts`
- `src/app/api/webhooks/payments/route.ts`
- `src/components/portal/InvoiceReceiptModal.tsx`

- [ ] **Step 1: Stage Group 7 files**
  Run: `git add src/modules/subscriptions/ src/modules/billing/ src/modules/payments/ src/actions/billing.ts src/app/api/webhooks/payments/ src/components/portal/InvoiceReceiptModal.tsx`

- [ ] **Step 2: Commit with detailed per-file description**
  Message:
  ```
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
  ```

---

### Task 9: Commit Group 8 - Transactional Notifications & Email Templates

**Files:**
- `src/modules/notifications/types.ts`
- `src/modules/notifications/templates.ts`
- `src/modules/notifications/service.ts`
- `src/modules/notifications/providers/resend.ts`

- [ ] **Step 1: Stage Group 8 files**
  Run: `git add src/modules/notifications/`

- [ ] **Step 2: Commit with detailed per-file description**
  Message:
  ```
  feat(notifications): implement Resend email provider and branded transactional templates

  - src/modules/notifications/types.ts: Interfaces for notification messages, delivery channels (email, sms), and recipient metadata.
  - src/modules/notifications/templates.ts: Responsive HTML and text email templates for appointment confirmations, payment receipts, and password resets.
  - src/modules/notifications/service.ts: Multi-channel notification dispatcher queuing outgoing emails via BullMQ and fallback direct delivery.
  - src/modules/notifications/providers/resend.ts: Resend API client handling email dispatch, delivery tracking, and error handling.
  ```

---

### Task 10: Commit Group 9 - AI Nutritionist Consultation Module

**Files:**
- `src/modules/ai/types.ts`
- `src/modules/ai/quota.ts`
- `src/modules/ai/gemini.ts`
- `src/app/api/ai/consult/route.ts`
- `src/components/portal/AiConsultationChat.tsx`
- `src/app/(portal)/ai-consult/page.tsx`

- [ ] **Step 1: Stage Group 9 files**
  Run: `git add src/modules/ai/ src/app/api/ai/consult/ src/components/portal/AiConsultationChat.tsx src/app/(portal)/ai-consult/`

- [ ] **Step 2: Commit with detailed per-file description**
  Message:
  ```
  feat(ai): implement Gemini-powered AI nutritionist consultation and quota system

  - src/modules/ai/types.ts: Type definitions for AI consultation messages, conversation context, and quota statuses.
  - src/modules/ai/quota.ts: Redis-backed consultation quota tracker enforcing tier-based daily prompt limits per patient.
  - src/modules/ai/gemini.ts: Google Gemini API integration (@google/genai) with clinical nutrition system prompt and safety settings.
  - src/app/api/ai/consult/route.ts: Protected consultation API endpoint validating authentication, quota availability, and streaming AI responses.
  - src/components/portal/AiConsultationChat.tsx: Interactive conversational chat component with markdown rendering, quick prompts, and remaining quota badge.
  - src/app/(portal)/ai-consult/page.tsx: Dedicated portal consultation page providing patient AI nutrition guidance with disclaimers.
  ```

---

### Task 11: Commit Group 10 - Authentication, Registration, Guards & Ghost SSO

**Files:**
- `src/auth.config.ts`
- `src/lib/auth/erpnext-login.ts`
- `src/lib/auth/google-sync.ts`
- `src/lib/auth/guards.ts`
- `src/lib/ghost/admin.ts`
- `src/lib/ghost/sso.ts`
- `src/app/api/auth/ghost-sso/route.ts`
- `src/app/api/auth/google/route.ts`
- `src/app/api/auth/register/route.ts`
- `src/app/api/auth/forgot-password/route.ts`
- `src/app/api/auth/config/route.ts`
- `src/app/(auth)/login/page.tsx`
- `src/app/auth-error/page.tsx`

- [ ] **Step 1: Stage Group 10 files**
  Run: `git add src/auth.config.ts src/lib/auth/ src/lib/ghost/ src/app/api/auth/ src/app/(auth)/login/ src/app/auth-error/`

- [ ] **Step 2: Commit with detailed per-file description**
  Message:
  ```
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
  ```

---

### Task 12: Commit Group 11 - Design System, Ghost Theme Styling & Shell Components

**Files:**
- `src/app/globals.css`
- `src/app/screen.css`
- `src/app/ghost-portal.css`
- `src/app/layout.tsx`
- `public/assets/fonts/`
- `public/assets/images/`
- `public/logo_Nutri-General_smooth_lines.jpg`
- `src/components/layout/Header.tsx`
- `src/components/layout/Footer.tsx`
- `src/components/layout/Sidebar.tsx`
- `src/components/portal/PublicHomeAuthBox.tsx`
- `src/components/portal/NutriAuthModal.tsx`
- `public/assets/built/` (built theme styles, excluding sourcemaps)

- [ ] **Step 1: Stage Group 11 files**
  Run: `git add src/app/globals.css src/app/screen.css src/app/ghost-portal.css src/app/layout.tsx public/assets/ public/logo_Nutri-General_smooth_lines.jpg src/components/layout/ src/components/portal/PublicHomeAuthBox.tsx src/components/portal/NutriAuthModal.tsx`

- [ ] **Step 2: Commit with detailed per-file description**
  Message:
  ```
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
  ```

---

### Task 13: Commit Group 12 - Customer Portal Pages & Patient Experience

**Files:**
- `src/app/page.tsx`
- `src/app/(portal)/layout.tsx`
- `src/app/(portal)/dashboard/page.tsx`
- `src/app/(portal)/appointments/page.tsx`
- `src/app/(portal)/diet-plan/page.tsx`
- `src/app/(portal)/measurements/page.tsx`
- `src/app/(portal)/settings/page.tsx`
- `src/app/(portal)/packages/page.tsx`
- `src/app/(portal)/products/page.tsx`
- `src/app/(portal)/topics/page.tsx`
- `src/app/(portal)/contact/page.tsx`
- `src/actions/portal.ts`
- `src/components/portal/UnifiedPortalApp.tsx`
- `src/components/portal/DashboardWidgets.tsx`
- `src/components/portal/MeasurementModal.tsx`
- `src/components/portal/MeasurementForm.tsx`

- [ ] **Step 1: Stage Group 12 files**
  Run: `git add src/app/page.tsx src/app/(portal)/ src/actions/portal.ts src/components/portal/UnifiedPortalApp.tsx src/components/portal/DashboardWidgets.tsx src/components/portal/MeasurementModal.tsx src/components/portal/MeasurementForm.tsx`

- [ ] **Step 2: Commit with detailed per-file description**
  Message:
  ```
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
  ```

---

### Task 14: Verification, Cleanup & Progress Logging

**Files:**
- Output: `project-docs/git-commit-progress.log`

- [ ] **Step 1: Run `git status` to verify zero uncommitted modifications**
- [ ] **Step 2: Run `git log -n 12 --oneline` to verify all 12 commits are cleanly created**
- [ ] **Step 3: Document the final commit log and completion timestamp in `project-docs/git-commit-progress.log`**
