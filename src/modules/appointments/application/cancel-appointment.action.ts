import 'server-only';

import { z } from 'zod';
import { erpnext } from '@/lib/erpnext/client';
import { redis } from '@/lib/redis/client';
import { revalidateTag } from 'next/cache';
import { getAppointmentQueue } from '@/lib/queue/client';
import { logAudit } from '@/lib/audit/logger';
import {
  evaluateCancelEligibility,
  normalizeAppointmentLifecycleStatus,
} from '../domain/appointment-lifecycle-policy';
import {
  getAppointmentPaymentProof,
  updateAppointmentPaymentProofStatus,
} from '../infrastructure/payment-proof.repo';
import { APPOINTMENTS_COPY } from '@/copy/appointments';
import {
  MultiServicePriceSnapshotSchema,
  PatientPackageEntitlementSchema,
} from '@/modules/catalog/domain/catalog.types';

const CancelInputSchema = z.object({
  appointmentId: z.string().min(1),
  patientId: z.string().min(1).optional(),
  practitionerId: z.string().min(1).optional(),
  appointmentDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  reason: z.string().max(500).optional(),
  actorEmail: z.string().optional(),
  actorRole: z.string().optional(),
});

const ExistingAppointmentSchema = z.object({
  name: z.string(),
  patient: z.string(),
  practitioner: z.string().optional().nullable(),
  appointment_date: z.string().optional().nullable(),
  status: z.string(),
  custom_clinical_status: z.string().optional().nullable(),
  custom_price_snapshot: z.string().optional().nullable(),
});

const AppointmentPutResponseSchema = z.object({
  name: z.string(),
  status: z.string(),
});

export async function cancelAppointment(rawInput: unknown): Promise<{ success: boolean }> {
  const input = CancelInputSchema.parse(rawInput);

  // 1. Fetch current appointment state for lifecycle & ownership validation
  const existing = await erpnext.get(
    `/api/resource/Patient Appointment/${encodeURIComponent(input.appointmentId)}`,
    ExistingAppointmentSchema,
    { revalidate: 0 }
  );

  if (!existing) {
    throw new Error(`الموعد غير موجود: ${input.appointmentId}`);
  }

  // 2. Lifecycle State Guard (staff can cancel Open/Scheduled/Checked In; patients only Open/Scheduled)
  const isStaffActor =
    input.actorRole === 'admin' ||
    input.actorRole === 'clinic_manager' ||
    input.actorRole === 'receptionist';
  const normalizedStatus = normalizeAppointmentLifecycleStatus(
    existing.status,
    existing.custom_clinical_status
  );
  const cancelEligibility = evaluateCancelEligibility(
    {
      status: normalizedStatus,
      clinicalStatus: existing.custom_clinical_status,
    },
    isStaffActor ? 'staff' : 'patient'
  );
  if (!cancelEligibility.allowed) {
    throw new Error(APPOINTMENTS_COPY.ar.lifecycleActions.reasons[cancelEligibility.reasonCode]);
  }

  // 3. Ownership Validation (unless staff actor role is provided)
  if (input.patientId && existing.patient !== input.patientId && !isStaffActor) {
    throw new Error('غير مصرح لك بإلغاء هذا الموعد');
  }

  const practitionerId = input.practitionerId || existing.practitioner || '';
  const appointmentDate = input.appointmentDate || existing.appointment_date || '';

  // 4. If booked via package subscription, restore quotas to patient's entitlement (T032b)
  if (existing.custom_price_snapshot) {
    try {
      const parsedSnapshot = MultiServicePriceSnapshotSchema.safeParse(
        JSON.parse(existing.custom_price_snapshot)
      );
      if (parsedSnapshot.success && parsedSnapshot.data.package_subscription_id) {
        const packageSubId = parsedSnapshot.data.package_subscription_id;
        const redisKey = `clinic:entitlements:${existing.patient}`;
        const rawEntitlements = await redis.get(redisKey);
        if (rawEntitlements) {
          const entitlements = z.array(PatientPackageEntitlementSchema).parse(JSON.parse(rawEntitlements));
          const target = entitlements.find((e) => e.id === packageSubId);
          if (target) {
            for (const line of parsedSnapshot.data.lines) {
              target.remaining_quotas[line.service_id] =
                (target.remaining_quotas[line.service_id] || 0) + line.quantity;
            }
            if (target.status === 'exhausted') {
              target.status = 'active';
            }
            await redis.set(redisKey, JSON.stringify(entitlements));
          }
        }
      }
    } catch (err) {
      console.warn('[Cancel Appointment] Notice restoring package quota:', err);
    }
  }

  // 5. Update in ERPNext with typed response schema
  await erpnext.put(
    `/api/resource/Patient Appointment/${encodeURIComponent(input.appointmentId)}`,
    AppointmentPutResponseSchema,
    {
      status: 'Cancelled',
      custom_clinical_status: null,
      ...(input.reason ? { notes: input.reason } : {}),
    }
  );

  // 5b. Automatically reject/clear any pending transfer proof so it leaves the review queue
  try {
    const existingProof = await getAppointmentPaymentProof(input.appointmentId);
    if (existingProof && existingProof.status === 'pending_review') {
      await updateAppointmentPaymentProofStatus(input.appointmentId, 'rejected', {
        reviewedBy: input.actorEmail || input.actorRole || 'system',
        rejectionReason: input.reason || 'تم إلغاء الموعد',
      });
    }
  } catch (err) {
    console.warn('[Cancel Appointment] Notice clearing pending payment proof:', err);
  }

  // 6. Trigger Queue Recomputation (async BullMQ)
  if (practitionerId && appointmentDate) {
    try {
      const queue = getAppointmentQueue();
      await queue.add(
        'recalculate-queue',
        { practitionerId, date: appointmentDate },
        {
          jobId: `rq-${practitionerId}-${appointmentDate}`,
          removeOnComplete: true,
        }
      );
    } catch (err) {
      console.warn('[Cancel Appointment] Failed to enqueue queue recalculation:', err);
    }
  }

  // 7. Audit Logging
  await logAudit({
    actor: input.actorEmail || input.patientId || existing.patient,
    actorRole: input.actorRole || 'patient',
    action: 'appointment.cancel',
    targetType: 'Patient Appointment',
    targetId: input.appointmentId,
    metadata: {
      patientId: existing.patient,
      practitionerId,
      appointmentDate,
      reason: input.reason,
    },
  });

  // 8. Invalidate Caches
  revalidateTag('doctype-appointment', { expire: 0 });
  revalidateTag(`patient-${existing.patient}`, { expire: 0 });

  return { success: true };
}
