import { describe, it, expect } from 'vitest';
import {
  ERPNEXT_VERIFIED_FIELDS,
  UNPROVISIONED_ERPNEXT_QUERY_FIELDS,
  buildErpNextListQuery,
  isOnlineAppointmentRecord,
  parseNoteMetadata,
  toPositiveInt,
  toPositiveNumber,
} from '../erpnext-care.schema';

describe('ERPNext Care Query Schema Guard', () => {
  it('never includes unprovisioned custom fields in ERPNEXT_VERIFIED_FIELDS', () => {
    const forbiddenSet = new Set<string>(UNPROVISIONED_ERPNEXT_QUERY_FIELDS);
    for (const [key, fieldList] of Object.entries(ERPNEXT_VERIFIED_FIELDS)) {
      for (const field of fieldList) {
        expect(forbiddenSet.has(field), `${key} unexpectedly includes ${field}`).toBe(false);
      }
    }
    expect(ERPNEXT_VERIFIED_FIELDS.patientAssessment).not.toContain('status');
  });

  it('builds encoded resource list query URLs strictly from allowlisted fields', () => {
    const endpoint = buildErpNextListQuery('Patient Appointment', {
      fields: ERPNEXT_VERIFIED_FIELDS.patientAppointment,
      filters: [['appointment_date', '=', '2026-11-11']],
      orderBy: 'appointment_date desc',
      limit: 100,
    });
    const decoded = decodeURIComponent(endpoint);
    expect(decoded.startsWith('/api/resource/Patient Appointment?')).toBe(true);
    expect(decoded).toContain('"add_video_conferencing"');
    expect(decoded).toContain('"google_meet_link"');
    expect(decoded).not.toContain('"custom_modality"');
  });

  it('detects online modality and extracts meeting links from standard fields and Arabic booking notes', () => {
    expect(isOnlineAppointmentRecord({ add_video_conferencing: 1 })).toBe(true);
    expect(isOnlineAppointmentRecord({ google_meet_link: 'https://meet.google.com/xyz-123' })).toBe(true);
    expect(
      isOnlineAppointmentRecord({
        add_video_conferencing: 0,
        notes: 'مراجعة أسبوعية | جلسة أونلاين | رابط الجلسة: https://meet.google.com/abc-defg-hij',
      })
    ).toBe(true);
    expect(isOnlineAppointmentRecord({ add_video_conferencing: 0, appointment_type: 'Nutrition Consultation' })).toBe(
      false
    );

    const parsed = parseNoteMetadata(
      'مراجعة أسبوعية | جلسة أونلاين | رابط الجلسة: https://meet.google.com/abc-defg-hij'
    );
    expect(parsed.noteModality).toBe('online-care');
    expect(parsed.noteMeetingLink).toBe('https://meet.google.com/abc-defg-hij');
  });

  it('coerces string blood pressure values and excludes 0/0.0 anthropometric placeholders', () => {
    expect(toPositiveInt('125')).toBe(125);
    expect(toPositiveInt('')).toBeNull();
    expect(toPositiveNumber(0)).toBeNull();
    expect(toPositiveNumber('0.0')).toBeNull();
    expect(toPositiveNumber(74.5)).toBe(74.5);
  });
});
