# Design Document: Doctor & Clinic Operations Onboarding Seeder CLI

- **Date**: 2026-10-30
- **Status**: Proposed
- **Author**: Antigravity Pair Programming
- **Target Platform**: ERPNext Healthcare (Marley HMS) REST API (`https://erpn.nutri-shift.com`) & Nutrishift-Portal BFF

---

## 1. Intent & The Why

To make the Nutrishift Healthcare portal and clinic scheduling fully functional, newly onboarded medical centers or doctors require a comprehensive baseline of operational records. Currently, the master clinical registries (departments, service visit types, lab/radiology templates, and 343 ICD-10 diagnoses) are seeded in ERPNext, but `Healthcare Practitioner`, `Practitioner Schedule`, `Healthcare Service Unit` (clinic rooms), and operational test records are completely empty.

The objective is to provide a clean, idempotent, parameterized CLI onboarding tool (`seed_doctor_onboarding.py`) backed by an extensible JSON schema. This provisions a fresh, ready-to-test clinic setup for **Dr. Nada Ahmed** (Clinical Nutrition) and provides an automated pathway to onboard any future doctor or specialty without manual UI data entry.

---

## 2. Goals, Non-Goals & Anti-Goals

### Goals
- **Automated Practitioner Provisioning**: Create the Doctor User, Employee, and `Healthcare Practitioner` record in ERPNext linked to the "Clinical Nutrition" department.
- **Physical/Virtual Clinic Service Unit**: Provision `Healthcare Service Unit` (e.g., `Clinic Room 1 - Clinical Nutrition`) linked to company `Nutrishift`.
- **Active Operational Schedule**: Create `Practitioner Schedule` with configurable slot duration (default: 30 minutes), operating hours (Saturday–Thursday, 10:00 to 18:00), and link it to the practitioner.
- **Consultation Fee & Item Pricing**: Configure consultation rates (500 EGP standard / 300 EGP follow-up) linked to existing `Item` master and `Standard Selling` price list.
- **1 Fresh Sample Patient**: Provision exactly 1 clean test patient profile (`Mariam Hassan`, Customer + Patient doc) ready for booking tests, with zero historical appointments/encounters.
- **Reusable CLI & JSON Configuration**: Provide CLI arguments (`--name`, `--dept`, `--fee`, `--config`) with default preset for Dr. Nada Ahmed and full customization via JSON.
- **Zero-Dependency Idempotency**: Standalone Python script using standard library (`urllib`, `argparse`, `json`, `ssl`) that safely checks before inserting, avoiding duplicate records on re-run.

### Non-Goals
- **No Historical Clutter**: Do not seed past appointments, fake historical vital signs charts, or completed encounter consultations. The user explicitly requested a clean slate for fresh manual and automated testing.
- **No Microservice Sync**: Keep ERPNext as the single source of truth; no local database migrations or external cache stores are required.
- **No Direct MySQL/Bench Access Required**: Must execute seamlessly through the Frappe REST API using credentials from `.env.local`.

### Anti-Goals
- **No Hardcoded Scripting**: Avoid hardcoded doctor names or IDs inside business logic; all values must derive from CLI arguments or the JSON config schema.
- **No Destructive Overwriting**: Running the seeder must not overwrite existing patients, company settings, or doctor profiles if they already exist.

---

## 3. Approaches Considered & Tradeoff Analysis

| Approach | Description | Pros | Cons | Decision |
|---|---|---|---|---|
| **Approach 1: Static Hardcoded Script** | Single python file with hardcoded doctor & patient data. | Simple to write in 15 minutes. | Cannot be reused for subsequent doctors or clinic branches without manual code modification. | Rejected |
| **Approach 2: Frappe Bench App Command** | Python script run inside the Frappe bench server terminal (`bench execute`). | Native Frappe ORM access. | Requires SSH access to the remote server; not executable from the local Next.js portal workspace. | Rejected |
| **Approach 3: Parameterized CLI & JSON Configuration (Selected)** | Standalone CLI script reading `.env.local`, accepting CLI flags or a JSON configuration file, with built-in presets for Dr. Nada Ahmed. | Flexible, reusable for future doctors, 100% idempotent, runs directly from developer workspace via REST API. | Requires schema parsing and validation. | **Accepted** |

---

## 4. Architecture & Execution Pipeline

