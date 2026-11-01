'use server';

import { requireStaff } from '@/lib/auth/guards';
import {
  updateAppointmentStatus,
  getAppointmentsList,
  type AppointmentFilters,
  type TodayAppointmentItem,
} from '@/modules/admin/appointment-desk';
import {
  uploadVaultDocument,
  approveVaultDocument,
} from '@/modules/admin/document-vault';
import {
  getClinicDefaults,
  updateClinicDefaults,
  ClinicDefaults,
} from '@/modules/admin/clinic-settings';
import { searchPatients } from '@/modules/admin/patient-directory';
import {
  overridePatientTier,
  type TierOverrideInput,
} from '@/modules/admin/subscription-override';
import { bookAppointment } from '@/modules/appointments/application/book-appointment.action';
import { cancelAppointment } from '@/modules/appointments/application/cancel-appointment.action';
import { rescheduleAppointment } from '@/modules/appointments/application/reschedule-appointment.action';
import { syncMemberWithERPNext, getPatientProfile } from '@/lib/erpnext/services';
import { CreateWalkInPatientInputSchema, type CreateWalkInPatientInput } from '@/lib/erpnext/types';
import { revalidatePath, revalidateTag } from 'next/cache';
import {
  getFinancialOverview,
  getSalesInvoicesList,
  getDailyShiftSummary,
  saveDailyShiftCloseout,
  compileReceiptData,
} from '@/modules/admin/financial';
import {
  RecordPaymentInputSchema,
  type RecordPaymentInput,
  type FinancialOverviewMetrics,
  type SalesInvoiceRecord,
  type ShiftCloseoutSummary,
  type ReceiptData,
} from '@/modules/admin/financial-types';
import { z } from 'zod';
import { issueRefund } from '@/modules/billing/refund';
import { acquireIdempotencyLock } from '@/lib/redis/idempotency';
import { erpnext } from '@/lib/erpnext/client';
import { logAudit } from '@/lib/audit/logger';

/**
 * Receptionist Booking Input (new clean-architecture schema)
 */
export interface ReceptionBookingInput {
  /** Resolved ERPNext patient ID (PAT-XXXXX) */
  patientId: string;
  patientName: string;
  patientEmail: string;
  practitionerId: string;
  /** Service catalog item ID */
  catalogItemId: string;
  appointmentDate: string; // YYYY-MM-DD
  slotStartTime: string;   // HH:mm
  currency?: 'EGP' | 'USD';
  notes?: string;
}

/**
 * Server Action: New Reception Booking (Clean Architecture)
 * Replaces legacy quickBookAppointmentAction for the rebuilt form.
 */
export async function receptionBookAppointmentAction(data: ReceptionBookingInput) {
  const staff = await requireStaff('admin', 'receptionist');

  try {
    // Resolve patient email from ERPNext (needed by bookAppointment to resolve the patient)
    let resolvedEmail = data.patientEmail;
    if (!resolvedEmail || resolvedEmail.includes('@portal.nutri-shift.com')) {
      // Try to get real email from ERPNext patient profile
      const profile = await getPatientProfile(data.patientId);
      if (profile?.email && !profile.email.includes('@portal.nutri-shift.com')) {
        resolvedEmail = profile.email;
      } else {
        // Fall back to patientId-based stub (bookAppointment will fetch by this email if it works,
        // or we pass the patientEmail stub and the patient will be resolved by phone in ERPNext)
        resolvedEmail = data.patientEmail;
      }
    }

    const cleanNotes = (data.notes && data.notes !== '$undefined' && data.notes.trim())
      ? data.notes.trim()
      : undefined;

    const confirmation = await bookAppointment(
      {
        practitionerId: data.practitionerId,
        catalogItemId: data.catalogItemId,
        appointmentDate: data.appointmentDate,
        slotStartTime: data.slotStartTime,
        currency: data.currency ?? 'EGP',
        notes: cleanNotes,
        // Pass resolved patientId so bookAppointment skips email lookup
        patientId: data.patientId,
      },
      resolvedEmail
    );

    revalidatePath('/admin/appointments');
    revalidatePath('/admin/dashboard');

    return {
      success: true as const,
      appointmentId: confirmation.appointmentId,
      patientId: confirmation.patientId,
      queueToken: confirmation.bookingSequenceNumber,
      serviceName: confirmation.serviceName,
      paidAmount: confirmation.priceSnapshot.applied_amount,
      currency: confirmation.priceSnapshot.currency,
      scheduledTime: confirmation.scheduledStartTime,
    };
  } catch (err: unknown) {
    console.error('[Reception Book Action Error]:', err);
    return {
      success: false as const,
      error: err instanceof Error ? err.message : 'فشل تسجيل الموعد.',
    };
  }
}

