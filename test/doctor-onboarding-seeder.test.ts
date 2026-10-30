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

  it('should generate valid service unit payload and export ensure_service_unit', () => {
    const { execSync } = require('child_process');
    const pyCmd = `python -c "import sys; sys.path.append('erpnext_hms_seeders'); from seed_doctor_onboarding import build_service_unit_payload; p = build_service_unit_payload({'name': 'Clinic Room 1 - Clinical Nutrition', 'service_unit_type': 'Consulting Room', 'company': 'Nutrishift'}); print(p['healthcare_service_unit_name'])"`;
    const res = execSync(pyCmd, { encoding: 'utf-8' }).trim();
    expect(res).toBe('Clinic Room 1 - Clinical Nutrition');
  });

  it('should generate valid user and practitioner payloads with Physician role and 500 fee', () => {
    const { execSync } = require('child_process');
    const pyCmd = `python -c "import sys; sys.path.append('erpnext_hms_seeders'); from seed_doctor_onboarding import build_doctor_user_payload, build_practitioner_payload; u = build_doctor_user_payload({'email': 'dr.nada@test.com', 'first_name': 'Nada', 'last_name': 'Ahmed'}); p = build_practitioner_payload({'first_name': 'Nada', 'last_name': 'Ahmed', 'name': 'Dr. Nada Ahmed', 'department': 'Clinical Nutrition', 'fee': 500, 'charge_item': 'new_visit'}, 'dr.nada@test.com'); print(u['roles'][0]['role'] + '|' + str(p['op_consulting_charge']) + '|' + p['op_consulting_charge_item'])"`;
    const res = execSync(pyCmd, { encoding: 'utf-8' }).trim();
    expect(res).toBe('Physician|500.0|new_visit');
  });

  it('should generate valid practitioner schedule payload with 30m slots and days', () => {
    const { execSync } = require('child_process');
    const pyCmd = `python -c "import sys; sys.path.append('erpnext_hms_seeders'); from seed_doctor_onboarding import build_schedule_payload; s = build_schedule_payload({'schedule_name': 'Test Schedule', 'slot_duration': 30, 'from_time': '10:00:00', 'to_time': '18:00:00', 'days': ['Saturday', 'Sunday']}, 'Room 1'); print(str(len(s['time_slots'])) + '|' + s['time_slots'][0]['day'] + '|' + str(s['time_slots'][0]['duration']))"`;
    const res = execSync(pyCmd, { encoding: 'utf-8' }).trim();
    expect(res).toBe('2|Saturday|30');
  });

  it('should generate valid customer and patient payloads linked to practitioner', () => {
    const { execSync } = require('child_process');
    const pyCmd = `python -c "import sys; sys.path.append('erpnext_hms_seeders'); from seed_doctor_onboarding import build_customer_payload, build_patient_payload; c = build_customer_payload({'name': 'Mariam Hassan', 'email': 'mariam@test.com', 'mobile': '+201099887766'}); p = build_patient_payload({'name': 'Mariam Hassan', 'email': 'mariam@test.com', 'mobile': '+201099887766', 'sex': 'Female', 'dob': '1998-05-14'}, 'CUST-001', 'HPRAC-001'); print(c['customer_name'] + '|' + p['patient_name'] + '|' + p['primary_healthcare_practitioner'] + '|' + p['sex'])"`;
    const res = execSync(pyCmd, { encoding: 'utf-8' }).trim();
    expect(res).toBe('Mariam Hassan|Mariam Hassan|HPRAC-001|Female');
  });

  it('should safely merge new practitioner into nutrishift_clinic_defaults preserving existing ones', () => {
    const { execSync } = require('child_process');
    const pyCmd = `python -c "import sys, json; sys.path.append('erpnext_hms_seeders'); from seed_doctor_onboarding import merge_portal_defaults; base = json.dumps({'activePractitioners': [{'id': 'dr-mahmoud', 'name': 'Mahmoud', 'specialty': 'Consultant', 'active': True}]}); updated = merge_portal_defaults(base, {'id': 'dr-nada-ahmed', 'name': 'Dr. Nada Ahmed', 'specialty': 'Clinical Nutrition', 'active': True}); print(str(len(updated['activePractitioners'])) + '|' + updated['activePractitioners'][0]['id'] + '|' + updated['activePractitioners'][1]['id'])"`;
    const res = execSync(pyCmd, { encoding: 'utf-8' }).trim();
    expect(res).toBe('2|dr-nada-ahmed|dr-mahmoud');
  });

  it('should parse CLI arguments and override default template values', () => {
    const { execSync } = require('child_process');
    const pyCmd = `python -c "import sys; sys.path.append('erpnext_hms_seeders'); from seed_doctor_onboarding import parse_args, resolve_config; args = parse_args(['--name', 'Dr. Custom', '--fee', '750', '--dry-run']); cfg = resolve_config(args); print(cfg['doctor']['name'] + '|' + str(cfg['doctor']['fee']) + '|' + str(args.dry_run))"`;
    const res = execSync(pyCmd, { encoding: 'utf-8' }).trim();
    expect(res).toBe('Dr. Custom|750.0|True');
  });

  it('should derive portal_preset id slug dynamically when custom name is passed', () => {
    const { execSync } = require('child_process');
    const pyCmd = `python -c "import sys; sys.path.append('erpnext_hms_seeders'); from seed_doctor_onboarding import parse_args, resolve_config; args = parse_args(['--name', 'Dr. Tarek Omar']); cfg = resolve_config(args); print(cfg['portal_preset']['id'] + '|' + cfg['portal_preset']['name'])"`;
    const res = execSync(pyCmd, { encoding: 'utf-8' }).trim();
    expect(res).toBe('dr-tarek-omar|Dr. Tarek Omar');
  });

  it('should include maximum_appointments: 0 in each schedule time slot to satisfy frappe validation', () => {
    const { execSync } = require('child_process');
    const pyCmd = `python -c "import sys; sys.path.append('erpnext_hms_seeders'); from seed_doctor_onboarding import build_schedule_payload; s = build_schedule_payload({'schedule_name': 'Test'}); print(str(s['time_slots'][0].get('maximum_appointments')))"`;
    const res = execSync(pyCmd, { encoding: 'utf-8' }).trim();
    expect(res).toBe('0');
  });
});