```mermaid
flowchart TD
    CLI["CLI / JSON Config<br/>(defaults: Dr. Nada Ahmed, 500 EGP)"] --> Auth["Auth & Preflight Check<br/>(.env.local ERPNext REST API)"]
    Auth --> Step1["1. Healthcare Service Unit<br/>(Clinic Room 1 - Clinical Nutrition)"]
    Step1 --> Step2["2. Doctor User & Practitioner<br/>(Dr. Nada Ahmed - Clinical Nutrition)"]
    Step2 --> Step3["3. Practitioner Schedule<br/>(Sat-Thu, 10:00-18:00, 30m slots)"]
    Step3 --> Step4["4. Consultation Pricing Setup<br/>(Standard Selling: 500 / 300 EGP)"]
    Step4 --> Step5["5. Fresh Sample Patient<br/>(Mariam Hassan - Ready for testing)"]
    Step5 --> Summary["Output Summary & Test Verification<br/>(IDs & Portal Booking Readiness)"]
```

### Detailed Provisioning Steps:

1. **Healthcare Service Unit (`Healthcare Service Unit`)**:
   - `healthcare_service_unit_name`: `"Clinic Room 1 - Clinical Nutrition"`
   - `service_unit_type`: `"Consulting Room"` or default available type
   - `company`: `"Nutrishift"`
   - `is_group`: `0`

2. **Healthcare Practitioner (`Healthcare Practitioner`) & User**:
   - `first_name`: `"Nada"`
   - `last_name`: `"Ahmed"`
   - `practitioner_name`: `"Dr. Nada Ahmed"`
   - `department`: `"Clinical Nutrition"`
   - `status`: `"Active"`
   - `mobile_phone`: `"+201000000001"`
   - `op_consulting_charge`: `500.0`
   - `op_consulting_charge_item`: `"new_visit"` (mapped to existing consultation master item)
   - Linked to Frappe `User` (`dr.nada.ahmed@nutri-shift.com`) with role `Physician` (Frappe Healthcare physician role recognized by portal auth), initial test password `Doctor@123456`, and `send_welcome_email: 0`.
   - `Employee` link: optional in ERPNext and omitted by default to avoid artificial HR payroll records.

3. **Practitioner Schedule (`Practitioner Schedule`)**:
   - `schedule_name`: `"Dr. Nada Ahmed - Clinical Nutrition Schedule"`
   - `slot_duration`: `30`
   - Child table `time_table`:
     - Days: `Saturday`, `Sunday`, `Monday`, `Tuesday`, `Wednesday`, `Thursday`
     - `from_time`: `"10:00:00"`, `to_time`: `"18:00:00"`
     - `service_unit`: `"Clinic Room 1 - Clinical Nutrition"`
   - Linked to practitioner in child table `practitioner_schedules`.

4. **Consultation Pricing & Fee Structure**:
   - `op_consulting_charge`: 500 EGP set directly on `Healthcare Practitioner`.
   - `op_consulting_charge_item`: linked to `new_visit` item.
   - Follow-up item `1st_revisit`: available globally in `Standard Selling` price list.

5. **Fresh Operational Sample Patient (`Customer` & `Patient`)**:
   - `patient_name`: `"Mariam Hassan"`
   - `email`: `"mariam.hassan.test@nutri-shift.com"`
   - `mobile`: `"+201099887766"`
   - `sex`: `"Female"`
   - `dob`: `"1998-05-14"`
   - `primary_healthcare_practitioner`: Linked to `Dr. Nada Ahmed`
   - `status`: `"Active"`
   - Clean state: 0 appointments, 0 vital records, 0 invoices (ready for test-drive).

6. **Portal Preset & Preselection Synchronization (`nutrishift_clinic_defaults`)**:
   - `Healthcare Practitioner` in ERPNext is the authoritative registry of all doctors across the clinic, ensuring any active doctor can be searched and selected.
   - `nutrishift_clinic_defaults` (stored in ERPNext Note) acts as the clinic-wide operational preset (providing the default preselected doctor, default duration, and fee presets).
   - The onboarding seeder registers Dr. Nada Ahmed into `activePractitioners` and sets her as the default preselected practitioner for fresh booking flows, while keeping existing doctors intact so users and receptionists can freely search and book with any doctor.

---

## 5. File Layout & Deliverables

1. `erpnext_hms_seeders/seed_doctor_onboarding.py`:
   - Standalone CLI runner with flags `--name`, `--dept`, `--email`, `--fee`, `--followup-fee`, `--duration`, `--config`, and `--dry-run`.
2. `erpnext_hms_seeders/data/doctor_onboarding_template.json`:
   - Default configuration file containing the full spec for Dr. Nada Ahmed and the testing patient.
3. `erpnext_hms_seeders/README.md`:
   - Updated documentation with CLI usage examples and instructions.

---

## 6. What Is Left to the Builder
- Precise field mapping inspection against the live ERPNext instance child tables (e.g. `practitioner_schedules` child table fieldnames in `Healthcare Practitioner`).
- Handling fallback if a specific `service_unit_type` is not predefined in ERPNext.
- Graceful handling of existing Price List item rates without throwing 409 conflict errors.
