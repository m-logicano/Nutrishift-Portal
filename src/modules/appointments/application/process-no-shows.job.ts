import { z } from 'zod';
import { erpnext } from '@/lib/erpnext/client';
import { revalidateTag } from 'next/cache';
import { getClinicToday } from '@/lib/timezone';
import { canMarkNoShow, NO_SHOW_ELIGIBLE_STATUSES } from '../domain/appointment.types';
import { APPOINTMENTS_CONFIG } from '@/config/appointments';
import { logAudit } from '@/lib/audit/logger';
import { getNotificationQueue, getAppointmentQueue } from '@/lib/queue/client';
import { getRequiredDefaultTenantId } from '@/config/communications';

const CandidateAppointmentSchema = z.object({
  name: z.string(),
  patient: z.string(),
  patient_name: z.string().optional().nullable(),
  practitioner: z.string().optional().nullable(),
  appointment_date: z.string(),
  appointment_time: z.string(),
  status: z.string(),
});

const UpdateStatusResponseSchema = z.object({
  name: z.string(),
  status: z.string(),
});

export interface ProcessNoShowsResult {
  targetDate: string;
  processedCount: number;
  appointmentIds: string[];
}

/**
 * End-of-Day No-Show Job:
 * Transitions unattended appointments (Scheduled or Checked In) for the day to 'No-Show'.
 * Records audit logs and notifies patients with an invitation to reschedule.
 */
export async function processEndOfDayNoShows(
  targetDate?: string,
  actor = 'system-cron',
  tenantId?: string
): Promise<ProcessNoShowsResult> {
  const date = targetDate || getClinicToday();

  // 1. Fetch unattended appointments for the date
  const filters = JSON.stringify([
    ['appointment_date', '=', date],
    ['status', 'in', [...NO_SHOW_ELIGIBLE_STATUSES]],
  ]);

  const candidates = await erpnext.get(
    `/api/resource/Patient Appointment` +
      `?filters=${encodeURIComponent(filters)}` +
      `&fields=["name","patient","patient_name","practitioner","appointment_date","appointment_time","status"]` +
      `&limit_page_length=${APPOINTMENTS_CONFIG.pagination.defaultBatchPageSize}`,
    z.array(CandidateAppointmentSchema),
    { revalidate: 0 }
  );

  const eligible = (candidates || []).filter((c) => canMarkNoShow(c.status));
  const processedIds: string[] = [];
  const affectedPractitioners = new Set<string>();

  // 2. Batch update to 'No-Show'
  for (const appt of eligible) {
    try {
      await erpnext.put(
        `/api/resource/Patient Appointment/${encodeURIComponent(appt.name)}`,
        UpdateStatusResponseSchema,
        {
          status: 'No-Show',
          notes: 'تم تسجيل غياب المراجع تلقائياً في نهاية يوم العيادة',
        }
      );

      processedIds.push(appt.name);
      if (appt.practitioner) {
        affectedPractitioners.add(appt.practitioner);
      }

      // Audit log
      await logAudit({
        actor,
        actorRole: 'system',
        action: 'appointment.no_show',
        targetType: 'Patient Appointment',
        targetId: appt.name,
        metadata: {
          patientId: appt.patient,
          practitionerId: appt.practitioner,
          appointmentDate: appt.appointment_date,
          originalStatus: appt.status,
        },
      });

      // Enqueue gentle follow-up notification to patient
      try {
        const notifQueue = getNotificationQueue();
        await notifQueue.add('appointment_no_show', {
          tenantId: tenantId?.trim() || getRequiredDefaultTenantId(),
          channel: 'email',
          to: appt.patient,
          type: 'appointment_reminder',
          templateData: {
            patientName: appt.patient_name || 'عزيزي العميل',
            serviceName: 'تذكير بالموعد الفائت',
            date: appt.appointment_date,
            startTime: appt.appointment_time.slice(0, 5),
            bookingSequenceNumber: '—',
            price: '—',
            assessmentUrl: '',
          },
        });
      } catch (notifErr) {
        console.warn(`[No-Show Job] Notification notice for ${appt.name}:`, notifErr);
      }
    } catch (err) {
      console.error(`[No-Show Job] Error marking ${appt.name} as No-Show:`, err);
    }
  }

  // 3. Recalculate queue for all affected practitioners on that date
  for (const practitionerId of affectedPractitioners) {
    try {
      const apptQueue = getAppointmentQueue();
      await apptQueue.add(
        'recalculate-queue',
        { practitionerId, date },
        { jobId: `rq-${practitionerId}-${date}`, removeOnComplete: true }
      );
    } catch (qErr) {
      console.warn(`[No-Show Job] Queue recalculation notice for ${practitionerId}:`, qErr);
    }
  }

  // 4. Invalidate doctype cache
  if (processedIds.length > 0) {
    revalidateTag('doctype-appointment', { expire: 0 });
  }

  console.log(`[No-Show Job] Successfully processed ${processedIds.length} no-shows for ${date}`);

  return {
    targetDate: date,
    processedCount: processedIds.length,
    appointmentIds: processedIds,
  };
}
