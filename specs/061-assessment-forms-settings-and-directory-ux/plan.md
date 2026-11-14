# Implementation Plan: Assessment Pathway, WhatsApp Dual-Pathway & Directory UX Overhaul

**Branch**: `061-assessment-forms-settings-and-directory-ux` | **Date**: `2026-11-12` | **Spec**: [spec.md](file:///C:/Users/mahmoud/Nutrishift-Portal/specs/061-assessment-forms-settings-and-directory-ux/spec.md)

**Input**: Feature specification & architectural review:
- Previous improved plan: Reusable `WhatsAppSendButton` (dual-pathway: manual wa.me + automatic server action, multiple sizes & shapes including icon with hover tooltip), centralized phone normalization & WhatsApp URL builder utilities, refactor `AssessmentLinkActions` (never gate manual send behind failure), fix `dispatchAssessmentLinkAction` error handling (resilient offline fallback with deterministic URL), fix `durationMinutes` persistence propagation in booking confirmation, migrate 7+ ad-hoc `wa.me` surfaces.
- User constraint: **Keep the 2 DB things (local MariaDB provisioning & DB migrations/schema changes) held for separate review**; execute all other fixes with full offline resilience.
- Spec 061 UX scope: Compact confirmation icon + Radix popover in `AppointmentsDirectory.tsx`, elimination of misleading `"جاهز للإرسال"` badge on unhydrated rows, unified `"نماذج التقييم"` progress trigger button.

---

## Technical Context

**Language/Version**: TypeScript 5 (`strict: true`, zero `any`), React 19.3, Next.js 16.4.3 App Router  
**Primary Dependencies**: `@radix-ui/react-dialog`, `@radix-ui/react-dropdown-menu`, `@radix-ui/react-tooltip` / CSS hover tooltips, `lucide-react`, `zod` `^4.6.7`, `tailwind-merge`, `clsx`  
**Storage Architecture**: 
- **DB Postponement Boundary**: MariaDB local provisioning (`nutrishift_portal` on port 3307) and migrations `034`-`035` are **held for separate review**.
- **Offline-First Resilience**: All assessment URLs are generated deterministically in-memory (`buildPersonalizedAssessmentUrl`) without requiring database connectivity. Server actions catch DB pool unavailability and return typed `{ success: false, error, recoverable: true, assessmentUrl }` without throwing unhandled exceptions.
**Testing Framework**: Vitest (`vitest run`) co-located `.test.ts` / `.test.tsx` + `pnpm lint` + `pnpm type-check` + `pnpm test` + `pnpm build`  
**Target Surfaces**:
1. Shared utilities (`src/lib/phone/`, `src/lib/whatsapp/`)
2. Communications components (`src/components/communications/WhatsAppSendButton.tsx`)
3. Assessment components (`src/components/assessments/AssessmentLinkActions.tsx`, `AppointmentAssessmentsTrigger.tsx`, `AppointmentAssessmentsModal.tsx`)
4. Admin appointment surfaces (`QuickAppointmentDialog.tsx`, `QuickBookingForm.tsx`, `AppointmentsDirectory.tsx`, `PatientQuickCardModal.tsx`, `AppointmentsCalendarView.tsx`, `ReceiptPrintModal.tsx`, `PublicBookingShareCard.tsx`, `CareSessionCard.tsx`, `CareTaskCard.tsx`)
5. Actions & Desk (`src/actions/care.ts`, `src/modules/admin/appointment-desk.ts`)

---

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle / Rule | Evaluation | Evidence & Guardrails |
|---|---|---|
| **I. Fail Loud (Never Silent Fallbacks)** | **PASS** | Server action `dispatchAssessmentLinkAction` catches DB connection errors explicitly, logs structured error context, and returns typed `ResilientDispatchResult` with `recoverable: true` and the deterministic URL. No uncaught throws, no fake status pretending automatic delivery succeeded. |
| **II. No Hardcoded Values** | **PASS** | `WHATSAPP_CONFIG` centralized in `src/config/communications.ts`. Phone prefixes (`20`, `01`) and normalization rules in `src/lib/phone/phone-utils.ts`. Copy localized in `src/copy/assessments.{ar,en}.ts` and `src/copy/appointments.ts`. Zero inline `"https://wa.me/"` strings in UI. |
| **III. Plan Before Act** | **PASS** | Documented architectural plan reviewed and updated with explicit execution phases, file paths, and testing strategies before writing code. |
| **IV. Non-Destructive External Integration** | **PASS** | Zero ERPNext core DocType mutations. Custom assessment URLs and WhatsApp messaging integrate via standard parameters. |
| **V. SOLID Architecture & View Separation** | **PASS** | `WhatsAppSendButton` is a pure reusable presentation widget (`src/components/communications/`). Phone utilities in `src/lib/phone/`. Directory views live in `src/components/admin/` without domain leaks. |
| **VI. Strict Type Safety** | **PASS** | TypeScript `strict: true`. No `any`. Props validated with typed contracts (`WhatsAppSendButtonProps`, `ResilientDispatchResult`). |
| **VII. Test-Driven Verification** | **PASS** | Co-located unit tests for `phone-utils`, `url-builder`, `WhatsAppSendButton`, and `AssessmentLinkActions`. Verification gate: `pnpm lint && pnpm type-check && pnpm test && pnpm build`. |

---

## Project Structure & File Layout

```text
src/
├── config/
│   └── communications.ts                                  # Add WHATSAPP_CONFIG (waBaseUrl, defaultCountryCode)
├── copy/
│   ├── appointments.ts                                    # Directory confirmation popover labels & tooltips
│   ├── assessments.ar.ts                                  # WhatsApp dual-pathway labels, statuses, manual send hint
│   └── assessments.en.ts                                  # English localization parity
├── lib/
│   ├── phone/
│   │   ├── phone-utils.ts                                 # toWhatsAppE164(), toEgyptianLocal(), isValidEgyptianPhone()
│   │   └── phone-utils.test.ts                            # Co-located unit tests for all phone formats
│   └── whatsapp/
│       ├── url-builder.ts                                 # buildWhatsAppUrl() using WHATSAPP_CONFIG & toWhatsAppE164
│       └── url-builder.test.ts                            # Co-located unit tests for URL generation & encoding
├── actions/
│   └── care.ts                                            # dispatchAssessmentLinkAction() fail-safe try/catch wrapper
├── components/
│   ├── ui/
│   │   └── dropdown-menu.tsx                              # Radix DropdownMenu wrapper (if not present)
│   ├── communications/
│   │   ├── WhatsAppSendButton.tsx                         # Reusable dual-pathway (auto + manual) WhatsApp button
│   │   └── WhatsAppSendButton.test.tsx                    # Co-located component unit tests
│   ├── assessments/
│   │   ├── AssessmentLinkActions.tsx                      # Composes WhatsAppSendButton, always shows wa.me
│   │   ├── AssessmentLinkActions.test.tsx                 # Co-located component tests
│   │   ├── AppointmentAssessmentsTrigger.tsx              # "نماذج التقييم" trigger button with progress badge
│   │   └── AppointmentAssessmentsModal.tsx                # Structured multi-form modal
│   └── admin/
│       ├── QuickAppointmentDialog.tsx                    # Confirmation panel: render assessment CTA, use res.durationMinutes
│       ├── QuickBookingForm.tsx                           # buildQuickBookingFormSuccessData: use res.durationMinutes
│       ├── AppointmentsDirectory.tsx                      # Compact confirmation icon (32x32) + popover, remove false "جاهز للإرسال"
│       ├── PatientQuickCardModal.tsx                      # Migrate ad-hoc wa.me to buildWhatsAppUrl / WhatsAppSendButton
│       ├── AppointmentsCalendarView.tsx                   # Migrate ad-hoc wa.me to buildWhatsAppUrl / WhatsAppSendButton
│       ├── PublicBookingShareCard.tsx                     # Migrate ad-hoc wa.me to buildWhatsAppUrl
│       ├── financial/ReceiptPrintModal.tsx                # Migrate ad-hoc wa.me to buildWhatsAppUrl
│       ├── care/CareSessionCard.tsx                       # Replace local buildWhatsappUrl with centralized builder
│       ├── online-care/CareTaskCard.tsx                   # Migrate ad-hoc wa.me to buildWhatsAppUrl
│       └── patients/PatientAppointmentsList.tsx           # Replace inline assessment links with trigger
└── modules/
    └── admin/
        └── appointment-desk.ts                            # Hydrate deterministic assessmentUrl without DB crash
```

---

## Phased Implementation Blueprint

### Phase 1: Centralized Phone & WhatsApp Infrastructure (Foundation)
1. **`src/config/communications.ts`**:
   - Add `WHATSAPP_CONFIG`:
     ```typescript
     export const WHATSAPP_CONFIG = {
       waBaseUrl: 'https://wa.me',
       defaultCountryCode: '20',
     } as const;
     ```
2. **`src/lib/phone/phone-utils.ts` & `src/lib/phone/phone-utils.test.ts`**:
   - `toWhatsAppE164(rawPhone: string | null | undefined): string | null`:
     - Strips all non-digit characters (`\D`).
     - Egyptian local `01XXXXXXXXX` (11 digits) -> `201XXXXXXXXX` (12 digits).
     - Already prefixed with Egypt country code `201XXXXXXXXX` (12 digits) -> kept as-is.
     - International format with leading zeros `00201XXXXXXXXX` -> `201XXXXXXXXX`.
     - 10-digit number missing leading zero `1XXXXXXXXX` -> `201XXXXXXXXX`.
     - Validates final string against standard Egyptian mobile regex (`^201[0125]\d{8}$`).
     - Returns `null` if empty or invalid.
   - `toEgyptianLocal(rawPhone: string | null | undefined): string`:
     - Canonical `01XXXXXXXXX` local display format.
   - Test cases covering all 6 existing fragmented patterns across the codebase.
3. **`src/lib/whatsapp/url-builder.ts` & `src/lib/whatsapp/url-builder.test.ts`**:
   - `buildWhatsAppUrl(phone: string | null | undefined, message?: string): string | null`:
     - Normalizes phone via `toWhatsAppE164`.
     - If valid phone: returns `${WHATSAPP_CONFIG.waBaseUrl}/${e164}?text=${encodeURIComponent(message)}`.
     - If phone is null/empty but message exists (share cards): returns `${WHATSAPP_CONFIG.waBaseUrl}/?text=${encodeURIComponent(message)}`.
     - If both null: returns `null`.

### Phase 2: Reusable Dual-Pathway `WhatsAppSendButton` Component
1. **`src/components/communications/WhatsAppSendButton.tsx`**:
   - Implements `WhatsAppSendButtonProps` contract:
     - `phone`, `message`, `onAutoSend?`, `shape?`, `size?`, `variant?`, `label?`, `disabled?`, `tooltip?`, `locale?`.
   - **Behavior Matrix**:
     - When `onAutoSend` is provided:
       - Renders a trigger button with dropdown chevron (`ChevronDown`).
       - Clicking opens a Radix `DropdownMenu`:
         - Item 1: `"⚡ إرسال تلقائي عبر النظام"` (executes `onAutoSend()`, shows spinner during execution).
         - Item 2: `"🔗 فتح ومراسلة عبر واتساب"` (direct `<a>` link with `target="_blank"` to `wa.me`).
     - When `onAutoSend` is omitted:
       - Renders a direct `<a href={waUrl} target="_blank">` button with WhatsApp icon (`MessageCircle`).
     - When `shape === 'icon'`:
       - Renders a compact `32x32` / `w-8 h-8 rounded-full` icon button with hover tooltip displaying status and action hint.
     - When `shape === 'pill'`:
       - Renders rounded-full badge-style button.
     - When `shape === 'compact'`:
       - Renders small padding text + icon button.
   - **Feedback & State Management**:
     - `idle` -> Normal button state.
     - `sending` -> Disabled with `Loader2` spinner and `"جاري الإرسال..."`.
     - `success` -> Emerald badge `"تم الإرسال ✓"`, auto-reverts to idle after 2.5s.
     - `error` -> Red notice `"تعذر الإرسال تلقائياً"` + highlights manual `wa.me` option.
2. **`src/components/communications/WhatsAppSendButton.test.tsx`**:
   - Test auto-send execution + loading + success feedback.
   - Test direct wa.me link generation without onAutoSend.
   - Test disabled state on invalid phone.

### Phase 3: Resilient Assessment Link Actions & Server Action Error Handling
1. **`src/actions/care.ts` (`dispatchAssessmentLinkAction`)**:
   - Wrap internal repository calls in a fail-safe try/catch block.
   - Always resolve the deterministic assessment URL via `buildPersonalizedAssessmentUrl()` **before** attempting MariaDB persistence or external dispatch.
   - If MariaDB pool is unavailable (`assertMariaDbOrTest` throws) or dispatch fails:
     - Return `{ success: false, dispatchStatus: 'skipped_no_provider', assessmentUrl, error: 'تعذر التسجيل في قاعدة البيانات — يمكنك الإرسال يدوياً عبر واتساب', recoverable: true }`.
     - Do NOT throw unhandled exceptions!
2. **`src/components/assessments/AssessmentLinkActions.tsx`**:
   - Refactor to compose the new `WhatsAppSendButton`.
   - Remove duplicate `sanitizeWhatsAppPhone` (import `toWhatsAppE164` and `buildWhatsAppUrl`).
   - Remove the restrictive condition `(status === 'skipped_no_provider' || status === 'failed')` that hid the manual pathway!
   - Ensure the manual `wa.me` option is **always visible and accessible** alongside the auto-send button.
   - Keep Copy URL and Open Survey buttons intact with smooth feedback.

### Phase 4: Duration Persistence & Confirmation Panel Wiring
1. **`src/components/admin/QuickAppointmentDialog.tsx`**:
   - Fix Duration Mismatch at L473:
     ```typescript
     // Change from:
     effective_duration_minutes: selectedEffectiveItem?.effective_duration_minutes
     // To:
     effective_duration_minutes: res.durationMinutes ?? selectedEffectiveItem?.effective_duration_minutes
     ```
   - In `QuickBookingConfirmationPanel`:
     - Render `<AssessmentLinkActions appointmentId={bookingResult.appointmentId} patientId={bookingResult.patientId} patientName={bookingResult.patientName} patientPhone={bookingResult.patientPhone} />`.
     - Allows receptionists to copy, open, or send the assessment link immediately upon booking!
2. **`src/components/admin/QuickBookingForm.tsx`**:
   - In `buildQuickBookingFormSuccessData`:
     - Ensure `durationMinutes` uses `res.durationMinutes ?? params.totalDurationMinutes`.
3. **`src/modules/admin/appointment-desk.ts`**:
   - In `getDeskAppointments()` and `getTodayAppointments()`:
     - Compute deterministic `assessmentUrl` in-memory for each appointment using `buildPersonalizedAssessmentUrl` so rows have working URLs even without DB dispatches.

### Phase 5: Migrate Ad-hoc `wa.me` Surfaces (Eliminate Fragmented Logic)
Replace inline regex and hardcoded `"https://wa.me/"` across all surfaces:
1. `src/components/admin/PatientQuickCardModal.tsx`:
   - Replace L212-220 with `buildWhatsAppUrl(cleanPhone)`.
2. `src/components/admin/AppointmentsCalendarView.tsx`:
   - Replace L1178-1179 and L1249 with `buildWhatsAppUrl(apt.patientPhone)`.
3. `src/components/admin/financial/ReceiptPrintModal.tsx`:
   - Replace L35-46 with `buildWhatsAppUrl(rawPhone, message)`.
4. `src/components/admin/PublicBookingShareCard.tsx`:
   - Replace L52 with `buildWhatsAppUrl(null, copy.whatsappMessage(fullUrl))`.
5. `src/components/admin/care/CareSessionCard.tsx`:
   - Delete local `buildWhatsappUrl` (L56-59); import centralized `buildWhatsAppUrl`.
6. `src/components/admin/online-care/CareTaskCard.tsx`:
   - Replace L53-54 with `buildWhatsAppUrl(task.patientPhone)`.

### Phase 6: Appointments Directory & Patient Appointments List UX Overhaul
1. **`src/components/admin/AppointmentsDirectory.tsx`**:
   - **Compact Confirmation Icon**:
     - Replace wide confirmation badges and inline text buttons with a compact `32x32` (`w-8 h-8 rounded-full`) status icon.
     - Emerald checkmark for confirmed, amber clock for unconfirmed.
     - Accessible hover tooltip with localized status description.
     - Clicking toggles Radix `DropdownMenu` offering `تأكيد الموعد`, `إلغاء التأكيد`, and `إلغاء الموعد`.
   - **Elimination of False `"جاهز للإرسال"`**:
     - Remove unhydrated default `'pending'` status. Unsent or historical appointments without dispatches show truthful status or compact trigger.
   - **`AppointmentAssessmentsTrigger`**:
     - Mount the compact `"نماذج التقييم"` button showing progress (`completed/total`).
2. **`src/components/admin/patients/PatientAppointmentsList.tsx`**:
   - Replace crowded inline assessment buttons with the clean `<AppointmentAssessmentsTrigger />`.

### Phase 7: Multi-Form Catalog & Settings (Non-DB / In-Memory Foundation)
1. **`src/config/forms/registry.ts`**:
   - Register `fillout_evu5SnvQzaus_v1` and `generic_qa_v1` adapters.
2. **`src/config/forms/seed-catalog.ts`**:
   - Declarative TypeScript seed catalog for starter forms and assignment rules.
3. **Database Migration & Seeding Note**:
   - Migrations `034` and `035` and local MariaDB provisioning remain **held for separate review**.

### Phase 8: Automated Testing & Verification Gate
1. **Unit & Component Tests**:
   - `phone-utils.test.ts`: test all Egyptian formats (`010`, `011`, `012`, `015`), `20`, `002`, missing 0, invalid length, non-digit stripping.
   - `url-builder.test.ts`: test URL construction with/without message, Arabic message encoding, null handling.
   - `WhatsAppSendButton.test.tsx`: test dual-pathway rendering, auto-send transition, error fallback, shape variants.
   - `AssessmentLinkActions.test.tsx`: test always-accessible manual link, copy link, auto-send trigger.
   - `action-duration-parity.test.ts`: verify duration propagation from server responses.
2. **Full Quality Gate**:
   - `pnpm lint && pnpm type-check && pnpm test && pnpm build` — all must pass with zero errors.

---

## Postponed Scope (Held for Separate Review)

| Deferred Item | Topic | Rationale for Holding |
|---|---|---|
| **DB-001** | Local MariaDB Provisioning (`nutrishift_portal` on 3307) | Held per user direction for review of environment & deployment topology |
| **DB-002** | MariaDB vs ERPNext / PostgreSQL Architecture Decision | Held per user direction for review of multi-tenant vs single-RDBMS storage strategy |
| **DB-003** | Schema Migration `035-assessment-forms-and-rules.sql` | Depends on resolution of DB-001 and DB-002; deferred to prevent partial DB schema drift |
