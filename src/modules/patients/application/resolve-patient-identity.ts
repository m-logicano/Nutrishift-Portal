import { ERPNextPatientGateway } from '../infrastructure/erpnext-patient.gateway';
import { areFirstNamesMatching } from '../domain/arabic-name-normalizer';
import { normalizePhoneDual } from '../domain/phone-normalizer';
import { ASSESSMENT_CONFIG } from '@/config/assessments';
import { erpnext, ERPNextApiError } from '@/lib/erpnext/client';
import { z } from 'zod';
import type {
  IdentityResolutionStatus,
  ConflictReason,
} from '../domain/patient.types';

export interface ResolvePatientIdentityInput {
  code?: string;
  phone?: string;
  fullName?: string;
  appointmentId?: string;
  age?: number;
  gender?: string;
}

export interface CandidatePatientSummary {
  patientId: string;
  patientName: string;
  mobile: string;
  customer?: string;
  familyRole?: string;
  primaryPatientId?: string;
}

export interface ResolvePatientIdentityResult {
  status: IdentityResolutionStatus;
  resolvedPatient: CandidatePatientSummary | null;
  conflictReason?: ConflictReason;
  warnings?: string[];
}

function checkDiscrepancies(
  candidate: { dob?: string | null; sex?: string | null },
  formAge?: number,
  formGender?: string
): string[] {
  const warnings: string[] = [];

  if (formAge && candidate.dob) {
    const dobDate = new Date(candidate.dob);
    if (!isNaN(dobDate.getTime())) {
      const diffMs = Date.now() - dobDate.getTime();
      const calculatedAge = Math.floor(diffMs / (365.25 * 24 * 3600 * 1000));
      if (Math.abs(calculatedAge - formAge) > 3) {
        warnings.push(
          `Age discrepancy: Form indicates ${formAge} years, but patient record DOB indicates ${calculatedAge} years.`
        );
      }
    }
  }

  if (formGender && candidate.sex) {
    const normFormGender = formGender.toLowerCase().trim();
    const normDocSex = candidate.sex.toLowerCase().trim();
    const isMale = normFormGender.includes('ذكر') || normFormGender === 'male' || normFormGender === 'm';
    const isFemale = normFormGender.includes('أنثى') || normFormGender === 'female' || normFormGender === 'f';

    const docIsMale = normDocSex === 'male' || normDocSex.includes('ذكر');
    const docIsFemale = normDocSex === 'female' || normDocSex.includes('أنثى');

    if ((isMale && docIsFemale) || (isFemale && docIsMale)) {
      warnings.push(
        `Gender discrepancy: Form indicates ${formGender}, but patient record specifies ${candidate.sex}.`
      );
    }
  }

  return warnings;
}

function isAppointmentNotFoundError(err: unknown): boolean {
  if (err instanceof ERPNextApiError) {
    return err.status === 404;
  }
  if (typeof err === 'object' && err !== null && 'status' in err) {
    return Number((err as { status?: unknown }).status) === 404;
  }
  return false;
}

const AppointmentDocSchema = z.object({
  name: z.string(),
  patient: z.string().optional().nullable(),
  status: z.string().optional().nullable(),
});

