# Research & Architecture Decisions: Online Care Management & Telehealth Decoupling

**Feature**: `046-online-care-management`  
**Date**: 2026-11-10  

---

## Decision 1: Separation of Online Appointments from Physical Waiting Room Queue

### Context
In physical clinic workflows (`/admin/queue`), patients physically arrive, reception checks them in, tokens (`A-01`, etc.) display on waiting room TV screens, and doctors call patients into Room 1/2. Telehealth / online nutrition coaching operates remotely via Google Meet/Zoom and asynchronous communication (WhatsApp, Fillout form audits, custom meal plans).

### Alternatives Considered
1. **Unified Queue with Modality Filter**: Keep all appointments in `/admin/queue` with a tab filter `[All | In-Clinic | Telehealth]`.
   * *Rejected*: Contaminates queue metrics (Wait duration, predicted examination delay, TV display caller). High risk of receptionist accidentally checking in a remote patient or in-clinic patients seeing "Zoom Call" on the waiting room TV.
2. **Dedicated Route `/admin/online-care` (Selected)**:
   * Decouples the physical clinic queue (`/admin/queue`) strictly for in-person patients.
   * Telehealth and remote nutrition coaching are managed in `/admin/online-care` with two distinct streams:
     - **Synchronous Video Cockpit**: Chronological schedule of video calls with 1-click Google Meet launch and embedded Fillout assessment preview.
     - **Asynchronous Taskboard**: Kanban columns for New Form Submissions, Meal Plans Due, and Weekly Check-ins.

---

## Decision 2: Catalog Structure for Online Nutrition Programs

### Context
Nutrishift's commercial business (`Nutrishift-Business-Website`) sells 4 clinical care tiers across multiple durations (1, 3, 6, 12 months) in 4 currencies (EGP, SAR, AED, USD):
1. `basic` (باقة الأساس) — For healthy individuals & body recomposition.
2. `comprehensive` (الرعاية الشاملة 🌟) — For chronic conditions (Diabetes, PCOS, Thyroid).
3. `intensive` (المتابعة المكثفة) — High-accountability habit transformation.
4. `vip` (النخبة VIP) — On-demand executive coordination.

### Decision
Decompose into **5 Atomic Services** bundled into **Composite Packages**:
- `SRV-TELE-CONSULT`: 30-min 1-on-1 video call (`service_type: 'online_nutrition_program'`, calendar-blocking).
- `SRV-DIET-PLAN-CUSTOM`: Custom meal plan & macros deliverable (`service_type: 'auxiliary'`, 0-min).
- `SRV-ASSESSMENT-AUDIT`: Form & progress review (`service_type: 'auxiliary'`, 0-min).
- `SRV-WHATSAPP-SUPPORT`: Continuous WhatsApp chat SLA (`service_type: 'auxiliary'`, 0-min).
- `SRV-SMART-GROCERY`: Shopping lists & recipe guides (`service_type: 'auxiliary'`, 0-min).

Physical in-clinic services (`new_visit`, `vip_visit`, `1st_revisit`, `2nd_revisit`, `inbody_scan`) and in-clinic packages (`PKG-CLINIC-1M`, `PKG-CLINIC-3M`) remain untouched in their own category.

---

## Decision 3: DocType `Patient Assessment` Schema Design

### Context
The Primary Assessment Survey (`evu5SnvQzaus` on Fillout) contains 40+ multi-step clinical questions (Personal Info, Family Health History, Personal Medical History, Food Preferences, Dietary Habits, Weight & Obesity History). Forms change often as clinical protocols evolve.

### Decision
Use a **Hybrid Core + Verbatim JSON Architecture**:
1. **Indexed Operational Fields**:
   - `name`: Form response ID (e.g. `ASM-2026-00001`).
   - `patient`: Link to `Patient` (`PAT-XXXXX`).
   - `assessment_name`: Survey title.
   - `submission_id`: Fillout submission ID (idempotency key to prevent double processing).
   - `status`: `Submitted` | `Reviewed` | `Archived`.
2. **Extracted Clinical Vitals**:
   - `weight_kg`, `height_cm`, `bmi`, `age`, `gender` mapped directly into ERPNext `Vital Signs` so doctors can see BMI curves without parsing raw form text.
3. **Verbatim Payload**:
   - `form_response_json`: Stores the complete, nested answer tree. UI renders clinical sections dynamically without requiring new database columns for each question.

---

## Decision 4: Dual-Write & Redundant Bookkeeping (Google Sheets)

### Context
The clinic needs 100% reliable bookkeeping so that even if ERPNext undergoes maintenance or network latency occurs, patient assessment responses are never lost and remain accessible offline.

### Decision
When the webhook hits `/api/webhooks/assessments`:
- **Branch A (Primary)**: Upsert into ERPNext `Patient Assessment` and `Vital Signs`.
- **Branch B (Fail-safe)**: Append the submission as a row in Google Sheets (`Assessments Archive`).
- If ERPNext is temporarily unavailable, Branch B succeeds, HTTP 200 is returned to Fillout, and a retry job is queued in Redis (`getAppointmentQueue()`) to complete Branch A when ERPNext recovers.

---

## Decision 5: Regional Payment Routing

### Context
Egypt has distinct instant payment infrastructures that differ from Stripe's international processing:
- **Egypt (`eg`)**:
  - Remote/Online: InstaPay (`@instapay` handle / QR) and Vodafone Cash (`010...`) with receipt upload.
  - In-Clinic: Cash in reception drawer (`1110`) and Banque Misr POS terminal (`1220`).
- **Gulf & Global (`sa`, `ae`, `kw`, `global`)**:
  - Remote/Online: Stripe (Credit Cards, Mada, Apple Pay, Google Pay) and PayPal clearing into `1250 - Stripe Clearing Account`.
