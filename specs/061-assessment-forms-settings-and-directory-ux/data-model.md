# Data Model: Assessment Forms Settings, Seeded Rules, Internal Forms & Multi-Form Dispatches

**Feature**: `061-assessment-forms-settings-and-directory-ux`  
**Date**: 2026-11-12  
**Storage Owner**: Portal MariaDB (isolated from ERPNext core schema per Constitution Principle IV)

> [!IMPORTANT]
> **Database Postponement Boundary (2 DB Items Held for Review)**:
> Physical database migrations (`034`, `035`) and local MariaDB provisioning are currently **held for separate review**.
> The entity relationships and schemas documented below represent the authoritative target design. In the current execution phase, all domain entities and URLs are generated deterministically in-memory with resilient offline-first fallbacks, ensuring zero runtime crashes when MariaDB is offline.

## 1. Entity Relationship Diagram

```mermaid
erDiagram
    ASSESSMENT_FORMS ||--o{ ASSESSMENT_ASSIGNMENT_RULES : "governs assignment of"
    ASSESSMENT_FORMS ||--o{ APPOINTMENT_ASSESSMENT_DISPATCHES : "instantiated as"
    ASSESSMENT_ASSIGNMENT_RULES |o--o{ APPOINTMENT_ASSESSMENT_DISPATCHES : "triggered (nullable)"
    PATIENT_ASSESSMENTS |o--o| APPOINTMENT_ASSESSMENT_DISPATCHES : "fulfills (submitted_assessment_id)"

    ASSESSMENT_FORMS {
        varchar64 form_id PK
        enum form_kind "external | internal"
        varchar160 title_ar
        varchar160 title_en
        text description_ar
        text description_en
        enum platform "fillout | tally | internal"
        varchar512 base_url
        json url_params_json
        varchar140 erpnext_template_name
        json form_schema_json
        varchar64 schema_adapter_key
        tinyint1 allow_multiple_per_appointment
        tinyint1 is_default_fallback
        tinyint1 is_active
        int sort_order
        varchar140 updated_by
        datetime created_at
        datetime updated_at
    }

    ASSESSMENT_ASSIGNMENT_RULES {
        char36 id PK
        varchar64 form_id FK
        varchar160 rule_name
        enum assignment_mode
        enum match_scope
        varchar140 match_value
        int priority
        enum trigger_timing
        json dispatch_channels_json
        tinyint1 is_active
        varchar140 updated_by
        datetime created_at
        datetime updated_at
    }

    APPOINTMENT_ASSESSMENT_DISPATCHES {
        char36 id PK
        varchar140 appointment_id "UNIQUE with form_id"
        varchar140 patient_id
        varchar255 patient_name
        varchar32 patient_phone
        varchar255 patient_email
        varchar64 form_id FK "UNIQUE with appointment_id"
        enum assignment_source
        char36 assignment_rule_id FK
        varchar140 assigned_by
        text assessment_url
        enum primary_channel
        enum dispatch_status
        json channel_results_json
        varchar255 provider_message_id
        int attempt_count
        text last_error
        char36 submitted_assessment_id FK
        datetime last_dispatched_at
        datetime created_at
        datetime updated_at
    }
```

---

## 2. MariaDB Migration (`035-assessment-forms-and-rules.sql`)

