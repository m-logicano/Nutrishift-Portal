# Architecture Summary: Patient Assessment & Customer Onboarding System (049)

## 1. Overview
This architectural subsystem resolves the historic entry-point collision on Zite marketing pages and separates Customer billing/content access from clinical Patient medical charts.

```mermaid
flowchart TD
    Zite["Zite Visitor"] --> RegForm["Customer Registration Form (Single Entry Point)"]
    RegForm --> Customer["ERPNext Customer & Lead"]
    Customer --> GhostSSO["Ghost Member & 1-Click Free Books SSO"]
    Customer --> BookAppt["Book Consultation"]
    BookAppt --> Patient["Activate Patient Chart (1 Customer : N Patients)"]
    Patient --> ApptScheduled["Appointment Scheduled Event"]
    ApptScheduled --> Dispatcher["Omnichannel Assessment Survey Invitation (?code=PAT-XXX&appointment=APT-YYY)"]
    Dispatcher --> Survey["Pre-filled Fillout Assessment Survey"]
    Survey --> Ingestion["HMAC Webhook Ingestion (/api/webhooks/assessments)"]
    Ingestion --> AntiTamper["Anti-Tamper & Cancellation Cross-Check"]
    AntiTamper --> Persist["4-Layer Patient Assessment DocType & Vital Signs"]
```

## 2. Core Pillars

1. **Single Entry Point & Customer Decoupling**:
   - Every visitor registers as a `Customer` and `Lead` via `/api/auth/register`.
   - ERPNext `Patient` records are **never created** at registration, keeping the clinical registry clean.
   - Pure customers land on `CustomerWelcomeHub` with direct 1-click SSO into Ghost CMS free books.

2. **Patient Activation & Family Tree (1 Customer : N Patients)**:
   - When a customer books a consultation, `registerPatientProfileAction` provisions a `Patient` linked to the `Customer`.
   - Supports multiple family members (Spouse, Child, Parent) under one customer billing account.

3. **Automated Assessment Dispatch & Zero-Conflict Ingestion**:
   - `appointment.scheduled` listener dispatches personalized pre-filled survey links (`code`, `appointment`, `phone`, `name`).
   - Webhook checks HMAC signature and Redis idempotency locks.
   - 3-tier identity resolution validates patient identity and cross-checks that `appointment.patient === code` to detect URL parameter tampering (EC-10).
   - Ingests quantitative metrics to ERPNext `Vital Signs` and 6 modular sections into `Patient Assessment`.

4. **ERPNext Asset & Download Governance**:
   - ERPNext `File` DocType custom field: `custom_allow_download: 0/1`.
   - `action=view` streams PDF inline with CSP headers; `action=download` is strictly blocked (HTTP 403 Forbidden) if download is disabled.
   - `custom_assigned_digital_products` child table on Customer enables direct product assignment without artificial invoices.

5. **Security Hardening**:
   - Eliminates unauthenticated session fallbacks in `erpnext-login.ts` (SEC-01).
   - Eliminates hardcoded developer name logic in `erpnext-login.ts` (SEC-02).
   - Strict typing across NextAuth sessions via `src/types/next-auth.d.ts` with zero `as any` casts (SEC-03).
