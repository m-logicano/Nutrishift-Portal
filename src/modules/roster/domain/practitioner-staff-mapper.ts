/**
 * Canonical Practitioner & Staff Mapping Engine
 * Location: src/modules/roster/domain/practitioner-staff-mapper.ts
 *
 * Provides bidirectional resolution between Portal staff accounts (emails/userIds)
 * and ERPNext Healthcare Practitioner documents.
 */

export interface PractitionerStaffLink {
  userId: string;
  email: string;
  practitionerName: string; // ERPNext Healthcare Practitioner doc name
  fullNameAr: string;
  isDoctor: boolean;
}

export const CANONICAL_STAFF_PRACTITIONERS: PractitionerStaffLink[] = [
  {
    userId: 'admin@nutri-shift.com',
    email: 'admin@nutri-shift.com',
    practitionerName: 'Mahmoud Mostafa',
    fullNameAr: 'د. محمود مصطفى',
    isDoctor: true,
  },
  {
    userId: 'dr.nada@nutri-shift.com',
    email: 'dr.nada@nutri-shift.com',
    practitionerName: 'Dr. Nada Ahmed',
    fullNameAr: 'د. ندى أحمد',
    isDoctor: true,
  },
];

/**
 * Normalizes a practitioner ID, slug, or name for consistent string matching.
 * Matches logic from `src/modules/appointments/infrastructure/practitioner.repo.ts`.
 */
export function normalizePractitionerSlug(id: string): string {
  if (!id) return '';
  return id
    .toLowerCase()
    .replace(/^(doctor|doc|dr)[\s._-]*/i, '')
    .replace(/[^a-z0-9]/g, '');
}

/**
 * Resolves the canonical ERPNext Healthcare Practitioner name from a staff user's email or ID.
 * Returns null if the staff member is not a clinical practitioner.
 */
export function resolvePractitionerFromStaff(
  userIdOrEmail?: string | null,
  liveStaff?: ReadonlyArray<{ userId: string; email: string; practitionerId?: string | null }>
): string | null {
  if (!userIdOrEmail) return null;
  const normalizedInput = userIdOrEmail.trim().toLowerCase();

  if (liveStaff && liveStaff.length > 0) {
    const liveMatch = liveStaff.find(
      (s) =>
        s.userId.toLowerCase() === normalizedInput ||
        s.email.toLowerCase() === normalizedInput
    );
    if (liveMatch?.practitionerId) {
      return liveMatch.practitionerId;
    }
  }

  const link = CANONICAL_STAFF_PRACTITIONERS.find(
    (p) =>
      p.userId.toLowerCase() === normalizedInput ||
      p.email.toLowerCase() === normalizedInput
  );

  return link ? link.practitionerName : null;
}

/**
 * Resolves the staff user ID / email from an ERPNext Healthcare Practitioner ID or slug.
 */
export function resolveStaffFromPractitioner(
  practitionerId?: string | null,
  liveStaff?: ReadonlyArray<{ userId: string; practitionerId?: string | null }>
): string | null {
  if (!practitionerId) return null;
  const inputTrim = practitionerId.trim();
  const inputNorm = normalizePractitionerSlug(inputTrim);

  if (liveStaff && liveStaff.length > 0) {
    const liveMatch = liveStaff.find((s) => {
      if (!s.practitionerId) return false;
      return (
        s.practitionerId.toLowerCase() === inputTrim.toLowerCase() ||
        normalizePractitionerSlug(s.practitionerId) === inputNorm
      );
    });
    if (liveMatch) {
      return liveMatch.userId;
    }
  }

  const link = CANONICAL_STAFF_PRACTITIONERS.find((p) => {
    return (
      p.practitionerName.toLowerCase() === inputTrim.toLowerCase() ||
      normalizePractitionerSlug(p.practitionerName) === inputNorm
    );
  });

  return link ? link.userId : null;
}

/**
 * Checks whether a staff member is a clinical doctor eligible for patient consultation booking.
 */
export function isClinicalPractitioner(userIdOrEmail?: string | null): boolean {
  return Boolean(resolvePractitionerFromStaff(userIdOrEmail));
}