/**
 * Server Action: Cancel Appointment from Reception Desk (e.g. Created by Mistake)
 */
export async function receptionCancelAppointmentAction(
  appointmentId: string,
  reason: string = 'حُجز بالخطأ - إلغاء فوري من موظف الاستقبال'
) {
  const staff = await requireStaff('admin', 'receptionist');

  try {
    await cancelAppointment({
      appointmentId,
      reason,
      actorEmail: staff.email,
      actorRole: staff.staffRole || 'admin',
    });

    revalidatePath('/admin/appointments');
    revalidatePath('/admin/dashboard');

    return { success: true as const };
  } catch (err: unknown) {
    console.error('[Reception Cancel Action Error]:', err);
    return {
      success: false as const,
      error: err instanceof Error ? err.message : 'فشل إلغاء الموعد.',
    };
  }
}

/**
 * Server Action: Reschedule Appointment from Reception Desk
 */
export async function receptionRescheduleAppointmentAction(data: {
  appointmentId: string;
  newDate: string;
  newSlotStartTime: string;
  reason?: string;
  patientEmail?: string;
}) {
  const staff = await requireStaff('admin', 'receptionist');

  try {
    const result = await rescheduleAppointment(
      {
        appointmentId: data.appointmentId,
        newDate: data.newDate,
        newSlotStartTime: data.newSlotStartTime,
        reason: data.reason || 'إعادة جدولة من موظف الاستقبال',
        actorEmail: staff.email,
        actorRole: staff.staffRole || 'admin',
      },
      data.patientEmail || staff.email
    );

    revalidatePath('/admin/appointments');
    revalidatePath('/admin/dashboard');

    return {
      success: true as const,
      newAppointmentId: result.newAppointmentId,
      bookingSequenceNumber: result.bookingSequenceNumber,
      newDate: result.newDate,
      newSlotStartTime: result.newSlotStartTime,
    };
  } catch (err: unknown) {
    console.error('[Reception Reschedule Action Error]:', err);
    return {
      success: false as const,
      error: err instanceof Error ? err.message : 'فشل إعادة جدولة الموعد.',
    };
  }
}

/**
 * Server Action: Create Walk-In (Unregistered) Patient
 * Creates a new patient in ERPNext and returns their resolved PAT-ID.
 */
export async function createWalkInPatientAction(input: CreateWalkInPatientInput) {
  await requireStaff('admin', 'receptionist');

  const validated = CreateWalkInPatientInputSchema.parse(input);

  // Build a deterministic email if none provided (phone-based, portal subdomain)
  const cleanPhone = validated.phone.replace(/[^0-9]/g, '');
  const resolvedEmail = validated.email?.trim() || `${cleanPhone}@portal.nutri-shift.com`;

  try {
    const syncResult = await syncMemberWithERPNext({
      email: resolvedEmail,
      name: validated.patientName,
      phone: validated.phone,
      country: validated.governorate || 'Egypt',
      sex: validated.sex,
      dob: validated.dob,
      custom_insurance_company: validated.insuranceCompany,
      custom_insurance_policy_no: validated.insurancePolicyNo,
      custom_insurance_code: validated.insuranceCode,
      custom_insurance_plan: validated.insurancePlan,
      custom_insurance_expiry: validated.insuranceExpiry,
      custom_job_company: validated.jobCompany,
      custom_referral_source: validated.referralSource,
    });

    const patientId = syncResult.patient?.name;
    if (!patientId) {
      throw new Error('Failed to register patient in ERPNext.');
    }

    revalidateTag('doctype-patient', { expire: 0 });

    return {
      success: true as const,
      patientId,
      patientName: syncResult.patient?.patient_name || validated.patientName,
      email: resolvedEmail,
      phone: validated.phone,
      sex: validated.sex,
      dob: validated.dob,
    };
  } catch (err: unknown) {
    console.error('[Create Walk-In Patient Error]:', err);
    return {
      success: false as const,
      error: err instanceof Error ? err.message : 'فشل تسجيل المريض.',
    };
  }
}


