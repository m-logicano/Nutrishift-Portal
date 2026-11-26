# Assessment Forms & Pathway Implementation Guide

> Standard Operating Procedure (SOP) and architectural reference for onboarding, configuring, and deploying new clinical and intake forms into the Nutrishift Portal system.

---

## 1. Architectural Overview & Form Lifecycle

Nutrishift Portal decouples form hosting (Google Forms, Fillout, Tally, or Native Portal) from rule evaluation, dispatch orchestration, and clinical chart ingestion.

```mermaid
flowchart TD
    subgraph Trigger["1. Trigger & Pathway Evaluation"]
        Booking["Appointment Booked<br/>(Reception or Online)"]
        CheckIn["Patient Check-In"]
        ManualReq["Clinician Manual Request"]
        RuleEngine["AssessmentRuleResolverService<br/>Evaluates active rules & priorities"]
    end

    subgraph Assignment["2. Assignment & Dispatch Modes"]
        AutoOnBooking["auto_on_booking<br/>(Auto WhatsApp blast immediately)"]
        AutoAttachManual["auto_attach_manual_send<br/>(Attached as 'pending' in dossier;<br/>Awaits manual clinician 1-click send)"]
        ManualOnly["manual_only<br/>(Available in catalog picker on-demand)"]
    end

    subgraph URLGen["3. Parameter Prefilling"]
        Builder["buildPersonalizedAssessmentUrl()<br/>Maps patient data to query params<br/>(Google Forms entry.*, Fillout keys)"]
    end

    subgraph PatientUX["4. Patient Interaction"]
        WhatsAppMsg["WhatsApp Outbox Message<br/>with personalized link"]
        FormSubmission["Patient Completes Form<br/>(Google Forms / Fillout / Tally)"]
    end

    subgraph Ingestion["5. Ingestion & Clinical Sync"]
        Webhook["Webhook / Sync Pipeline<br/>(/api/webhooks/assessments)"]
        Adapter["IFormSchemaAdapter<br/>Extracts vitals, sections, and macros"]
        Dossier["Patient Assessment Dossier & ERPNext Sync"]
    end

    Booking --> RuleEngine
    CheckIn --> RuleEngine
    ManualReq --> ManualOnly

    RuleEngine --> AutoOnBooking
    RuleEngine --> AutoAttachManual
    RuleEngine --> ManualOnly

    AutoOnBooking --> Builder
    AutoAttachManual --> Builder
    ManualOnly --> Builder

    Builder --> WhatsAppMsg
    WhatsAppMsg --> FormSubmission
    FormSubmission --> Webhook
    Webhook --> Adapter
    Adapter --> Dossier
```

---

## 2. Discovery Interview: Defining the Form's Pathway

Before writing any configuration or code for a new form, **you MUST interview the stakeholder / clinician** with the following 6-part questionnaire to establish the exact pathway.

### Part 1: Form Identity & Ownership
1. **Form Name (Bilingual)**:
   - What is the Arabic title (e.g., `جدول الاسترجاع الغذائي لـ 72 ساعة | عيادات نيوترشيفت`)?
   - What is the English title (e.g., `Dietary Food Recall (72-Hour)`)?
2. **Clinical Purpose**:
   - What clinical information does this form capture (Initial medical history, food recall, lifestyle check-in, lab review, post-consultation survey)?
3. **Form Identifier (`formId`)**:
   - What unique slug should identify this form in the database (e.g., `nutrishift-food-recall-72h`, `evu5SnvQzaus`, `inbody-tracking-v1`)?

---

### Part 2: Platform & Hosting
1. **Hosting Platform**:
   - Is it external or internal?
     - `google_forms`: Google Forms responder URL (`https://docs.google.com/forms/d/e/.../viewform`)
     - `fillout`: Fillout form URL (`https://forms.fillout.com/t/...`)
     - `tally`: Tally form URL (`https://tally.so/r/...`)
     - `internal`: Rendered natively within the portal (`/portal/assessments/...`)
2. **Public Responder Base URL**:
   - What is the exact public link patients will access?

---

### Part 3: Zero-Friction Pre-filling (URL Parameters)
To eliminate patient friction and guarantee submissions map 1:1 with clinical records, forms MUST pre-fill personal data.

1. **Parameter Keys**:
   - **Full Name**: Which parameter key receives the patient's name?
     - *Google Forms*: e.g., `entry.1c90b87f`
     - *Fillout / Custom*: `name`
   - **WhatsApp Phone Number**: Which parameter key receives the phone number?
     - *Google Forms*: e.g., `entry.33728e0c`
     - *Fillout / Custom*: `phone`
   - **Client Code / Patient ID**: Which parameter key receives the patient's ID (`NS-XXXXX` / `PAT-YYYYY`)?
     - *Google Forms*: e.g., `entry.25e2f1d5`
     - *Fillout / Custom*: `code`
   - **Appointment ID / Reference**: Which parameter key receives the appointment code?
     - *Google Forms*: e.g., `entry.133b97fc`
     - *Fillout / Custom*: `appointment`

