import 'server-only';
import { z } from 'zod';
import { erpnext } from '@/lib/erpnext/client';
import { logAudit } from '@/lib/audit/logger';
import { revalidateTag } from 'next/cache';
import { AppointmentDocSchema } from '@/lib/erpnext/types';
import { formatClinicDateTime } from '@/lib/timezone';
import { APPOINTMENTS_CONFIG } from '@/config/appointments';
import type { FinancialPaymentStatus, PaymentMode } from '@/modules/billing/types';
import type { ConfirmationStatus } from '@/modules/appointments/domain/appointment.types';

// Extended appointment schema with receptionist-desk additional fields
const DeskAppointmentDocSchema = AppointmentDocSchema.extend({
  practitioner: z.string().optional().nullable(),
  position_in_queue: z.number().optional().nullable(),
  paid_amount: z.number().optional().nullable(),
  billing_item: z.string().optional().nullable(),
  appointment_type: z.string().optional().nullable(),
  duration: z.number().optional().nullable(),
  custom_fee_gross: z.number().optional().nullable(),
  custom_discount_amount: z.number().optional().nullable(),
  custom_net_amount: z.number().optional().nullable(),
  custom_payment_status: z.string().optional().nullable(),
  custom_payment_mode: z.string().optional().nullable(),
  ref_sales_invoice: z.string().optional().nullable(),
  custom_check_in_timestamp: z.string().optional().nullable(),
  custom_confirmation_status: z.string().optional().nullable(),
  custom_clinical_status: z.string().optional().nullable(),
  custom_examination_start_time: z.string().optional().nullable(),
  custom_examination_end_time: z.string().optional().nullable(),
  custom_slot_after_delay: z.string().optional().nullable(),
  custom_updated_slot: z.string().optional().nullable(),
  custom_patient_phone: z.string().optional().nullable(),
  patient_phone: z.string().optional().nullable(),
  contact_mobile: z.string().optional().nullable(),
  custom_visit_subtype: z.string().optional().nullable(),
  custom_patient_image: z.string().optional().nullable(),
});

export interface TodayAppointmentItem {
  id: string;
  patientId: string;
  patientName: string;
  practitionerId?: string;
  practitionerName: string;
  appointmentDate: string;
  appointmentTime: string;
  status: string;
  clinicalStatus?: string;
  queueSequence?: number;
  checkInTimestamp?: string;
  examinationStartTime?: string;
  examinationEndTime?: string;
  confirmationStatus?: ConfirmationStatus;
  paidAmount?: number;
  billingItem?: string;
  appointmentType?: string;
  duration?: number;
  notes?: string;
  grossFee?: number;
  discountAmount?: number;
  netAmount?: number;
  paymentStatus?: FinancialPaymentStatus;
  paymentMode?: PaymentMode;
  refSalesInvoice?: string;
  slotAfterDelay?: string;
  updatedSlot?: string;
  patientPhone?: string;
  patientImageUrl?: string;
  visitSubtype?: string;
}

export interface AppointmentFilters {
  date?: string;          // YYYY-MM-DD
  fromDate?: string;      // YYYY-MM-DD
  toDate?: string;        // YYYY-MM-DD
  status?: string;        // 'all' | 'Scheduled' | 'Checked In' | 'In Examination' | 'Closed' | 'Cancelled' | 'No-Show'
  paymentStatus?: string; // 'all' | 'Paid' | 'Partially Paid' | 'Unpaid' | 'Insurance' | 'Free'
  practitionerId?: string;
  search?: string;
  limit?: number;
}

type DeskAppointmentDoc = z.infer<typeof DeskAppointmentDocSchema>;

/**
 * Retrieves all appointments scheduled for today across the clinic.
 */
export async function getTodayAppointments(targetDate?: string): Promise<TodayAppointmentItem[]> {
  const dateStr = targetDate || (await import('@/lib/timezone')).getClinicToday();
  return getAppointmentsList({ date: dateStr });
}

/**
 * Retrieves appointments with full search and filtering capabilities.
 */