/**
 * Server Action: 1-Click Check-in or Appointment Status Update
 */
export async function updateAppointmentStatusAction(
  appointmentId: string,
  newStatus: 'Checked In' | 'Closed' | 'Cancelled' | 'No-Show' | 'Scheduled',
  positionInQueue?: number
) {
  const staff = await requireStaff('admin', 'receptionist');

  try {
    await updateAppointmentStatus(appointmentId, newStatus, {
      email: staff.email,
      role: staff.staffRole,
    }, positionInQueue);

    revalidatePath('/admin/appointments');
    revalidatePath('/admin/queue');
    revalidatePath('/admin/dashboard');

    return { success: true };
  } catch (err: unknown) {
    console.error('[Status Update Action Error]:', err);
    return {
      success: false,
      error: err instanceof Error ? err.message : 'فشل تحديث حالة الموعد.',
    };
  }
}

/**
 * Server Action: Filter & Query Appointments List
 */
export async function getAppointmentsListAction(filters?: AppointmentFilters): Promise<{
  success: boolean;
  appointments: TodayAppointmentItem[];
  error?: string;
}> {
  await requireStaff('admin', 'receptionist', 'dietitian');

  try {
    const appointments = await getAppointmentsList(filters);
    return { success: true, appointments };
  } catch (err: unknown) {
    console.error('[Get Appointments List Action Error]:', err);
    return {
      success: false,
      appointments: [],
      error: err instanceof Error ? err.message : 'فشل تحميل قائمة المواعيد.',
    };
  }
}

/**
 * Server Action: Upload / Attach Document to Patient Vault
 */
export async function uploadDocumentAction(data: {
  patientId: string;
  fileName: string;
  fileUrl: string;
  category?: string;
  status?: 'approved' | 'pending_review';
}) {
  const staff = await requireStaff('admin', 'receptionist', 'dietitian');

  try {
    const doc = await uploadVaultDocument(data, {
      email: staff.email,
      role: staff.staffRole,
    });

    revalidatePath('/admin/documents');
    revalidatePath('/admin/dashboard');

    return { success: true, document: doc };
  } catch (err: unknown) {
    console.error('[Upload Document Action Error]:', err);
    return {
      success: false,
      error: err instanceof Error ? err.message : 'فشل رفع المستند إلى الخزينة.',
    };
  }
}

/**
 * Server Action: Approve Diet Plan or Document in Vault
 */
export async function approveDocumentAction(documentId: string, patientId: string) {
  const staff = await requireStaff('admin', 'dietitian');

  try {
    await approveVaultDocument(documentId, patientId, {
      email: staff.email,
      role: staff.staffRole,
    });

    revalidatePath('/admin/documents');
    revalidatePath('/admin/dashboard');

    return { success: true };
  } catch (err: unknown) {
    console.error('[Approve Document Action Error]:', err);
    return {
      success: false,
      error: err instanceof Error ? err.message : 'فشل اعتماد المستند.',
    };
  }
}

/**
 * Server Action: Update Pre-configured Clinic Defaults (JSON config in ERPNext)
 */
export async function updateClinicDefaultsAction(updated: Partial<ClinicDefaults>) {
  const staff = await requireStaff('admin');

  try {
    const saved = await updateClinicDefaults(updated, {
      email: staff.email,
      role: staff.staffRole,
    });

    revalidatePath('/admin/settings');
    revalidatePath('/admin/appointments');
    revalidatePath('/admin/dashboard');

    return { success: true, defaults: saved };
  } catch (err: unknown) {
    console.error('[Update Clinic Defaults Action Error]:', err);
    return {
      success: false,
      error: err instanceof Error ? err.message : 'فشل حفظ إعدادات العيادة في ERPNext.',
    };
  }
}

/**
 * Server Action: Search Patients for Quick-Lookup and Command Palette
 */
export async function searchPatientsAction(query: string, limit: number = 10) {
  await requireStaff('admin', 'receptionist', 'dietitian');

  try {
    const patients = await searchPatients(query, limit);
    return { success: true as const, patients };
  } catch (err: unknown) {
    console.error('[Search Patients Action Error]:', err);
    return {
      success: false as const,
      patients: [],
      error: err instanceof Error ? err.message : 'فشل البحث عن المرضى.',
    };
  }
}