### 2.1 `assessment_forms`
Stores admin-configurable assessment form definitions supporting both external SaaS forms (Fillout, Tally) and internal native portal forms.

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| `form_id` | `VARCHAR(64)` | NOT NULL | — | Primary Key (e.g. `evu5SnvQzaus`, `nutrition-intake-v1`) |
| `form_kind` | `ENUM('external','internal')` | NOT NULL | `'external'` | External (SaaS) vs Internal (Portal Native) |
| `title_ar` | `VARCHAR(160)` | NOT NULL | — | Arabic display title shown in modal & settings |
| `title_en` | `VARCHAR(160)` | NOT NULL | — | English display title |
| `description_ar` | `TEXT` | NULL | `NULL` | Arabic guidance description |
| `description_en` | `TEXT` | NULL | `NULL` | English guidance description |
| `platform` | `ENUM('fillout','tally','internal')` | NOT NULL | `'fillout'` | Form provider platform |
| `base_url` | `VARCHAR(512)` | NOT NULL | — | External base URL or internal route `/portal/assessments/{formId}` |
| `url_params_json` | `JSON` | NOT NULL | — | `{ codeKey, appointmentKey, phoneKey, nameKey }` |
| `erpnext_template_name` | `VARCHAR(140)` | NULL | `NULL` | Links to ERPNext `Patient Assessment Template` |
| `form_schema_json` | `JSON` | NULL | `NULL` | Structured schema for Internal Forms (sections & fields) |
| `schema_adapter_key` | `VARCHAR(64)` | NOT NULL | `'generic_qa_v1'` | Key in `FormSchemaAdapterRegistry` |
| `allow_multiple_per_appointment` | `TINYINT(1)` | NOT NULL | `0` | Reserved for future repeat instances |
| `is_default_fallback` | `TINYINT(1)` | NOT NULL | `0` | Flags primary catalog fallback metadata |
| `is_active` | `TINYINT(1)` | NOT NULL | `1` | Controls eligibility for new assignments |
| `sort_order` | `INT` | NOT NULL | `100` | UI ordering inside catalog & modal selector |
| `updated_by` | `VARCHAR(140)` | NULL | `NULL` | Staff user ID/email of last editor |
| `created_at` | `DATETIME` | NOT NULL | `CURRENT_TIMESTAMP` | Cairo/server formatted via `formatMariaDbDateTime` |
| `updated_at` | `DATETIME` | NOT NULL | `CURRENT_TIMESTAMP` | Updated on mutation |

Indexes: `PRIMARY KEY (form_id)`, `INDEX idx_forms_active_sort (is_active, sort_order)`, `INDEX idx_forms_kind (form_kind)`.

### 2.2 `assessment_assignment_rules`
Defines how & when assessment forms are assigned to appointments.

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| `id` | `VARCHAR(64)` | NOT NULL | — | UUID or deterministic slug (`rule_seed_*`) for idempotent seeding |
| `form_id` | `VARCHAR(64)` | NOT NULL | — | FK -> `assessment_forms(form_id)` (`ON UPDATE CASCADE ON DELETE RESTRICT`) |
| `rule_name` | `VARCHAR(160)` | NOT NULL | — | Human-readable rule label shown in Settings |
| `assignment_mode` | `ENUM('auto_on_booking','auto_attach_manual_send','manual_only')` | NOT NULL | — | Controls booking attach & immediate dispatch |
| `match_scope` | `ENUM('all_appointments','service_type','service_id','appointment_modality','appointment_type')` | NOT NULL | — | Target entity dimension |
| `match_value` | `VARCHAR(140)` | NULL | `NULL` | `NULL` when `all_appointments`; required otherwise |
| `priority` | `INT` | NOT NULL | `100` | Lower evaluates first; ties broken by `created_at ASC` |
| `trigger_timing` | `ENUM('on_booking','on_check_in','manual')` | NOT NULL | `'on_booking'` | Execution hook |
| `dispatch_channels_json` | `JSON` | NOT NULL | `'["whatsapp"]'` | Ordered delivery channels when auto-sending |
| `is_active` | `TINYINT(1)` | NOT NULL | `1` | Rule activation toggle |
| `updated_by` | `VARCHAR(140)` | NULL | `NULL` | Last editor audit user |
| `created_at` | `DATETIME` | NOT NULL | `CURRENT_TIMESTAMP` | |
| `updated_at` | `DATETIME` | NOT NULL | `CURRENT_TIMESTAMP` | |

Indexes: `PRIMARY KEY (id)`, `INDEX idx_rules_eval (is_active, priority)`, `INDEX idx_rules_form (form_id)`, `UNIQUE KEY uq_rule_identity (form_id, match_scope, match_value, assignment_mode)`.

### 2.3 `appointment_assessment_dispatches` (Alteration from Migration `034`)
- Drop legacy single-appointment unique key (`DROP INDEX appointment_id`).
- Add composite unique key: `ADD UNIQUE KEY uq_appt_form (appointment_id, form_id)`.
- Add non-unique lookup index: `ADD INDEX idx_appt_dispatch_lookup (appointment_id)`.
- Add provenance columns:
  - `assignment_source ENUM('rule_auto','manual_staff','webhook_unscheduled','seed_backfill') NOT NULL DEFAULT 'rule_auto'`
  - `assignment_rule_id VARCHAR(64) NULL`
  - `assigned_by VARCHAR(140) NULL`