export async function getAppointmentsList(filters?: AppointmentFilters): Promise<TodayAppointmentItem[]> {
  const listSchema = z.array(DeskAppointmentDocSchema);
  const conditions: (string | number | unknown[])[][] = [];

  if (filters?.date) {
    conditions.push(['appointment_date', '=', filters.date]);
  } else if (filters?.fromDate && filters?.toDate) {
    conditions.push(['appointment_date', 'between', [filters.fromDate, filters.toDate]]);
  } else if (filters?.fromDate) {
    conditions.push(['appointment_date', '>=', filters.fromDate]);
  }

  if (filters?.status && filters.status !== 'all') {
    if (filters.status === 'Scheduled') {
      conditions.push(['status', 'in', ['Scheduled', 'Open']]);
    } else if (filters.status === 'In Examination') {
      conditions.push(['status', '=', 'Checked In']);
      conditions.push(['custom_clinical_status', '=', 'In Examination']);
    } else if (filters.status === 'Checked In') {
      conditions.push(['status', '=', 'Checked In']);
      conditions.push(['custom_clinical_status', 'in', ['Waiting', 'Returned', null, '']]);
    } else if (filters.status === 'No-Show') {
      conditions.push(['status', '=', 'No Show']);
    } else {
      conditions.push(['status', '=', filters.status]);
    }
  }

  if (filters?.paymentStatus && filters.paymentStatus !== 'all') {
    conditions.push(['custom_payment_status', '=', filters.paymentStatus]);
  }

  if (filters?.practitionerId) {
    conditions.push(['practitioner', '=', filters.practitionerId]);
  }

  try {
    const pageSize = Math.min(
      filters?.limit || APPOINTMENTS_CONFIG.pagination.defaultDeskPageSize,
      APPOINTMENTS_CONFIG.pagination.maxPageSize
    );
    const filterQuery = conditions.length > 0 ? `filters=${encodeURIComponent(JSON.stringify(conditions))}&` : '';
    let records: DeskAppointmentDoc[];
    try {
      records = await erpnext.get<DeskAppointmentDoc[]>(
        `/api/resource/Patient Appointment?${filterQuery}fields=["name","patient","patient_name","appointment_date","appointment_time","practitioner","practitioner_name","status","notes","position_in_queue","paid_amount","billing_item","appointment_type","duration","custom_fee_gross","custom_discount_amount","custom_net_amount","custom_payment_status","custom_payment_mode","ref_sales_invoice","custom_check_in_timestamp","custom_confirmation_status","custom_clinical_status","custom_examination_start_time","custom_examination_end_time"]&order_by=appointment_date desc, appointment_time asc&limit_page_length=${pageSize}`,
        listSchema,
        {
          revalidate: APPOINTMENTS_CONFIG.cache.deskRevalidateSeconds,
          tags: [APPOINTMENTS_CONFIG.cache.tag],
        }
      );
    } catch (queryErr: unknown) {
      const errStr = String(queryErr || '');
      const isFieldPermittedErr =
        errStr.includes('417') ||
        errStr.includes('Field not permitted') ||
        (typeof queryErr === 'object' && queryErr !== null && 'status' in queryErr && (queryErr as { status: number }).status === 417);

      if (isFieldPermittedErr) {
        console.warn('[Appointment Desk] Custom financial fields not yet provisioned in ERPNext, retrying with standard fields');
        const fallbackConditions = conditions.filter((c) => c[0] !== 'custom_payment_status');
        const fallbackFilterQuery = fallbackConditions.length > 0 ? `filters=${encodeURIComponent(JSON.stringify(fallbackConditions))}&` : '';
        records = await erpnext.get<DeskAppointmentDoc[]>(
          `/api/resource/Patient Appointment?${fallbackFilterQuery}fields=["name","patient","patient_name","appointment_date","appointment_time","practitioner","practitioner_name","status","notes","position_in_queue","paid_amount","billing_item","appointment_type","duration","ref_sales_invoice"]&order_by=appointment_date desc, appointment_time asc&limit_page_length=${pageSize}`,
          listSchema,
          {
            revalidate: APPOINTMENTS_CONFIG.cache.deskRevalidateSeconds,
            tags: [APPOINTMENTS_CONFIG.cache.tag],
          }
        );
      } else {
        throw queryErr;
      }
    }

    let mapped = (records || []).map((rec) => {
      const grossFee = rec.custom_fee_gross ?? undefined;
      const discountAmount = rec.custom_discount_amount ?? undefined;
      const netAmount = rec.custom_net_amount ?? grossFee;
      let paymentStatus: FinancialPaymentStatus | undefined = rec.custom_payment_status as FinancialPaymentStatus | undefined;

      if (!paymentStatus) {
        if (rec.paid_amount && rec.paid_amount > 0) {
          if (netAmount && rec.paid_amount >= netAmount) {
            paymentStatus = 'Paid';
          } else {
            paymentStatus = 'Partially Paid';
          }
        } else {
          paymentStatus = 'Unpaid';
        }
      }

      const isArrived = ['Checked In', 'In Examination', 'Closed'].includes(rec.status);
      const rawConfStatus = rec.custom_confirmation_status as ConfirmationStatus | undefined | null;
      const confirmationStatus: ConfirmationStatus =
        rawConfStatus || (paymentStatus === 'Paid' || isArrived ? 'Confirmed' : 'Unconfirmed');

      return {
        id: rec.name,
        patientId: rec.patient,
        patientName: rec.patient_name || rec.patient,
        practitionerId: rec.practitioner || undefined,
        practitionerName: rec.practitioner_name || APPOINTMENTS_CONFIG.fallbacks.practitionerNameAr,
        appointmentDate: rec.appointment_date || '',
        appointmentTime: rec.appointment_time || '',
        status: (rec.status === 'Checked In' && rec.custom_clinical_status === 'In Examination')
          ? 'In Examination'
          : (rec.status === 'No Show' ? 'No-Show' : (rec.status || APPOINTMENTS_CONFIG.defaults.initialStatus)),
        clinicalStatus: rec.custom_clinical_status ?? undefined,
        queueSequence: rec.position_in_queue ?? undefined,
        checkInTimestamp: rec.custom_check_in_timestamp ?? undefined,
        examinationStartTime: rec.custom_examination_start_time ?? undefined,
        examinationEndTime: rec.custom_examination_end_time ?? undefined,
        confirmationStatus,
        paidAmount: rec.paid_amount ?? undefined,
        billingItem: rec.billing_item ?? undefined,
        appointmentType: rec.appointment_type ?? undefined,
        duration: rec.duration ?? APPOINTMENTS_CONFIG.defaults.durationMinutes,
        notes: rec.notes || undefined,
        grossFee,
        discountAmount,
        netAmount,
        paymentStatus,
        paymentMode: (rec.custom_payment_mode as PaymentMode) || undefined,
        refSalesInvoice: rec.ref_sales_invoice || undefined,
        slotAfterDelay: rec.custom_slot_after_delay || undefined,
        updatedSlot: rec.custom_updated_slot || undefined,
        patientPhone: rec.custom_patient_phone || rec.patient_phone || rec.contact_mobile || undefined,
        patientImageUrl: rec.custom_patient_image || undefined,
        visitSubtype: rec.custom_visit_subtype || undefined,
      };
    });

    if (filters?.search && filters.search.trim()) {
      const q = filters.search.trim().toLowerCase();
      mapped = mapped.filter((a) =>
        a.patientName.toLowerCase().includes(q) ||
        a.patientId.toLowerCase().includes(q) ||
        a.id.toLowerCase().includes(q)
      );
    }

    return mapped;
  } catch (err) {
    console.error('[Appointment Desk] Error fetching appointments list:', err);
    throw new Error(
      `[Appointment Desk] Failed to fetch appointments list: ${err instanceof Error ? err.message : String(err)}`
    );
  }
}

