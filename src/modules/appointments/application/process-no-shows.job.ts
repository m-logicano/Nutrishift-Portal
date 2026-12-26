import { z } from 'zod';
import { erpnext } from '@/lib/erpnext/client';
import { getClinicToday } from '@/lib/timezone';
import { canMarkNoShow, NO_SHOW_ELIGIBLE_STATUSES } from '../domain/appointment.types';
import { APPOINTMENTS_CONFIG } from '@/config/appointments';
import { ASSESSMENT_CONFIG } from '@/config/assessments';
import { logAudit } from '@/lib/audit/logger';
import { getNotificationQueue, getAppointmentQueue } from '@/lib/queue/client';
import { getRequiredDefaultTenantId } from '@/config/communications';

const MS_PER_DAY = 86_400_000;
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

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

const PatientEmailSchema = z.object({
  email: z.string().optional().nullable(),
});

function diffCalendarDays(fromIso: string, toIso: string): number | null {
  const fromClean = fromIso.trim().slice(0, 10);
  const toClean = toIso.trim().slice(0, 10);
  if (!ISO_DATE_RE.test(fromClean) || !ISO_DATE_RE.test(toClean)) return null;
  const fromMs = Date.parse(`${fromClean}T00:00:00Z`);
  const toMs = Date.parse(`${toClean}T00:00:00Z`);
  if (Number.isNaN(fromMs) || Number.isNaN(toMs)) return null;
  return Math.round((toMs - fromMs) / MS_PER_DAY);
}

async function resolvePatientRealEmail(
  patientId: string,
  cache: Map<string, string | null>
): Promise<string | null> {
  if (cache.has(patientId)) {
    return cache.get(patientId) ?? null;
  }

  try {
    const doc = await erpnext.get(
      `/api/resource/Patient/${encodeURIComponent(patientId)}?fields=["email"]`,
      PatientEmailSchema,
      { revalidate: 0 }
    );
    const rawEmail = (doc.email || '').trim().toLowerCase();
    const isReal =
      rawEmail.length > 0 && !rawEmail.endsWith(ASSESSMENT_CONFIG.syntheticEmailDomain);
    const resolved = isReal ? rawEmail : null;
    cache.set(patientId, resolved);
    return resolved;
  } catch (err) {
    console.warn(`[No-Show Job] Could not resolve email for patient ${patientId}:`, err);
    cache.set(patientId, null);
    return null;
  }
}

export interface ProcessNoShowsResult {
  targetDate: string;
  processedCount: number;
  appointmentIds: string[];
}

/**
 * End-of-Day / Overdue No-Show Sweep:
 * - When `targetDate` is explicitly provided, transitions unattended appointments for that exact date.
 * - When omitted (scheduled cron), sweeps all overdue appointments dated strictly before clinic today.
 * Safe to invoke from standalone BullMQ workers (does not call Next.js `revalidateTag`).
 */
export async function processEndOfDayNoShows(
  targetDate?: string,
  actor = 'system-cron',
  tenantId?: string
): Promise<ProcessNoShowsResult> {
  const today = getClinicToday();
  const dateFilter = targetDate
    ? ['appointment_date', '=', targetDate]
    : ['appointment_date', '<', today];
  const reportTargetDate = targetDate ?? `before:${today}`;

  // 1. Fetch unattended appointments matching target date or overdue backlog
  const filters = JSON.stringify([
    dateFilter,
    ['status', 'in', [...NO_SHOW_ELIGIBLE_STATUSES]],
  ]);

  const candidates = await erpnext.get(
    `/api/resource/Patient Appointment` +
      `?filters=${encodeURIComponent(filters)}` +
      `&fields=["name","patient","patient_name","practitioner","appointment_date","appointment_time","status"]` +
      `&order_by=appointment_date asc` +
      `&limit_page_length=${APPOINTMENTS_CONFIG.pagination.defaultBatchPageSize}`,
    z.array(CandidateAppointmentSchema),
    { revalidate: 0 }
  );

  const eligible = (candidates || []).filter((c) => canMarkNoShow(c.status));
  const processedIds: string[] = [];
  const affectedQueues = new Map<string, { practitionerId: string; date: string }>();
  const patientEmailCache = new Map<string, string | null>();
  const maxEmailAgeDays = APPOINTMENTS_CONFIG.jobs.noShowNotificationMaxAgeDays;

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
        const key = `${appt.practitioner}::${appt.appointment_date}`;
        affectedQueues.set(key, {
          practitionerId: appt.practitioner,
          date: appt.appointment_date,
        });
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

      // Notify only recent missed visits (avoid spamming historical backlog) using real emails
      const ageDays = diffCalendarDays(appt.appointment_date, today);
      const isWithinNotificationWindow =
        Boolean(targetDate) || (ageDays !== null && ageDays >= 0 && ageDays <= maxEmailAgeDays);

      if (isWithinNotificationWindow) {
        const recipientEmail = await resolvePatientRealEmail(appt.patient, patientEmailCache);
        if (recipientEmail) {
          try {
            const notifQueue = getNotificationQueue();
            await notifQueue.add('appointment_no_show', {
              tenantId: tenantId?.trim() || getRequiredDefaultTenantId(),
              channel: 'email',
              to: recipientEmail,
              type: 'appointment_reminder',
              templateData: {
                patientName: appt.patient_name || APPOINTMENTS_CONFIG.fallbacks.patientSalutationAr,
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
        } else {
          console.info(
            `[No-Show Job] Skipping email notification for ${appt.name} (no real email for ${appt.patient})`
          );
        }
      }
    } catch (err) {
      console.error(`[No-Show Job] Error marking ${appt.name} as No-Show:`, err);
    }
  }

  // 3. Recalculate queue for every affected (practitionerId, appointmentDate) pair
  for (const { practitionerId, date } of affectedQueues.values()) {
    try {
      const apptQueue = getAppointmentQueue();
      await apptQueue.add(
        'recalculate-queue',
        { practitionerId, date },
        { jobId: `rq-${practitionerId}-${date}`, removeOnComplete: true }
      );
    } catch (qErr) {
      console.warn(
        `[No-Show Job] Queue recalculation notice for ${practitionerId} on ${date}:`,
        qErr
      );
    }
  }

  console.log(
    `[No-Show Job] Successfully processed ${processedIds.length} no-shows (${reportTargetDate})`
  );

  return {
    targetDate: reportTargetDate,
    processedCount: processedIds.length,
    appointmentIds: processedIds,
  };
}