/**
 * Server Action: Get Recent Patients for Combobox Dropdown
 */
export async function getRecentPatientsAction(limit: number = 5) {
  await requireStaff('admin', 'receptionist', 'dietitian');

  try {
    const patients = await searchPatients('', limit);
    return { success: true as const, patients };
  } catch (err: unknown) {
    console.error('[Get Recent Patients Action Error]:', err);
    return {
      success: false as const,
      patients: [],
      error: err instanceof Error ? err.message : 'فشل جلب أحدث المرضى.',
    };
  }
}

/**
 * Server Action: Manual Subscription Tier Override (Admin Only)
 */
export async function overridePatientTierAction(input: TierOverrideInput) {
  const staff = await requireStaff('admin');

  try {
    const result = await overridePatientTier(input, {
      email: staff.email,
      role: staff.staffRole,
    });

    revalidatePath(`/admin/patients/${input.patientId}`);
    revalidatePath('/admin/patients');
    revalidatePath('/admin/dashboard');

    return {
      success: true as const,
      previousTier: result.previousTier,
      newTier: result.newTier,
    };
  } catch (err: unknown) {
    console.error('[Override Tier Action Error]:', err);
    return {
      success: false as const,
      error: err instanceof Error ? err.message : 'فشل تحديث باقة المريض.',
    };
  }
}

/**
 * Server Action: Update Catalog Item Groups & Subscription Package Codes
 */
export async function updateCatalogConfigAction(data: {
  allowedItemGroups: string[];
  excludedItemGroups: string[];
  subscriptionPackageItemCodes: string[];
  excludedItemCodePrefixes?: string[];
}) {
  const staff = await requireStaff('admin');
  const defaults = await getClinicDefaults();
  await updateClinicDefaults(
    {
      catalogConfig: {
        ...defaults.catalogConfig,
        allowedItemGroups: data.allowedItemGroups,
        excludedItemGroups: data.excludedItemGroups,
        subscriptionPackageItemCodes: data.subscriptionPackageItemCodes,
        excludedItemCodePrefixes: data.excludedItemCodePrefixes ?? defaults.catalogConfig.excludedItemCodePrefixes,
      },
    },
    { email: staff.email, role: staff.staffRole || 'admin' }
  );
  revalidatePath('/admin/settings');
  revalidatePath('/admin/appointments');
}

/**
 * Server Action: Update Practitioner -> Service Mapping
 */
export async function updatePractitionerServicesAction(data: Record<string, string[]>) {
  const staff = await requireStaff('admin');
  await updateClinicDefaults(
    {
      practitionerServices: data,
    },
    { email: staff.email, role: staff.staffRole || 'admin' }
  );
  revalidatePath('/admin/settings');
  revalidatePath('/admin/appointments');
}

/**
 * Server Action: Update Practitioner Pricing & Duration Overrides
 */
export async function updatePractitionerPricingAction(
  data: Record<string, Record<string, { rateEgp?: number; durationMinutes?: number }>>
) {
  const staff = await requireStaff('admin');
  await updateClinicDefaults(
    {
      practitionerPricing: data,
    },
    { email: staff.email, role: staff.staffRole || 'admin' }
  );
  revalidatePath('/admin/settings');
  revalidatePath('/admin/appointments');
}

// ============================================================================
// FINANCIAL & CASHIER DESK SERVER ACTIONS
// ============================================================================

/**
 * Server Action: Get Financial Overview Metrics (Revenue, Collections, Outstandings)
 */
export async function getFinancialOverviewAction(params?: { branch?: string }): Promise<{
  success: boolean;
  metrics: FinancialOverviewMetrics;
  error?: string;
}> {
  await requireStaff('admin', 'receptionist');
  try {
    const metrics = await getFinancialOverview(params?.branch);
    return { success: true, metrics };
  } catch (err: any) {
    console.error('[Financial Action] Error fetching overview:', err);
    return {
      success: false,
      metrics: {
        todayTotalCollected: 0,
        todayCashCollected: 0,
        todayCardCollected: 0,
        todayTransferCollected: 0,
        todayInsuranceCollected: 0,
        totalOutstandingAmount: 0,
        unpaidInvoicesCount: 0,
        monthToDateRevenue: 0,
        totalRefundsIssued: 0,
        currency: 'EGP',
      },
      error: err.message || 'Failed to fetch financial metrics',
    };
  }
}

