import { describe, it, expect } from 'vitest';
import {
  normalizePractitionerSlug,
  resolvePractitionerFromStaff,
  resolveStaffFromPractitioner,
  isClinicalPractitioner,
} from '../practitioner-staff-mapper';

describe('practitioner-staff-mapper', () => {
  it('normalizes practitioner slugs correctly', () => {
    expect(normalizePractitionerSlug('Dr. Mahmoud Mostafa')).toBe('mahmoudmostafa');
    expect(normalizePractitionerSlug('dr-mahmoud-mostafa')).toBe('mahmoudmostafa');
    expect(normalizePractitionerSlug('Doctor Nada Ahmed')).toBe('nadaahmed');
    expect(normalizePractitionerSlug('Mahmoud Mostafa')).toBe('mahmoudmostafa');
    expect(normalizePractitionerSlug('')).toBe('');
  });

  it('resolves canonical ERPNext practitioner from staff email', () => {
    expect(resolvePractitionerFromStaff('admin@nutri-shift.com')).toBe('Mahmoud Mostafa');
    expect(resolvePractitionerFromStaff('ADMIN@NUTRI-SHIFT.COM')).toBe('Mahmoud Mostafa');
    expect(resolvePractitionerFromStaff('dr.nada@nutri-shift.com')).toBe('Dr. Nada Ahmed');
    expect(resolvePractitionerFromStaff('reception@nutri-shift.com')).toBeNull();
    expect(resolvePractitionerFromStaff('unknown@example.com')).toBeNull();
  });

  it('resolves staff user email from practitioner ID or slug', () => {
    expect(resolveStaffFromPractitioner('Mahmoud Mostafa')).toBe('admin@nutri-shift.com');
    expect(resolveStaffFromPractitioner('dr-mahmoud-mostafa')).toBe('admin@nutri-shift.com');
    expect(resolveStaffFromPractitioner('Dr. Nada Ahmed')).toBe('dr.nada@nutri-shift.com');
    expect(resolveStaffFromPractitioner('dr-nada-ahmed')).toBe('dr.nada@nutri-shift.com');
    expect(resolveStaffFromPractitioner('Unknown Practitioner')).toBeNull();
  });

  it('correctly identifies clinical practitioners', () => {
    expect(isClinicalPractitioner('admin@nutri-shift.com')).toBe(true);
    expect(isClinicalPractitioner('dr.nada@nutri-shift.com')).toBe(true);
    expect(isClinicalPractitioner('reception@nutri-shift.com')).toBe(false);
    expect(isClinicalPractitioner('nurse@nutri-shift.com')).toBe(false);
  });
});