---

## 3. Domain Types & Internal Form Schema (`Zod`)

### 3.1 Form Definition Schema
```ts
export const FormKindEnum = z.enum(['external', 'internal']);
export const FormPlatformEnum = z.enum(['fillout', 'tally', 'internal']);

export const InternalFormFieldTypeEnum = z.enum([
  'text',
  'number',
  'textarea',
  'select',
  'radio',
  'checkbox',
  'date',
  'scale', // 1-10 or 1-5 scale rating
]);

export const InternalFormFieldOptionSchema = z.object({
  labelAr: z.string().min(1),
  labelEn: z.string().min(1),
  value: z.string().min(1),
  score: z.number().optional(), // Scoring support matching ERPNext Patient Assessment Sheet
});

export const InternalFormFieldSchema = z.object({
  id: z.string().min(1).max(64),
  labelAr: z.string().min(1).max(255),
  labelEn: z.string().min(1).max(255),
  descriptionAr: z.string().optional(),
  descriptionEn: z.string().optional(),
  type: InternalFormFieldTypeEnum,
  required: z.boolean().default(false),
  options: z.array(InternalFormFieldOptionSchema).optional(),
  min: z.number().optional(),
  max: z.number().optional(),
  placeholderAr: z.string().optional(),
  placeholderEn: z.string().optional(),
  erpnextParameter: z.string().optional(), // Maps to ERPNext assessment_parameter
});

export const InternalFormSectionSchema = z.object({
  id: z.string().min(1),
  titleAr: z.string().min(1),
  titleEn: z.string().min(1),
  descriptionAr: z.string().optional(),
  descriptionEn: z.string().optional(),
  fields: z.array(InternalFormFieldSchema).min(1),
});

export const InternalFormSchemaDefinitionSchema = z.object({
  sections: z.array(InternalFormSectionSchema).min(1),
});
```

### 3.2 Dynamic Zod Compiler for Internal Forms
A pure utility function converts `InternalFormSchemaDefinition` into a runtime Zod validator:
```ts
export function compileDynamicFormZodSchema(schema: InternalFormSchemaDefinition): z.ZodObject<any> {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const section of schema.sections) {
    for (const field of section.fields) {
      let validator: z.ZodTypeAny;
      switch (field.type) {
        case 'number':
        case 'scale': {
          let num = z.coerce.number();
          if (field.min != null) num = num.min(field.min);
          if (field.max != null) num = num.max(field.max);
          validator = field.required ? num : num.optional();
          break;
        }
        case 'checkbox':
          validator = field.required ? z.array(z.string()).min(1) : z.array(z.string()).optional();
          break;
        case 'date':
        case 'select':
        case 'radio':
        case 'text':
        case 'textarea':
        default:
          validator = field.required ? z.string().trim().min(1, 'هذا الحقل مطلوب') : z.string().optional();
          break;
      }
      shape[field.id] = validator;
    }
  }
  return z.object(shape);
}
```

---

## 4. State Transitions & Ingestion Paths

```
                             [Assessment Form Assignment]
                                          │
            ┌─────────────────────────────┴─────────────────────────────┐
            ▼                                                           ▼
    [Kind = External: Fillout/Tally]                            [Kind = Internal: Portal Native]
            │                                                           │
   Personalized Link:                                          Personalized Link:
   https://forms.fillout.com/t/{id}?code=...                   /portal/assessments/{id}?code=...&appointment=...
            │                                                           │
   Patient submits on Fillout                                  Patient submits in Nutrishift Portal
            │                                                           │
   Incoming HTTP Webhook (/api/webhooks/assessments)           Server Action (submitInternalAssessmentAction)
            │                                                           │
            └─────────────────────────────┬─────────────────────────────┘
                                          │
                                          ▼
                         [Ingest Assessment Pipeline]
                                          │
            ┌─────────────────────────────┼─────────────────────────────┐
            ▼                             ▼                             ▼
   1. Upsert MariaDB              2. Scoped Link               3. ERPNext Sync
      patient_assessments            appointment_assessment_      Projector creates:
      (rawAnswersJson,               dispatches (appointmentId,   - Vital Signs (if any)
       vitals, clinicalFlags)        formId) -> Completed         - Patient Assessment
                                                                    (assessment_template + readings)
```