/**
 * Server Action: Get Filterable Sales Invoices List
 */
export async function getSalesInvoicesListAction(filters?: {
  searchQuery?: string;
  status?: string;
  startDate?: string;
  endDate?: string;
  limit?: number;
}): Promise<{
  success: boolean;
  invoices: SalesInvoiceRecord[];
  error?: string;
}> {
  await requireStaff('admin', 'receptionist');
  try {
    const invoices = await getSalesInvoicesList(filters);
    return { success: true, invoices };
  } catch (err: any) {
    console.error('[Financial Action] Error fetching invoices list:', err);
    return { success: false, invoices: [], error: err.message || 'Failed to fetch invoices' };
  }
}

/**
 * Server Action: Record Front-Desk Payment in ERPNext (Payment Entry docstatus=1)
 */
export async function recordClinicPaymentAction(input: RecordPaymentInput): Promise<{
  success: boolean;
  paymentEntryId?: string;
  receiptData?: ReceiptData;
  error?: string;
}> {
  const staff = await requireStaff('admin', 'receptionist');
  const parsed = RecordPaymentInputSchema.safeParse(input);

  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message || 'بيانات السداد غير صحيحة',
    };
  }

  const { invoiceId, customerId, patientId, patientName, amount, modeOfPayment, referenceNo, idempotencyKey, notes } =
    parsed.data;

  // Idempotency check with Redis lock
  const isNew = await acquireIdempotencyLock(`payment:${idempotencyKey}`);
  if (!isNew) {
    return {
      success: false,
      error: 'تم تسجيل هذه المعاملة مسبقاً (معاملة مكررة).',
    };
  }

  try {
    const payload: Record<string, any> = {
      doctype: 'Payment Entry',
      payment_type: 'Receive',
      party_type: 'Customer',
      party: customerId,
      paid_amount: amount,
      received_amount: amount,
      mode_of_payment: modeOfPayment,
      reference_no: referenceNo || `PORTAL-RCPT-${Date.now().toString().slice(-6)}`,
      reference_date: new Date().toISOString().split('T')[0],
      docstatus: 1, // Directly submitted into accounting ledger
      remarks: `Desk Payment recorded by ${staff.name || staff.email}. ${notes || ''}`.trim(),
    };

    if (invoiceId) {
      payload.references = [
        {
          reference_doctype: 'Sales Invoice',
          reference_name: invoiceId,
          allocated_amount: amount,
        },
      ];
    }

    const erpResult = await erpnext.post<{ name: string }>(
      '/api/resource/Payment Entry',
      z.object({ name: z.string() }),
      payload,
      {
        apiKey: process.env.ERPNEXT_ADMIN_API_KEY,
        apiSecret: process.env.ERPNEXT_ADMIN_API_SECRET,
      }
    );

    // Revalidate caches
    revalidateTag('doctype-payment_entry', { expire: 0 });
    revalidateTag('doctype-sales_invoice', { expire: 0 });
    revalidatePath('/admin/financial');

    // Compile thermal receipt
    const receiptData = compileReceiptData({
      receiptNumber: erpResult.name || payload.reference_no,
      invoiceCode: invoiceId || undefined,
      patientName: patientName || customerId,
      patientCode: patientId || customerId,
      serviceDescription: invoiceId ? `سداد فاتورة ${invoiceId}` : 'سداد خدمات عيادة نيوتري شيفت',
      amount,
      currency: 'EGP',
      paymentMethod:
        modeOfPayment === 'Cash'
          ? 'نقداً'
          : modeOfPayment === 'Credit Card'
          ? 'بطاقة بنكية / فيزا'
          : modeOfPayment === 'Bank Transfer'
          ? 'تحويل بنكي / إنستاباي'
          : 'تأمين طبي',
      referenceNo: payload.reference_no,
      cashierName: staff.name || staff.email,
    });

    await logAudit({
      actor: staff.email,
      actorRole: staff.staffRole || 'receptionist',
      action: 'financial.payment_collected',
      targetType: 'PaymentEntry',
      targetId: erpResult.name,
      metadata: {
        invoiceId,
        customerId,
        amount,
        modeOfPayment,
        paymentEntryName: erpResult.name,
      },
    });

    return {
      success: true,
      paymentEntryId: erpResult.name,
      receiptData,
    };
  } catch (err: any) {
    console.error('[Financial Action] Failed to record payment in ERPNext:', err);
    return {
      success: false,
      error: err.message || 'فشل في حفظ قيد السداد في ERPNext. يرجى المحاولة مرة أخرى.',
    };
  }
}