/**
 * 1-Click Check-in / Status update for receptionist.
 */
export async function updateAppointmentStatus(
  appointmentId: string,
  newStatus: 'Checked In' | 'In Examination' | 'Closed' | 'Cancelled' | 'No-Show' | 'Scheduled',
  actor: { email: string; role: string },
  positionInQueue?: number,
  clinicalStatus?: string
): Promise<boolean> {
  try {
    const extraFields: Record<string, unknown> = {};
    if (positionInQueue !== undefined) {
      extraFields.position_in_queue = positionInQueue;
    }

    let erpStatus: string;
    if (newStatus === 'In Examination') {
      // ERPNext Patient Appointment standard status doesn't accept 'In Examination'.
      // Maintain standard status as 'Checked In' and record room presence in custom_clinical_status.
      erpStatus = 'Checked In';
      extraFields.custom_clinical_status = 'In Examination';
      extraFields.custom_examination_start_time = formatClinicDateTime();
    } else if (newStatus === 'Checked In') {
      erpStatus = 'Checked In';
      if (clinicalStatus === 'Returned') {
        extraFields.custom_clinical_status = 'Returned';
      } else {
        extraFields.custom_clinical_status = 'Waiting';
        extraFields.custom_check_in_timestamp = formatClinicDateTime();
      }
    } else if (newStatus === 'Closed') {
      erpStatus = 'Closed';
      extraFields.custom_clinical_status = 'Completed';
      extraFields.custom_examination_end_time = formatClinicDateTime();
    } else if (newStatus === 'No-Show') {
      erpStatus = 'No Show';
      extraFields.custom_clinical_status = null;
    } else if (newStatus === 'Cancelled') {
      erpStatus = 'Cancelled';
      extraFields.custom_clinical_status = null;
    } else {
      erpStatus = 'Scheduled';
      extraFields.custom_clinical_status = null;
    }

    await erpnext.put(
      `/api/resource/Patient Appointment/${encodeURIComponent(appointmentId)}`,
      z.any(),
      { status: erpStatus, ...extraFields }
    );

    revalidateTag('doctype-appointment', { expire: 0 });

    await logAudit({
      actor: actor.email,
      actorRole: actor.role,
      action: 'appointment.status_update',
      targetType: 'Patient Appointment',
      targetId: appointmentId,
      metadata: { newStatus, positionInQueue },
    });

    return true;
  } catch (err: unknown) {
    console.error(`[Appointment Desk] Failed to update status for ${appointmentId}:`, err);
    let detail = 'تعذر تحديث حالة الموعد في ERPNext.';
    if (err instanceof Error) {
      detail = err.message;
    } else if (typeof err === 'string') {
      detail = err;
    }
    throw new Error(detail);
  }
}