export async function resolvePatientIdentity(
  input: ResolvePatientIdentityInput,
  patientGateway = new ERPNextPatientGateway()
): Promise<ResolvePatientIdentityResult> {
  const { code, phone, fullName, appointmentId, age, gender } = input;

  // 1. Tier 1: Exact Patient Code Matching
  if (code && code.trim()) {
    const cleanCode = code.trim();
    const candidate = await patientGateway.findPatientByCode(cleanCode);

    if (candidate) {
      const summary: CandidatePatientSummary = {
        patientId: candidate.name,
        patientName: candidate.patient_name,
        mobile: candidate.mobile || '',
        customer: candidate.customer || undefined,
        familyRole: candidate.custom_family_role || undefined,
        primaryPatientId: candidate.custom_primary_patient || undefined,
      };

      const discrepancies = checkDiscrepancies(candidate, age, gender);
      const appointmentWarnings: string[] = [];

      // Anti-Tamper Cross-Validation Guard (EC-10 & EC-11)
      if (appointmentId && appointmentId.trim()) {
        const cleanAppointmentId = appointmentId.trim();
        try {
          const appointment = await erpnext.get<z.infer<typeof AppointmentDocSchema>>(
            `/api/resource/Patient Appointment/${encodeURIComponent(cleanAppointmentId)}`,
            AppointmentDocSchema
          );

          if (appointment) {
            // Check cancellation status
            if (appointment.status?.toLowerCase() === 'cancelled') {
              return {
                status: 'CONFLICT_CANCELLED',
                resolvedPatient: summary,
                conflictReason: 'APPOINTMENT_CANCELLED',
                warnings: [
                  'Appointment has been cancelled prior to assessment submission',
                  ...discrepancies,
                ],
              };
            }

            // Cross-check patient ownership
            if (appointment.patient && appointment.patient !== candidate.name) {
              return {
                status: 'CONFLICT_TAMPERED',
                resolvedPatient: null,
                conflictReason: 'CODE_APPOINTMENT_MISMATCH',
                warnings: [
                  `Tamper Guard: Appointment ${cleanAppointmentId} belongs to patient ${appointment.patient}, but code ${candidate.name} was supplied.`,
                  ...discrepancies,
                ],
              };
            }
          }
        } catch (err) {
          if (isAppointmentNotFoundError(err)) {
            const notFoundWarning = `APPOINTMENT_NOT_FOUND: Supplied appointment ${cleanAppointmentId} does not exist in ERPNext.`;
            if (ASSESSMENT_CONFIG.identity.onAppointmentNotFound === 'conflict_if_supplied') {
              return {
                status: 'CONFLICT_TAMPERED',
                resolvedPatient: null,
                conflictReason: 'APPOINTMENT_NOT_FOUND',
                warnings: [notFoundWarning, ...discrepancies],
              };
            }
            appointmentWarnings.push(notFoundWarning);
          } else {
            const detail = err instanceof Error ? err.message : String(err);
            console.error('[ResolvePatientIdentity] Appointment cross-check failed:', detail);
            appointmentWarnings.push(
              `APPOINTMENT_VERIFICATION_UNAVAILABLE: Could not verify appointment ${cleanAppointmentId} (${detail})`
            );
          }
        }
      }

      const combinedWarnings = [...discrepancies, ...appointmentWarnings];
      return {
        status: 'RESOLVED_EXACT_CODE',
        resolvedPatient: summary,
        warnings: combinedWarnings.length > 0 ? combinedWarnings : undefined,
      };
    }
  }

  // 2. Tier 2: Phone + First Name Search across Family Tree
  if (phone && phone.trim()) {
    const dual = normalizePhoneDual(phone);
    const phoneCandidates = await patientGateway.findPatientsByPhone([
      dual.e164,
      dual.rawLocal,
      dual.digitsOnly,
    ]);

    if (phoneCandidates.length === 1) {
      const single = phoneCandidates[0];
      const nameMatches = fullName ? areFirstNamesMatching(fullName, single.patient_name) : true;
      const discrepancies = checkDiscrepancies(single, age, gender);

      const summary: CandidatePatientSummary = {
        patientId: single.name,
        patientName: single.patient_name,
        mobile: single.mobile || '',
        customer: single.customer || undefined,
        familyRole: single.custom_family_role || undefined,
        primaryPatientId: single.custom_primary_patient || undefined,
      };

      if (nameMatches) {
        return {
          status: 'RESOLVED_PHONE_AND_NAME',
          resolvedPatient: summary,
          warnings: discrepancies.length > 0 ? discrepancies : undefined,
        };
      } else {
        return {
          status: 'CONFLICT_AMBIGUOUS',
          resolvedPatient: null,
          conflictReason: 'NAME_MISMATCH',
          warnings: [
            `Phone matched patient ${single.patient_name}, but submitted name was ${fullName}`,
            ...discrepancies,
          ],
        };
      }
    } else if (phoneCandidates.length > 1) {
      // Multiple family members share phone
      if (fullName) {
        const matchingMembers = phoneCandidates.filter((p) =>
          areFirstNamesMatching(fullName, p.patient_name)
        );

        if (matchingMembers.length === 1) {
          const match = matchingMembers[0];
          const discrepancies = checkDiscrepancies(match, age, gender);
          return {
            status: 'RESOLVED_FAMILY_MEMBER',
            resolvedPatient: {
              patientId: match.name,
              patientName: match.patient_name,
              mobile: match.mobile || '',
              customer: match.customer || undefined,
              familyRole: match.custom_family_role || undefined,
            },
            warnings: discrepancies.length > 0 ? discrepancies : undefined,
          };
        }
      }

      return {
        status: 'CONFLICT_AMBIGUOUS',
        resolvedPatient: null,
        conflictReason: 'AMBIGUOUS_FAMILY_MEMBER',
        warnings: [`Multiple patients share phone ${dual.e164 || phone} without unambiguous name match`],
      };
    }
  }

  // 3. Tier 3: Conflict - Unregistered entity
  return {
    status: 'CONFLICT_UNREGISTERED',
    resolvedPatient: null,
    conflictReason: 'UNREGISTERED_PATIENT',
    warnings: ['No patient or customer record could be resolved from submission credentials'],
  };
}
