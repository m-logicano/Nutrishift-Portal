import 'server-only';

import { z } from 'zod';
import { revalidateTag } from 'next/cache';
import { erpnext } from '@/lib/erpnext/client';
import { redis } from '@/lib/redis/client';
import { getAppointmentQueue } from '@/lib/queue/client';
import { logAudit } from '@/lib/audit/logger';
import { APPOINTMENTS_COPY } from '@/copy/appointments';
import { assessmentDispatchRepository } from '@/modules/assessments/infrastructure/repositories/assessment-dispatch.repo';
import {
  MultiServicePriceSnapshotSchema,
  PatientPackageEntitlementSchema,
} from '@/modules/catalog/domain/catalog.types';
import {
  evaluateDeleteEligibility,
  normalizeAppointmentLifecycleStatus,
} from '../domain/appointment-lifecycle-policy';
import {
  deleteAppointmentPaymentProof,
  getAppointmentPaymentProof,
} from '../infrastructure/payment-proof.repo';

const DeleteAppointmentInputSchema = z.object({
  appointmentId: z.string().min(1),
  reason: z.string().max(500).optional(),
  actorEmail: z.string().min(1),
  actorRole: z.string().min(1),
});

const DeleteAppointmentDocSchema = z.object({
  name: z.string(),
  patient: z.string(),
  practitioner: z.string().optional().nullable(),
  appointment_date: z.string().optional().nullable(),
  status: z.string(),
  custom_clinical_status: z.string().optional().nullable(),
  ref_sales_invoice: z.string().optional().nullable(),
  invoiced: z.union([z.number(), z.boolean()]).optional().nullable(),
  paid_amount: z.number().optional().nullable(),
  custom_payment_status: z.string().optional().nullable(),
  custom_price_snapshot: z.string().optional().nullable(),
});

const LinkedDocNameListSchema = z.array(z.object({ name: z.string() }));

async function hasLinkedERPNextRecord(doctype: string, appointmentId: string): Promise<boolean> {
  const filters = JSON.stringify([['appointment', '=', appointmentId]]);
  const rows = await erpnext.get(
    `/api/resource/${encodeURIComponent(doctype)}?filters=${encodeURIComponent(filters)}&fields=["name"]&limit_page_length=1`,
    LinkedDocNameListSchema,
    { revalidate: 0 }
  );
  return Array.isArray(rows) && rows.length > 0;
}

async function restorePackageQuotaIfApplicable(
  patientId: string,
  priceSnapshotRaw: string | null | undefined
): Promise<void> {
  if (!priceSnapshotRaw) return;
  try {
    const parsedSnapshot = MultiServicePriceSnapshotSchema.safeParse(JSON.parse(priceSnapshotRaw));
    if (!parsedSnapshot.success || !parsedSnapshot.data.package_subscription_id) return;

    const packageSubId = parsedSnapshot.data.package_subscription_id;
    const redisKey = `clinic:entitlements:${patientId}`;
    const rawEntitlements = await redis.get(redisKey);
    if (!rawEntitlements) return;

    const entitlements = z
      .array(PatientPackageEntitlementSchema)
      .parse(JSON.parse(rawEntitlements));
    const target = entitlements.find((e) => e.id === packageSubId);
    if (!target) return;

    for (const line of parsedSnapshot.data.lines) {
      target.remaining_quotas[line.service_id] =
        (target.remaining_quotas[line.service_id] || 0) + line.quantity;
    }
    if (target.status === 'exhausted') {
      target.status = 'active';
    }
    await redis.set(redisKey, JSON.stringify(entitlements));
  } catch (err) {
    console.warn('[Delete Appointment] Notice restoring package quota:', err);
  }
}

/**
 * Permanently deletes a clean, unlinked Patient Appointment from ERPNext.
 * Enforces all curated financial & clinical safety guards live before deletion.
 * Fails loudly if ERPNext refuses deletion (never falls back to Cancelled).
 */
export async function deleteAppointment(rawInput: unknown): Promise<{ success: true }> {
  const input = DeleteAppointmentInputSchema.parse(rawInput);

  // 1. Fetch live appointment document from ERPNext
  const existing = await erpnext.get(
    `/api/resource/Patient Appointment/${encodeURIComponent(input.appointmentId)}`,
    DeleteAppointmentDocSchema,
    { revalidate: 0 }
  );

  if (!existing) {
    throw new Error(`الموعد غير موجود: ${input.appointmentId}`);
  }

  const normalizedStatus = normalizeAppointmentLifecycleStatus(
    existing.status,
    existing.custom_clinical_status
  );

  // 2. Run live safety guard checks in parallel
  const [hasClinicalEncounter, hasVitals, dispatchSummaries, paymentProof] = await Promise.all([
    hasLinkedERPNextRecord('Patient Encounter', input.appointmentId),
    hasLinkedERPNextRecord('Vital Signs', input.appointmentId),
    assessmentDispatchRepository.findSummariesByAppointmentIds([input.appointmentId]),
    getAppointmentPaymentProof(input.appointmentId),
  ]);

  const completedAssessmentsCount = dispatchSummaries[input.appointmentId]?.completedCount ?? 0;
  const hasPendingPaymentProof = paymentProof?.status === 'pending_review';

  const eligibility = evaluateDeleteEligibility({
    status: normalizedStatus,
    clinicalStatus: existing.custom_clinical_status,
    refSalesInvoice: existing.ref_sales_invoice,
    invoiced: existing.invoiced,
    paidAmount: existing.paid_amount,
    paymentStatus: existing.custom_payment_status,
    hasClinicalEncounter,
    hasVitals,
    completedAssessmentsCount,
    hasPendingPaymentProof,
  });

  if (!eligibility.allowed) {
    throw new Error(APPOINTMENTS_COPY.ar.lifecycleActions.reasons[eligibility.reasonCode]);
  }

  // 3. Restore package quota only if not already cancelled (prevent double restoration)
  if (normalizedStatus === 'Open' || normalizedStatus === 'Scheduled') {
    await restorePackageQuotaIfApplicable(existing.patient, existing.custom_price_snapshot);
  }

  // 4. Hard delete in ERPNext (fail loud if linked records block deletion)
  await erpnext.delete(
    `/api/resource/Patient Appointment/${encodeURIComponent(input.appointmentId)}`,
    z.unknown()
  );

  // 5. Clean up unanswered local assessment dispatches & stale Redis payment proofs
  await Promise.all([
    assessmentDispatchRepository
      .deleteUnsubmittedByAppointmentId?.(input.appointmentId)
      .catch((err) => {
        console.warn('[Delete Appointment] Notice cleaning unanswered dispatches:', err);
      }),
    deleteAppointmentPaymentProof(input.appointmentId).catch((err) => {
      console.warn('[Delete Appointment] Notice cleaning stale payment proof:', err);
    }),
  ]);

  // 6. Enqueue queue recalculation
  const practitionerId = existing.practitioner || '';
  const appointmentDate = existing.appointment_date || '';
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
      console.warn('[Delete Appointment] Failed to enqueue queue recalculation:', err);
    }
  }

  // 7. Audit log
  await logAudit({
    actor: input.actorEmail,
    actorRole: input.actorRole,
    action: 'appointment.delete',
    targetType: 'Patient Appointment',
    targetId: input.appointmentId,
    metadata: {
      patientId: existing.patient,
      practitionerId,
      appointmentDate,
      previousStatus: normalizedStatus,
      reason: input.reason,
    },
  });

  // 8. Invalidate caches
  revalidateTag('doctype-appointment', { expire: 0 });
  revalidateTag(`patient-${existing.patient}`, { expire: 0 });

  return { success: true };
}
