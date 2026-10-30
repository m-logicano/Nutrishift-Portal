# Doctor & Clinic Operations Onboarding Seeder Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a robust, parameterized CLI onboarding tool and JSON schema to provision Dr. Nada Ahmed (Clinical Nutrition) and future doctors into ERPNext Healthcare with active weekly schedules, consultation rooms, consultation pricing, a fresh sample patient, and portal preselection defaults.

**Architecture:** A zero-dependency Python CLI tool (`erpnext_hms_seeders/seed_doctor_onboarding.py`) utilizing Python standard library (`urllib`, `argparse`, `json`, `ssl`) that communicates directly with ERPNext (`https://erpn.nutri-shift.com`) REST API using credentials from `.env.local`. It accepts CLI overrides or a JSON configuration template, verifies and creates records idempotently, and synchronizes the portal preselection preset in `nutrishift_clinic_defaults`.

**Tech Stack:** Python 3 (standard library), Frappe / ERPNext Healthcare REST API, JSON, TypeScript / Vitest (test suite integration).

**Spec:** [`docs/superpowers/specs/2026-10-30-doctor-onboarding-seeder-design.md`](file:///c:/wamp64/www/Nutrishift-Portal/docs/superpowers/specs/2026-10-30-doctor-onboarding-seeder-design.md)

---

## Global Constraints

- Must have zero external Python dependencies (pure standard library: `urllib.request`, `json`, `argparse`, `ssl`, `os`, `sys`).
- Must read authentication credentials (`ERPNEXT_URL`, `ERPNEXT_ADMIN_API_KEY`, `ERPNEXT_ADMIN_API_SECRET`) from `.env.local`.
- Must be 100% idempotent: safe to run multiple times without creating duplicate records or throwing 409 conflict errors.
- Never hardcode doctor names or IDs inside business logic; derive all data from CLI arguments or the JSON config template.
- Do not seed historical appointments or fake vital signs charts; only 1 fresh clean sample patient ready for active booking testing.
- Assign the Frappe role `Physician` to the doctor user with `send_welcome_email: 0`.

---

## Review Focus

1. **Duplicate Document Creation on Re-run**: Running the seeder twice must detect existing Service Units, Users, Practitioners, Schedules, and Patients without failing or duplicating.
2. **Missing Consultation Master Item**: If `new_visit` item is unexpectedly missing, the seeder must report an informative warning rather than a generic 500 error.
3. **Child Table Structure for Schedules**: ERPNext `Practitioner Schedule` child table `time_table` requires specific day names (`Saturday`, `Sunday`, etc.) and valid time formats (`HH:mm:ss`).
4. **Portal Defaults Note Corruption**: Updating `nutrishift_clinic_defaults` Note must preserve all existing configuration keys, merging Dr. Nada into `activePractitioners` without corrupting JSON content.
5. **CLI Flag Override Precedence**: CLI flags (e.g. `--fee 600`) must strictly take precedence over the values defined in the JSON configuration template.

---

## File Structure

- **Create**: `erpnext_hms_seeders/data/doctor_onboarding_template.json`: Master JSON configuration template for Dr. Nada Ahmed and fresh test patient.
- **Create**: `erpnext_hms_seeders/seed_doctor_onboarding.py`: Reusable CLI utility and API provisioning engine.
- **Create**: `test/doctor-onboarding-seeder.test.ts`: Automated tests validating JSON schema integrity, argument overrides, and portal synchronization structures.
- **Modify**: `erpnext_hms_seeders/README.md`: Documentation and execution examples for the onboarding seeder.

---

### Task 1: Onboarding Configuration Template & Test Verification

**Files:**
- Create: `erpnext_hms_seeders/data/doctor_onboarding_template.json`
- Create: `test/doctor-onboarding-seeder.test.ts`

**Interfaces:**
- Produces: `doctor_onboarding_template.json` containing `doctor`, `service_unit`, `schedule`, `patient`, and `portal_preset` objects.

- [ ] **Step 1: Write the failing test for configuration template structure**

Create `test/doctor-onboarding-seeder.test.ts` verifying that `doctor_onboarding_template.json` exists, is valid JSON, and adheres to required schema fields:
```typescript
import { describe, it, expect } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';

describe('Doctor Onboarding Template Schema', () => {
  it('should have valid doctor, service_unit, schedule, and patient configurations', () => {
    const templatePath = path.resolve(process.cwd(), 'erpnext_hms_seeders/data/doctor_onboarding_template.json');
    expect(fs.existsSync(templatePath)).toBe(true);
    const data = JSON.parse(fs.readFileSync(templatePath, 'utf-8'));
    
    expect(data.doctor.name).toBe('Dr. Nada Ahmed');
    expect(data.doctor.department).toBe('Clinical Nutrition');
    expect(data.doctor.fee).toBe(500);
    expect(data.service_unit.name).toContain('Clinical Nutrition');
    expect(data.schedule.slot_duration).toBe(30);
    expect(data.schedule.days).toContain('Saturday');
    expect(data.patient.name).toBe('Mariam Hassan');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm test test/doctor-onboarding-seeder.test.ts`  
Expected: FAIL (`doctor_onboarding_template.json` does not exist).

- [ ] **Step 3: Create `erpnext_hms_seeders/data/doctor_onboarding_template.json`**

Populate with complete template:
```json
{
  "doctor": {
    "first_name": "Nada",
    "last_name": "Ahmed",
    "name": "Dr. Nada Ahmed",
    "email": "dr.nada.ahmed@nutri-shift.com",
    "mobile": "+201000000001",
    "department": "Clinical Nutrition",
    "designation": "Clinical Nutritionist & Dietitian",
    "qualification": "MSc Clinical Nutrition, Certified Clinical Dietitian",
    "fee": 500,
    "followup_fee": 300,
    "charge_item": "new_visit"
  },
  "service_unit": {
    "name": "Clinic Room 1 - Clinical Nutrition",
    "service_unit_type": "Consulting Room",
    "company": "Nutrishift"
  },
  "schedule": {
    "schedule_name": "Dr. Nada Ahmed - Clinical Nutrition Schedule",
    "slot_duration": 30,
    "from_time": "10:00:00",
    "to_time": "18:00:00",
    "days": ["Saturday", "Sunday", "Monday", "Tuesday", "Wednesday", "Thursday"]
  },
  "patient": {
    "name": "Mariam Hassan",
    "email": "mariam.hassan.test@nutri-shift.com",
    "mobile": "+201099887766",
    "sex": "Female",
    "dob": "1998-05-14",
    "customer_group": "Commercial",
    "territory": "All Territories"
  },
  "portal_preset": {
    "id": "dr-nada-ahmed",
    "name": "د. ندى أحمد",
    "specialty": "أخصائي التغذية العلاجية والسمنة",
    "active": true
  }
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm test test/doctor-onboarding-seeder.test.ts`  
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add erpnext_hms_seeders/data/doctor_onboarding_template.json test/doctor-onboarding-seeder.test.ts
git commit -m "feat(seeders): add doctor onboarding configuration template and schema test"
```

---

### Task 2: Service Unit Provisioning Engine

**Files:**
- Create: `erpnext_hms_seeders/seed_doctor_onboarding.py`

**Interfaces:**
- Produces: `ensure_service_unit(client: ERPClient, config: dict, dry_run: bool) -> str`

- [ ] **Step 1: Write unit test in `test/doctor-onboarding-seeder.test.ts` for Service Unit payload builder**

Add test asserting that `build_service_unit_payload(config)` generates valid ERPNext `Healthcare Service Unit` fields with fallback handling for `service_unit_type`.

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm test test/doctor-onboarding-seeder.test.ts`  
Expected: FAIL (module/function not found).

- [ ] **Step 3: Implement `ERPClient` and `ensure_service_unit` in `seed_doctor_onboarding.py`**

- Initialize `ERPClient` reading `.env.local` credentials with urllib and SSL context.
- Query existing `Healthcare Service Unit` by name or `healthcare_service_unit_name`.
- If missing, check available `Healthcare Service Unit Type` (or create if needed).
- Post new `Healthcare Service Unit` linked to `company: "Nutrishift"`.
- Support `--dry-run` to log proposed creation without mutating the remote database.

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm test test/doctor-onboarding-seeder.test.ts`  
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add erpnext_hms_seeders/seed_doctor_onboarding.py test/doctor-onboarding-seeder.test.ts
git commit -m "feat(seeders): implement service unit provisioning engine in onboarding script"
```

---

### Task 3: Doctor User & Healthcare Practitioner Provisioning

**Files:**
- Modify: `erpnext_hms_seeders/seed_doctor_onboarding.py`
- Modify: `test/doctor-onboarding-seeder.test.ts`

**Interfaces:**
- Produces: `ensure_doctor(client: ERPClient, config: dict, dry_run: bool) -> dict`

- [ ] **Step 1: Write test for Doctor & User payload generation**

Test that user payload has `roles: [{'role': 'Physician'}]`, `send_welcome_email: 0`, and practitioner has `op_consulting_charge: 500.0`, `op_consulting_charge_item: 'new_visit'`, and department linked.

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm test test/doctor-onboarding-seeder.test.ts`  
Expected: FAIL.

- [ ] **Step 3: Implement `ensure_doctor` in `seed_doctor_onboarding.py`**

- Check if `User` (`dr.nada.ahmed@nutri-shift.com`) exists; if not, create User with role `Physician`, `first_name`, and initial password `Doctor@123456`.
- Verify `Medical Department` (`Clinical Nutrition`) exists.
- Check if `Healthcare Practitioner` exists with email or name.
- If not, create `Healthcare Practitioner` with `first_name`, `last_name`, `practitioner_name`, `department`, `mobile_phone`, `op_consulting_charge: 500.0`, `op_consulting_charge_item: "new_visit"`, and `user_id`.

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm test test/doctor-onboarding-seeder.test.ts`  
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add erpnext_hms_seeders/seed_doctor_onboarding.py test/doctor-onboarding-seeder.test.ts
git commit -m "feat(seeders): implement doctor user and healthcare practitioner provisioning"
```

---

### Task 4: Practitioner Schedule & Service Unit Slot Provisioning

**Files:**
- Modify: `erpnext_hms_seeders/seed_doctor_onboarding.py`
- Modify: `test/doctor-onboarding-seeder.test.ts`

**Interfaces:**
- Produces: `ensure_schedule(client: ERPClient, practitioner_id: str, service_unit_id: str, config: dict, dry_run: bool) -> str`

- [ ] **Step 1: Write test for Schedule payload & child table mapping**

Assert that time table slots are generated with 30-minute duration and proper days of week (`Saturday` through `Thursday`) linked to the service unit.

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm test test/doctor-onboarding-seeder.test.ts`  
Expected: FAIL.

- [ ] **Step 3: Implement `ensure_schedule` in `seed_doctor_onboarding.py`**

- Check if `Practitioner Schedule` exists by name.
- If not, create `Practitioner Schedule` with `slot_duration` (30 min) and `time_table` child records:
  ```python
  [
    {
      "day": d,
      "from_time": config["from_time"],
      "to_time": config["to_time"],
      "service_unit": service_unit_id
    } for d in config["days"]
  ]
  ```
- Update `Healthcare Practitioner` record to link this schedule in `practitioner_schedules` child table if not already linked.

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm test test/doctor-onboarding-seeder.test.ts`  
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add erpnext_hms_seeders/seed_doctor_onboarding.py test/doctor-onboarding-seeder.test.ts
git commit -m "feat(seeders): implement practitioner schedule and service unit slot linking"
```

---

### Task 5: Fresh Operational Sample Patient Provisioning

**Files:**
- Modify: `erpnext_hms_seeders/seed_doctor_onboarding.py`
- Modify: `test/doctor-onboarding-seeder.test.ts`

**Interfaces:**
- Produces: `ensure_sample_patient(client: ERPClient, practitioner_id: str, config: dict, dry_run: bool) -> dict`

- [ ] **Step 1: Write test for Sample Patient creation payload**

Test that patient payload maps to `Customer` and `Patient`, setting `primary_healthcare_practitioner`, `sex: "Female"`, `status: "Active"`, and clean state.

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm test test/doctor-onboarding-seeder.test.ts`  
Expected: FAIL.

- [ ] **Step 3: Implement `ensure_sample_patient` in `seed_doctor_onboarding.py`**

- Check if `Customer` exists for `Mariam Hassan` / email `mariam.hassan.test@nutri-shift.com`. If not, create Customer (`Individual`, `Commercial`).
- Check if `Patient` exists linked to Customer. If not, create `Patient` with `first_name`, `sex`, `dob`, `mobile`, `email`, and `primary_healthcare_practitioner: practitioner_id`.
- Ensure NO appointments or encounter records are created (clean testing state).

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm test test/doctor-onboarding-seeder.test.ts`  
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add erpnext_hms_seeders/seed_doctor_onboarding.py test/doctor-onboarding-seeder.test.ts
git commit -m "feat(seeders): implement fresh sample patient provisioning"
```

---

### Task 6: Portal Preset & Preselection Synchronization (`nutrishift_clinic_defaults`)

**Files:**
- Modify: `erpnext_hms_seeders/seed_doctor_onboarding.py`
- Modify: `test/doctor-onboarding-seeder.test.ts`

**Interfaces:**
- Produces: `sync_portal_defaults(client: ERPClient, practitioner_info: dict, preset_config: dict, dry_run: bool) -> dict`

- [ ] **Step 1: Write test for Portal Defaults Note merging logic**

Assert that merging a new practitioner into an existing `nutrishift_clinic_defaults` JSON preserves other practitioners, avoids duplicates, and sets the new doctor as the preselected default.

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm test test/doctor-onboarding-seeder.test.ts`  
Expected: FAIL.

- [ ] **Step 3: Implement `sync_portal_defaults` in `seed_doctor_onboarding.py`**

- Fetch existing `Note` record titled `nutrishift_clinic_defaults`.
- Parse existing JSON content safely (or initialize default structure).
- Append Dr. Nada Ahmed to `activePractitioners` if not already present.
- Save updated Note content back to ERPNext.

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm test test/doctor-onboarding-seeder.test.ts`  
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add erpnext_hms_seeders/seed_doctor_onboarding.py test/doctor-onboarding-seeder.test.ts
git commit -m "feat(seeders): implement portal defaults and preselection preset synchronization"
```

---

### Task 7: CLI Orchestration, Dry-Run Verification & Documentation

**Files:**
- Modify: `erpnext_hms_seeders/seed_doctor_onboarding.py`
- Modify: `erpnext_hms_seeders/README.md`
- Modify: `test/doctor-onboarding-seeder.test.ts`

**Interfaces:**
- Produces: Full CLI interface with `--name`, `--dept`, `--email`, `--fee`, `--followup-fee`, `--duration`, `--config`, and `--dry-run`.

- [ ] **Step 1: Write CLI argument parsing test**

Assert CLI correctly overrides configuration template values when flags are passed.

- [ ] **Step 2: Implement `parse_args()` and `main()` in `seed_doctor_onboarding.py`**

- Wire all steps into a cohesive execution flow with clean terminal output formatting and summary table.
- Implement `--dry-run` flag verifying connectivity without remote mutations.

- [ ] **Step 3: Update `erpnext_hms_seeders/README.md`**

Add documentation on how to run `seed_doctor_onboarding.py` with CLI flags and JSON config templates.

- [ ] **Step 4: Run full test suite and execute `--dry-run`**

Run: `pnpm test test/doctor-onboarding-seeder.test.ts`  
Run: `python erpnext_hms_seeders/seed_doctor_onboarding.py --dry-run`  
Expected: Clean pass with detailed preview of records to be created.

- [ ] **Step 5: Commit**

```bash
git add erpnext_hms_seeders/seed_doctor_onboarding.py erpnext_hms_seeders/README.md test/doctor-onboarding-seeder.test.ts
git commit -m "feat(seeders): finalize doctor onboarding CLI runner and documentation"
```
