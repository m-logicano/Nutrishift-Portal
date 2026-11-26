# Research & Design Decisions: 087-food-recall-google-form-portal-integration

## 1. Technical Unknowns & Resolutions

### Question 1: Form Identifier Strategy (Update vs New ID)
- **Decision**: Update the existing `nutrishift-food-recall-72h` record in `assessment_forms` and `seed-catalog.ts` rather than introducing a new distinct form ID.
- **Rationale**:
  - The existing entry `nutrishift-food-recall-72h` was previously seeded with a mock/placeholder Fillout URL (`https://forms.fillout.com/t/nutrishift-food-recall-72h`).
  - Downstream modules such as `FOOD_RECALL_CONFIG` in `src/config/food-recall.ts`, the food recall schema adapter in `src/modules/assessments/infrastructure/adapters/food-recall-schema.adapter.ts`, and patient assessments tests all reference `nutrishift-food-recall-72h`.
  - Updating the platform to `'google_forms'` and the `base_url` to the live Google Forms URL preserves continuity and eliminates entity duplication.
- **Alternatives Considered**:
  - Creating `google-forms-food-recall-72h`: Would require updating multiple references across config, adapters, and UI components, creating dual-catalog debt.

---

### Question 2: Google Forms Prefill Mechanism
- **Decision**: Map the entry IDs directly in `url_params_json` on the form definition:
  - `nameKey`: `entry.1c90b87f` (الاسم بالكامل)
  - `phoneKey`: `entry.33728e0c` (رقم الواتساب)
  - `codeKey`: `entry.25e2f1d5` (كود العميل)
  - `appointmentKey`: `entry.133b97fc` (Optional note/ref field) or omitted
- **Rationale**:
  - `buildPersonalizedAssessmentUrl` in `src/lib/assessments/build-url.ts` is already parameter-driven via `urlParamsMapping`.
  - When given custom keys, `new URLSearchParams()` populates `entry.1c90b87f=<name>&entry.33728e0c=<phone>&entry.25e2f1d5=<code>` seamlessly.
  - Google Forms accepts these query parameters with or without `usp=pp_url`.
- **Alternatives Considered**:
  - Hardcoding a custom Google Forms URL builder in `care.ts`: Violates Open/Closed and DRY principles. Configuring it declaratively in `url_params_json` leverages the existing architecture.

---

### Question 3: Assignment Rule Architecture & Priority
- **Decision**: Configure `rule_seed_food_recall_auto_attach` (or update `rule_seed_food_recall_manual_send`) with:
  - `assignment_mode`: `'auto_attach_manual_send'`
  - `match_scope`: `'all_appointments'`
  - `priority`: `45`
  - `trigger_timing`: `'on_booking'`
  - `dispatch_channels_json`: `["whatsapp"]`
- **Rationale**:
  - `AssessmentRuleResolverService` groups matched rules by `formId` and picks the highest priority rule for that form.
  - The primary medical assessment (`evu5SnvQzaus`) has rules with priorities 10 (`consultation`), 20 (`online_nutrition_program`), 30 (`follow_up`), and 40 (`package_session`).
  - Because `formMap.set(item.formId, item)` deduplicates *per formId*, giving `nutrishift-food-recall-72h` priority 45 ensures:
    1. Every appointment matches both the primary intake form and the 72-hour food recall form.
    2. In `book-appointment.action.ts`, the primary intake form dispatches automatically (if consultation/online), while the 72-hour food recall form is created in `appointment_assessment_dispatches` with `dispatch_status = 'pending'`, ready for staff review and manual WhatsApp dispatch.
- **Alternatives Considered**:
  - Setting `assignment_mode: 'auto_on_booking'`: Would cause two WhatsApp messages to be blasted simultaneously to the patient upon booking, which causes patient confusion and violates clinic communication standards.

---

### Question 4: Idempotent Migration Strategy
- **Decision**: Create SQL migration `040-seed-google-forms-food-recall-and-rule.sql` using `ON DUPLICATE KEY UPDATE` / conditional update logic in MariaDB.
- **Rationale**:
  - Satisfies the Constitution and CI requirements.
  - Existing dev, staging, and production databases will safely transition the existing `nutrishift-food-recall-72h` row without dropping history.
- **Alternatives Considered**:
  - Relying solely on `pnpm db:seed`: `db:seed` uses `INSERT IGNORE` or skips existing rows, which would not update existing MariaDB databases that already ran migration 038. Migration 040 guarantees synchronization.