> [!TIP]
> **How to find Google Form `entry.<id>` fields**:
> Open the Google Form in edit mode, click the three dots menu (⋮) -> **Get pre-filled link**, enter placeholder text in each question (e.g., "NAME", "PHONE"), click **Get link**, and copy the resulting URL. The query parameters will expose the exact `entry.12345678` keys.

---

### Part 4: Assignment Mode & Trigger Rules (The Pathway)

| Assignment Mode | Arabic Label | Behavior | When to Choose |
|---|---|---|---|
| **`auto_on_booking`** | إرسال تلقائي فوري عند الحجز | Form is automatically attached to the appointment AND dispatched immediately via WhatsApp bot upon booking. | Use **only for primary initial intake forms** where every new booking must receive an instant questionnaire. |
| **`auto_attach_manual_send`** | إرفاق تلقائي بالقائمة وإرسال يدوي | Form is automatically attached as an assessment dispatch row in `pending` status upon booking, but **no automated message is fired**. Clinical staff or receptionists review the appointment and click "إرسال الرابط" (Send Link) with 1 click. | Use for **food recalls, follow-ups, and secondary assessments** to prevent notification blasts and preserve clinician-patient rapport. |
| **`manual_only`** | إرسال يدوي عند الطلب فقط | Form is never attached automatically. It resides in the catalog, and clinicians attach/send it on-demand from the patient modal. | Use for **niche assessments**, specialized lab prep forms, or conditional diagnostics. |

#### Pathway Targeting Questions:
1. **Match Scope**:
   - `all_appointments`: Should this form attach to every appointment booked across all services?
   - `service_type`: Does it target specific services (e.g., `consultation`, `follow_up`, `online_nutrition_program`, `package_session`)?
   - `service_id`: Does it target a specific catalog item (e.g., `SRV-CLINIC-01`)?
   - `appointment_modality`: Does it target `physical-clinic` or `online-care` exclusively?
   - `appointment_type`: Does it match a specific ERPNext appointment type?
2. **Trigger Timing**:
   - `on_booking`: Evaluated during appointment booking.
   - `on_check_in`: Evaluated when the patient arrives at the clinic desk.
   - `manual`: Evaluated strictly on clinician request.
3. **Priority (Precedence)**:
   - What priority integer should this rule have? (Lower numbers have higher precedence; e.g., Primary Intake = 10, Secondary Follow-up = 30, Food Recall = 45).
   - *Note*: Rule evaluation deduplicates *per formId*, so multiple distinct forms can attach to the same appointment.
4. **Dispatch Channels**:
   - Which channels should be enabled? Default: `["whatsapp"]`. Also supported: `["sms"]`, `["email"]`.

---

### Part 5: Multiplicity & Fallback
1. **Multiple Submissions (`allow_multiple_per_appointment`)**:
   - Can a patient submit this form multiple times for a single appointment (e.g., daily food log)? `true` or `false`.
2. **Default Fallback (`is_default_fallback`)**:
   - If no custom assignment rules match an appointment, should this form be the ultimate fallback? (Only ONE form should have `is_default_fallback = 1`, typically the comprehensive medical intake).

---

### Part 6: Ingestion & Downstream Processing
1. **Schema Adapter**:
   - Which adapter should parse incoming submissions?
     - `food_recall_v1`: Parses 3-day meal logs, calculates calories and macronutrient splits, and outputs clinical swaps.
     - `fillout_evu5SnvQzaus_v1`: Parses medical history, medications, allergies, and lifestyle habits.
     - `google_forms_v1`: Universal Arabic/English question normalizer and vitals extractor.
     - `internal_form_v1`: Native schema validator.
2. **Vital Signs Extraction**:
   - Does this form collect Height (`heightCm`), Weight (`weightKg`), Age (`age`), or Gender (`gender`)?
3. **ERPNext Sync**:
   - Does this form sync to ERPNext `Vital Signs`, `Patient Assessment`, or store purely in the Portal database?

---

## 3. Step-by-Step Technical Implementation SOP

Once the Discovery Questionnaire is complete, follow these 5 implementation steps:

### Step 1: Create Database Migration
Add an idempotent migration in [`src/server/db/migrations/`](file:///c:/wamp64/www/Nutrishift-Portal/src/server/db/migrations/) following the sequential naming convention (e.g., `040-seed-google-forms-food-recall-and-rule.sql`).

```sql
-- 1. Ensure platform ENUM supports your platform
ALTER TABLE assessment_forms 
  MODIFY COLUMN platform ENUM('fillout', 'tally', 'google_forms', 'internal') NOT NULL DEFAULT 'fillout';

-- 2. Upsert the form definition
INSERT INTO assessment_forms (
  form_id, form_kind, title_ar, title_en, description_ar, description_en,
  platform, base_url, url_params_json, erpnext_template_name, form_schema_json,
  schema_adapter_key, allow_multiple_per_appointment, is_default_fallback,
  is_active, sort_order, updated_by
) VALUES (
  'my-new-form-id',
  'external',
  'عنوان الاستمارة بالعربية',
  'Form Title in English',
  'وصف الاستمارة واستخدامها الإكلينيكي',
  'Clinical description and usage',
  'google_forms', -- or 'fillout', 'tally', 'internal'
  'https://docs.google.com/forms/d/e/.../viewform',
  JSON_OBJECT(
    'nameKey', 'entry.1c90b87f',
    'phoneKey', 'entry.33728e0c',
    'codeKey', 'entry.25e2f1d5',
    'appointmentKey', 'entry.133b97fc'
  ),
  'Nutrition Assessment Template',
  JSON_OBJECT('schemaVersion', 'v1'),
  'google_forms_v1',
  1,
  0,
  1,
  50,
  'system_migration'
) ON DUPLICATE KEY UPDATE
  title_ar = VALUES(title_ar),
  title_en = VALUES(title_en),
  platform = VALUES(platform),
  base_url = VALUES(base_url),
  url_params_json = VALUES(url_params_json),
  schema_adapter_key = VALUES(schema_adapter_key),
  is_active = VALUES(is_active);

-- 3. Upsert the assignment rule
INSERT INTO assessment_assignment_rules (
  id, form_id, rule_name, assignment_mode, match_scope, match_value,
  priority, trigger_timing, dispatch_channels_json, is_active, updated_by
) VALUES (
  'rule_seed_my_new_form_attach',
  'my-new-form-id',
  'اسم القاعدة وتطبيقها الإكلينيكي',
  'auto_attach_manual_send', -- or 'auto_on_booking', 'manual_only'
  'all_appointments',        -- or 'service_type', 'service_id', 'appointment_modality'
  NULL,                      -- or 'consultation', 'online-care'
  45,
  'on_booking',
  JSON_ARRAY('whatsapp'),
  1,
  'system_migration'
) ON DUPLICATE KEY UPDATE
  rule_name = VALUES(rule_name),
  assignment_mode = VALUES(assignment_mode),
  match_scope = VALUES(match_scope),
  match_value = VALUES(match_value),
  priority = VALUES(priority),
  trigger_timing = VALUES(trigger_timing),
  dispatch_channels_json = VALUES(dispatch_channels_json),
  is_active = VALUES(is_active);
```

Execute the migration:
```bash
pnpm db:migrate
```

---

### Step 2: Update Seed Catalog (Single Source of Truth)
Edit [`src/config/forms/seed-catalog.ts`](file:///c:/wamp64/www/Nutrishift-Portal/src/config/forms/seed-catalog.ts) so that fresh environments and database re-seeds mirror the migration:

1. Add the form definition to `SEEDED_ASSESSMENT_FORMS`:
```typescript
{
  formId: 'my-new-form-id',
  formKind: 'external',
  titleAr: 'عنوان الاستمارة بالعربية',
  titleEn: 'Form Title in English',
  descriptionAr: 'وصف الاستمارة الإكلينيكي',
  descriptionEn: 'Clinical description',
  platform: 'google_forms',
  baseUrl: 'https://docs.google.com/forms/d/e/.../viewform',
  urlParams: {
    nameKey: 'entry.1c90b87f',
    phoneKey: 'entry.33728e0c',
    codeKey: 'entry.25e2f1d5',
    appointmentKey: 'entry.133b97fc',
  },
  erpnextTemplateName: 'Nutrition Assessment Template',
  formSchema: { ... },
  schemaAdapterKey: 'google_forms_v1',
  allowMultiplePerAppointment: true,
  isDefaultFallback: false,
  isActive: true,
  sortOrder: 50,
  updatedBy: 'system_seed',
}
```

2. Add the assignment rule to `SEEDED_ASSESSMENT_RULES`:
```typescript
{
  id: 'rule_seed_my_new_form_attach',
  formId: 'my-new-form-id',
  ruleName: 'اسم القاعدة بالعربية',
  assignmentMode: 'auto_attach_manual_send',
  matchScope: 'all_appointments',
  matchValue: null,
  priority: 45,
  triggerTiming: 'on_booking',
  dispatchChannels: ['whatsapp'],
  isActive: true,
  updatedBy: 'system_seed',
}
```

---

### Step 3: Verify or Implement Schema Adapter
Check if the assigned `schemaAdapterKey` exists in [`src/config/forms/registry.ts`](file:///c:/wamp64/www/Nutrishift-Portal/src/config/forms/registry.ts).

- If using standard question structures, use `google_forms_v1` or `generic_qa_v1`.
- If the form requires specialized payload transformation (such as macronutrient calculations or multi-day structuring), implement an `IFormSchemaAdapter` under [`src/modules/assessments/infrastructure/adapters/`](file:///c:/wamp64/www/Nutrishift-Portal/src/modules/assessments/infrastructure/adapters/) and register it in `FORM_ADAPTER_REGISTRY`.

---

### Step 4: Admin Portal Settings UI (Visual Audit)
Staff and administrators can visually audit, activate/deactivate, and customize forms and rules directly in the portal:

1. **Forms Catalog**: Navigate to `http://localhost:3001/admin/settings/assessments/forms`
   - Verify the form appears with its correct title, platform badge, and active status.
   - Click "تعديل" (Edit) to verify URL parameters and schema adapter settings.
2. **Assignment Rules**: Navigate to `http://localhost:3001/admin/settings/assessments/rules`
   - Verify the rule is listed under its respective assignment mode (`إرسال تلقائي فوري` vs `إرفاق تلقائي وإرسال يدوي` vs `يدوي`).
   - Check priority ordering and match scopes.

---

### Step 5: Test-Driven Verification Checklist

Before deploying any new form, run automated test suites covering URL prefilling and rule resolution:

```bash
# 1. Verify URL prefilling with exact entry keys
pnpm vitest run src/lib/assessments/__tests__/build-url.test.ts

# 2. Verify rule resolution engine matches the form under proper conditions
pnpm vitest run src/modules/assessments/application/__tests__/rule-resolver.service.test.ts

# 3. Verify appointment booking auto-attaches without blasting bots (for auto_attach_manual_send)
pnpm vitest run src/modules/appointments/application/__tests__/book-appointment-dispatch.test.ts

# 4. Run full repository verification gate
pnpm lint && pnpm type-check && pnpm test && pnpm build
```

---

## 4. Canonical Reference Examples

### Example A: Comprehensive Intake (`auto_on_booking`)
- **Form ID**: `evu5SnvQzaus`
- **Platform**: `fillout`
- **URL**: `https://forms.fillout.com/t/evu5SnvQzaus`
- **Mode**: `auto_on_booking`
- **Scope**: `service_type = 'consultation'`
- **Behavior**: Patient books an initial consultation -> WhatsApp bot fires within 5 seconds with a personalized prefilled survey link -> Patient fills medical history before arrival.

### Example B: 72-Hour Food Recall (`auto_attach_manual_send`)
- **Form ID**: `nutrishift-food-recall-72h`
- **Platform**: `google_forms`
- **URL**: `https://docs.google.com/forms/d/e/1FAIpQLSdtLkQHqwsoDzsrWTx7SzO-R3wCzPOPcVvlJfdZF7kUAfY9MA/viewform`
- **Mode**: `auto_attach_manual_send`
- **Scope**: `all_appointments`
- **Behavior**: Patient books an appointment -> 72-Hour Food Recall attaches to their appointment card in `pending` status -> Bot does NOT send -> Clinician or receptionist clicks "Send Link" during or after the consultation -> Personalized Google Form link sent to WhatsApp.

### Example C: InBody Tracking / Specialist Form (`manual_only`)
- **Form ID**: `nutrishift-internal-intake`
- **Platform**: `internal`
- **URL**: `/portal/assessments/nutrishift-internal-intake`
- **Mode**: `manual_only`
- **Scope**: `all_appointments`
- **Behavior**: Form is never attached automatically -> Clinician selects it from the patient dossier when physical measurements or specific clinical inputs are needed.

---

## 5. Architectural Safeguards & Common Pitfalls

> [!WARNING]
> **Avoid Bot Notification Fatigue**: Never configure multiple forms with `auto_on_booking` for the same appointment. A patient receiving 2 or 3 automated WhatsApp messages simultaneously will abandon the questionnaires. Designate at most **one** primary intake form as `auto_on_booking`, and assign all supplementary or secondary forms (food recalls, weekly logs) as **`auto_attach_manual_send`**.

> [!IMPORTANT]
> **Priority Deduplication Invariant**: The rule resolver (`AssessmentRuleResolverService`) groups matched rules by `formId` and selects the rule with the lowest priority integer. If two rules target the same `formId`, only the higher-priority rule will execute. To ensure two different forms attach to the same appointment, they must have distinct `formId`s.

> [!NOTE]
> **Space Encoding in Google Forms**: `URLSearchParams` standardizes spaces to `+` (application/x-www-form-urlencoded). Google Forms natively recognizes both `+` and `%20` for text prefilling.