/**
 * Server Action: Get Daily Shift Drawer Summary
 */
export async function getDailyShiftSummaryAction(params?: {
  date?: string;
  branch?: string;
}): Promise<{
  success: boolean;
  summary: ShiftCloseoutSummary;
  error?: string;
}> {
  await requireStaff('admin', 'receptionist');
  try {
    const summary = await getDailyShiftSummary(params?.date, params?.branch);
    return { success: true, summary };
  } catch (err: any) {
    console.error('[Financial Action] Error fetching shift summary:', err);
    return {
      success: false,
      summary: {
        date: params?.date || '',
        branchName: params?.branch || 'الفرع الرئيسي',
        shiftPeriod: 'full-day',
        expectedCash: 0,
        expectedCard: 0,
        expectedTransfer: 0,
        expectedInsurance: 0,
        totalCollected: 0,
        refundsTotal: 0,
        netTotal: 0,
        transactionCount: 0,
        transactions: [],
        isClosed: false,
      },
      error: err.message || 'Failed to fetch shift summary',
    };
  }
}

/**
 * Server Action: Close & Reconcile Daily Cashier Shift
 */
export async function closeDailyShiftAction(input: {
  date: string;
  branch: string;
  shiftPeriod: 'morning' | 'evening' | 'full-day';
  actualCountedCash: number;
  notes?: string;
}): Promise<{
  success: boolean;
  discrepancy: number;
  summary?: ShiftCloseoutSummary;
  error?: string;
}> {
  const staff = await requireStaff('admin', 'receptionist');
  try {
    const result = await saveDailyShiftCloseout({
      date: input.date,
      branchName: input.branch,
      shiftPeriod: input.shiftPeriod,
      actualCountedCash: input.actualCountedCash,
      notes: input.notes,
      closedBy: staff.name || staff.email,
    });
    revalidatePath('/admin/financial');
    return {
      success: true,
      discrepancy: result.discrepancy,
      summary: result.summary,
    };
  } catch (err: any) {
    console.error('[Financial Action] Error closing daily shift:', err);
    return {
      success: false,
      discrepancy: 0,
      error: err.message || 'فشل في إغلاق الوردية وحفظ التقرير.',
    };
  }
}

/**
 * Server Action: Issue ERPNext Credit Note / Return Invoice (Admin strictly required)
 */
export async function issueInvoiceRefundAction(input: {
  invoiceId: string;
  amount: number;
  reason: string;
  idempotencyKey: string;
}): Promise<{
  success: boolean;
  creditNoteId?: string;
  refundAmount?: number;
  currency?: string;
  error?: string;
}> {
  const staff = await requireStaff('admin'); // Strictly Admin!
  try {
    const result = await issueRefund({
      invoiceId: input.invoiceId,
      amount: input.amount,
      reason: input.reason,
      idempotencyKey: input.idempotencyKey,
      requestedBy: staff.name || staff.email,
    });

    await logAudit({
      actor: staff.email,
      actorRole: staff.staffRole || 'admin',
      action: 'financial.refund_issued',
      targetType: 'SalesInvoice',
      targetId: input.invoiceId,
      metadata: {
        invoiceId: input.invoiceId,
        amount: input.amount,
        reason: input.reason,
        creditNoteId: result.creditNoteId,
      },
    });

    revalidateTag('doctype-sales_invoice', { expire: 0 });
    revalidatePath('/admin/financial');

    return {
      success: true,
      creditNoteId: result.creditNoteId,
      refundAmount: result.refundAmount,
      currency: result.currency,
    };
  } catch (err: any) {
    console.error('[Financial Action] Error issuing credit note / refund:', err);
    return {
      success: false,
      error: err.message || 'فشل في إصدار الإشعار الدائن في ERPNext.',
    };
  }
}

