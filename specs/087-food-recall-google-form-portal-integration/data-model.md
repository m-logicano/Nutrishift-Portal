# Data Model: 087-food-recall-google-form-portal-integration

## Entity Specifications

### 1. `assessment_forms` (Table / Domain Model)

Represents an available intake or clinical questionnaire in the portal catalog.

| Field | Type | Required | Description | Value for 72-Hour Food Recall |
|---|---|---|---|---|
| `form_id` | VARCHAR(64) | Yes | Unique catalog ID (PK) | `nutrishift-food-recall-72h` |
| `form_kind` | ENUM | Yes | Internal portal route or external provider | `external` |
| `platform` | ENUM | Yes | Form host platform | `google_forms` |
| `title_ar` | VARCHAR(160) | Yes | Arabic display name | `جدول الاسترجاع الغذائي لـ 72 ساعة \| عيادات نيوترشيفت (72-Hour Food Recall)` |
| `title_en` | VARCHAR(160) | Yes | English display name | `Dietary Food Recall (72-Hour)` |
| `description_ar` | TEXT | No | Arabic clinical description | `استمارة تسجيل الوجبات الغذائية لـ 3 أيام لحساب السعرات وتوزيع الماكروز.` |
| `description_en` | TEXT | No | English clinical description | `3-day dietary food recall questionnaire to assess daily calories and macros.` |
| `base_url` | VARCHAR(512) | Yes | Public responder URL | `https://docs.google.com/forms/d/e/1FAIpQLSdtLkQHqwsoDzsrWTx7SzO-R3wCzPOPcVvlJfdZF7kUAfY9MA/viewform` |
| `url_params_json` | JSON | Yes | Query param key mappings | `{"nameKey": "entry.1c90b87f", "phoneKey": "entry.33728e0c", "codeKey": "entry.25e2f1d5", "appointmentKey": "entry.133b97fc"}` |
| `schema_adapter_key` | VARCHAR(64) | Yes | Ingestion adapter identifier | `food_recall_v1` |
| `allow_multiple_per_appointment` | TINYINT(1) | Yes | Allow repeated submissions | `1` (True) |
| `is_default_fallback` | TINYINT(1) | Yes | Fallback if no rules match | `0` (False) |
| `is_active` | TINYINT(1) | Yes | Whether active for assignment | `1` (True) |
| `sort_order` | INT | Yes | UI catalog ordering | `30` |

---

### 2. `assessment_assignment_rules` (Table / Domain Model)

Evaluated dynamically during appointment booking to attach assessment forms.

| Field | Type | Required | Description | Value for 72-Hour Food Recall Rule |
|---|---|---|---|---|
| `id` | VARCHAR(64) | Yes | Rule primary key | `rule_seed_food_recall_auto_attach` |
| `form_id` | VARCHAR(64) | Yes | FK referencing `assessment_forms` | `nutrishift-food-recall-72h` |
| `rule_name` | VARCHAR(160) | Yes | Human-readable rule title | `استدعاء الوجبات (72 ساعة) — إرفاق تلقائي بالموعد وإرسال يدوي` |
| `assignment_mode` | ENUM | Yes | Dispatch automation level | `auto_attach_manual_send` |
| `match_scope` | ENUM | Yes | Scope of matching | `all_appointments` |
| `match_value` | VARCHAR(140) | No | Target value for scope | `NULL` |
| `priority` | INT | Yes | Evaluation precedence | `45` |
| `trigger_timing` | ENUM | Yes | Evaluation trigger lifecycle | `on_booking` |
| `dispatch_channels_json` | JSON | Yes | Supported dispatch channels | `["whatsapp"]` |
| `is_active` | TINYINT(1) | Yes | Active toggle | `1` (True) |

---

### 3. `appointment_assessment_dispatches` (Runtime Row)

Created when an appointment matches the assignment rule.

```mermaid
stateDiagram-v2
    [*] --> Pending: Appointment Booked (auto_attach_manual_send)
    Pending --> Queued: Staff clicks "Send Link" (Manual Dispatch)
    Queued --> Dispatched: WhatsApp Outbox Worker Processed
    Dispatched --> Completed: Patient Submits Google Form
```

- **Lifecycle Transition on Booking**:
  - `assignment_source` = `'rule_auto'`
  - `assignment_rule_id` = `'rule_seed_food_recall_auto_attach'`
  - `dispatch_status` = `'pending'` (held until manual action)
  - `primary_channel` = `'whatsapp'`
  - `assessment_url` = Prefilled Google Forms URL
