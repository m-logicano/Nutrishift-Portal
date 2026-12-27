'use client';

import React, { useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams, usePathname } from 'next/navigation';
import {
  User,
  Phone,
  Mail,
  ChevronLeft,
  ChevronRight,
  Eye,
  Calendar,
  CalendarPlus,
  Loader2,
  Trash2,
  UserCheck,
  UserX,
} from 'lucide-react';
import type { AdminUiLocale } from '@/config/locale';
import { getPatientProfileCopy } from '@/copy/patient-profile';
import type { PatientDoc } from '@/lib/erpnext/types';
import type { ClinicDefaults } from '@/modules/admin/clinic-settings.types';
import type { CustomerSubscriptionRecord } from '@/modules/subscriptions/domain/customer-subscription.port';
import type { SelectedPatient } from './PatientSearchCombobox';
import { QuickAppointmentDialog } from './QuickAppointmentDialog';
import { DeletePatientDialog } from './patients/DeletePatientDialog';
import { DeactivatePatientDialog } from './patients/DeactivatePatientDialog';
import { formatDateDDMMYYYY } from '@/lib/timezone';
import { SubscriptionStatusBadge } from '@/components/subscriptions/SubscriptionStatusBadge';
import { PatientProfileLink } from './PatientProfileLink';
import { Card } from '@/components/ui/card';
import {
  Table,
  TableHeader,
  TableBody,
  TableHead,
  TableRow,
  TableCell,
} from '@/components/ui/table';
import { Button } from '@/components/ui/button';

interface PatientDirectoryTableProps {
  patients: PatientDoc[];
  subscriptionsByCustomer?: Record<string, CustomerSubscriptionRecord>;
  total: number;
  page: number;
  pageSize: number;
  defaults?: ClinicDefaults;
  canDeletePatient?: boolean;
  canDeactivatePatient?: boolean;
  locale?: AdminUiLocale;
}

export function PatientDirectoryTable({
  patients,
  subscriptionsByCustomer,
  total,
  page,
  pageSize,
  defaults,
  canDeletePatient = false,
  canDeactivatePatient = false,
  locale = 'ar',
}: PatientDirectoryTableProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();
  const lifecycleCopy = getPatientProfileCopy(locale).lifecycle.actions;

  // Quick appointment modal state
  const [appointmentDialogOpen, setAppointmentDialogOpen] = useState(false);
  const [patientForAppointment, setPatientForAppointment] = useState<SelectedPatient | null>(null);

  // Lifecycle modals state
  const [patientForDelete, setPatientForDelete] = useState<PatientDoc | null>(null);
  const [patientForDeactivate, setPatientForDeactivate] = useState<PatientDoc | null>(null);

  const totalPages = Math.ceil(total / pageSize);
  const startCount = total === 0 ? 0 : page * pageSize + 1;
  const endCount = Math.min((page + 1) * pageSize, total);

  const goToPage = (newPage: number) => {
    const params = new URLSearchParams(searchParams.toString());
    if (newPage > 0) {
      params.set('page', newPage.toString());
    } else {
      params.delete('page');
    }

    startTransition(() => {
      router.push(`${pathname}?${params.toString()}`);
    });
  };

  const handleOpenAppointment = (patient: PatientDoc) => {
    setPatientForAppointment({
      patientId: patient.name,
      patientName: patient.patient_name || patient.name,
      email: patient.email || '',
      phone: patient.mobile || '',
    });
    setAppointmentDialogOpen(true);
  };

  return (
    <>
      <Card className="overflow-hidden flex flex-col border border-slate-200/90 shadow-xs bg-white rounded-2xl">
        {/* Table Content */}
        <div className="overflow-x-auto min-h-[300px]">
          {patients.length === 0 ? (
            <div className="text-center py-16 px-4 space-y-3">
              <div className="w-14 h-14 rounded-2xl bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-600 mx-auto">
                <User className="w-7 h-7" />
              </div>
              <h3 className="text-base font-bold text-slate-900">لا يوجد مرضى مطابقين للبحث</h3>
              <p className="text-xs text-slate-600 max-w-sm mx-auto leading-relaxed">
                تأكد من صحة رقم الهاتف، البريد، أو كود المريض، أو جرب إزالة الفلاتر النشطة.
              </p>
            </div>
          ) : (
            <Table>
              <TableHeader className="bg-slate-100/90 border-b border-slate-200">
                <TableRow className="hover:bg-transparent">
                  <TableHead className="text-right py-4 pr-6 pl-4 text-slate-900 font-extrabold text-xs uppercase tracking-wider">
                    المريض
                  </TableHead>
                  <TableHead className="text-right py-4 px-4 text-slate-900 font-extrabold text-xs uppercase tracking-wider">
                    بيانات التواصل
                  </TableHead>
                  <TableHead className="text-right py-4 px-4 text-slate-900 font-extrabold text-xs uppercase tracking-wider">
                    باقة الاشتراك
                  </TableHead>
                  <TableHead className="text-right py-4 px-4 text-slate-900 font-extrabold text-xs uppercase tracking-wider">
                    الحالة
                  </TableHead>
                  <TableHead className="text-right py-4 px-4 text-slate-900 font-extrabold text-xs uppercase tracking-wider">
                    تاريخ التسجيل
                  </TableHead>
                  <TableHead className="text-left py-4 pl-6 pr-4 text-slate-900 font-extrabold text-xs uppercase tracking-wider">
                    إجراءات
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody className="divide-y divide-slate-100 font-sans">
                {patients.map((patient) => {
                  const isActive = (patient.status || 'Active').toLowerCase() === 'active';

                  return (
                    <TableRow
                      key={patient.name}
                      className="hover:bg-emerald-50/20 transition-colors group cursor-pointer"
                      onClick={() =>
                        router.push(`/admin/patients/${encodeURIComponent(patient.name)}`)
                      }
                    >
                      {/* Patient Name & ID */}
                      <TableCell className="py-4.5 pr-6 pl-4">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-50 to-teal-100 border border-emerald-200/90 flex items-center justify-center text-emerald-800 font-bold group-hover:from-emerald-600 group-hover:to-teal-700 group-hover:text-white group-hover:border-emerald-600 transition-all shadow-2xs shrink-0">
                            <User className="w-5 h-5" />
                          </div>
                          <div>
                            <div className="font-bold text-slate-950 group-hover:text-emerald-800 transition text-sm">
                              <PatientProfileLink
                                patientId={patient.name}
                                patientName={patient.patient_name || patient.name}
                                patientPhone={patient.mobile}
                                patientEmail={patient.email}
                                className="font-bold text-slate-950 group-hover:text-emerald-800 transition text-sm"
                              />
                            </div>
                            <div className="text-xs text-slate-600 font-mono flex items-center gap-1.5 mt-1">
                              <span className="bg-slate-100 text-slate-700 font-semibold px-1.5 py-0.5 rounded border border-slate-200 text-[11px]">
                                {patient.name}
                              </span>
                              {patient.sex && <span className="text-slate-600 font-medium">• {patient.sex}</span>}
                            </div>
                          </div>
                        </div>
                      </TableCell>

                      {/* Contact Info */}
                      <TableCell className="py-4.5 px-4 text-xs">
                        <div className="space-y-1.5">
                          {patient.mobile ? (
                            <div className="flex items-center gap-1.5 text-slate-900 font-bold font-mono">
                              <Phone className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                              <span>{patient.mobile}</span>
                            </div>
                          ) : (
                            <span className="text-slate-500 font-medium italic">بدون هاتف</span>
                          )}
                          {patient.email ? (
                            <div className="flex items-center gap-1.5 text-slate-700 font-medium">
                              <Mail className="w-3.5 h-3.5 text-slate-600 shrink-0" />
                              <span className="truncate max-w-[200px]" title={patient.email}>
                                {patient.email}
                              </span>
                            </div>
                          ) : null}
                        </div>
                      </TableCell>

                      {/* Subscription Tier Badge & Expiry (Customer-owned Subscription) */}
                      <TableCell className="py-4.5 px-4">
                        {(() => {
                          const customerSub = patient.customer
                            ? subscriptionsByCustomer?.[patient.customer]
                            : undefined;
                          const displayTier =
                            customerSub && customerSub.tier !== 'free'
                              ? customerSub.tier
                              : patient.custom_subscription_tier || 'free';
                          return (
                            <div className="flex flex-col items-start gap-1">
                              <SubscriptionStatusBadge
                                tier={displayTier}
                                size="sm"
                                locale="ar"
                              />
                              {customerSub?.expiresAt && (
                                <span className="text-[10px] text-slate-500 font-mono">
                                  ينتهي: {formatDateDDMMYYYY(customerSub.expiresAt)}
                                </span>
                              )}
                            </div>
                          );
                        })()}
                      </TableCell>

                      {/* Status Badge */}
                      <TableCell className="py-4.5 px-4">
                        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-xs font-bold shadow-2xs">
                          <span
                            className={`w-2 h-2 rounded-full ${
                              isActive ? 'bg-emerald-600 animate-pulse' : 'bg-slate-400'
                            }`}
                          />
                          <span className={isActive ? 'text-emerald-900' : 'text-slate-700'}>
                            {isActive ? 'نشط' : patient.status || 'معطل'}
                          </span>
                        </div>
                      </TableCell>

                      {/* Creation Date */}
                      <TableCell className="py-4.5 px-4 text-xs font-mono font-bold text-slate-800">
                        <div className="flex items-center gap-1.5">
                          <Calendar className="w-3.5 h-3.5 text-slate-600 shrink-0" />
                          <span>{formatDateDDMMYYYY(patient.creation)}</span>
                        </div>
                      </TableCell>

                      {/* Actions: Slightly Larger Icon-Only Buttons with Hover Tooltips */}
                      <TableCell className="py-4.5 pl-6 pr-4 text-left" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-end gap-2">
                          {/* 1. Create Appointment Button */}
                          <div className="relative group/tip">
                            <button
                              type="button"
                              disabled={!isActive}
                              onClick={() => handleOpenAppointment(patient)}
                              className={
                                isActive
                                  ? 'w-10 h-10 rounded-xl bg-emerald-50 hover:bg-emerald-600 text-emerald-800 hover:text-white border border-emerald-300 hover:border-emerald-600 shadow-2xs transition-all flex items-center justify-center cursor-pointer focus:outline-none focus:ring-2 focus:ring-emerald-500/20 active:scale-95'
                                  : 'w-10 h-10 rounded-xl bg-slate-100 text-slate-400 border border-slate-200 flex items-center justify-center cursor-not-allowed opacity-60'
                              }
                              aria-label={
                                isActive
                                  ? `حجز موعد للمريض ${patient.patient_name || patient.name}`
                                  : lifecycleCopy.bookDisabledTooltip
                              }
                              title={isActive ? 'حجز موعد جديد للمريض' : lifecycleCopy.bookDisabledTooltip}
                            >
                              <CalendarPlus
                                className={
                                  isActive
                                    ? 'w-5 h-5 text-emerald-800 group-hover/tip:text-white transition-colors'
                                    : 'w-5 h-5 text-slate-400'
                                }
                              />
                            </button>
                            {/* Sleek Tooltip on Hover */}
                            <div className="pointer-events-none absolute bottom-full mb-2 left-1/2 -translate-x-1/2 hidden group-hover/tip:flex flex-col items-center z-30 transition-all duration-150">
                              <span className="whitespace-nowrap rounded-lg bg-slate-950 px-2.5 py-1 text-[11px] font-bold text-white shadow-lg">
                                {isActive ? 'حجز موعد جديد' : lifecycleCopy.bookDisabledTooltip}
                              </span>
                              <span className="w-2 h-2 -mt-1 rotate-45 bg-slate-950"></span>
                            </div>
                          </div>

                          {/* 2. View Profile Button */}
                          <div className="relative group/tip">
                            <Link
                              href={`/admin/patients/${encodeURIComponent(patient.name)}`}
                              className="w-10 h-10 rounded-xl bg-slate-100 hover:bg-emerald-600 text-slate-800 hover:text-white border border-slate-300 hover:border-emerald-600 shadow-2xs transition-all flex items-center justify-center focus:outline-none focus:ring-2 focus:ring-emerald-500/20 active:scale-95"
                              aria-label={`عرض الملف الطبي للمريض ${patient.patient_name || patient.name}`}
                              title="عرض ملف المريض"
                            >
                              <Eye className="w-5 h-5 text-slate-800 group-hover/tip:text-white transition-colors" />
                            </Link>
                            {/* Sleek Tooltip on Hover */}
                            <div className="pointer-events-none absolute bottom-full mb-2 left-1/2 -translate-x-1/2 hidden group-hover/tip:flex flex-col items-center z-30 transition-all duration-150">
                              <span className="whitespace-nowrap rounded-lg bg-slate-950 px-2.5 py-1 text-[11px] font-bold text-white shadow-lg">
                                عرض ملف المريض
                              </span>
                              <span className="w-2 h-2 -mt-1 rotate-45 bg-slate-950"></span>
                            </div>
                          </div>

                          {/* 3. Deactivate / Reactivate Button */}
                          {canDeactivatePatient && (
                            <div className="relative group/tip">
                              <button
                                type="button"
                                onClick={() => setPatientForDeactivate(patient)}
                                className={
                                  isActive
                                    ? 'w-10 h-10 rounded-xl bg-amber-50 hover:bg-amber-600 text-amber-800 hover:text-white border border-amber-300 hover:border-amber-600 shadow-2xs transition-all flex items-center justify-center cursor-pointer focus:outline-none focus:ring-2 focus:ring-amber-500/20 active:scale-95'
                                    : 'w-10 h-10 rounded-xl bg-emerald-50 hover:bg-[#1C3B2B] text-[#1C3B2B] hover:text-white border border-emerald-300 hover:border-[#1C3B2B] shadow-2xs transition-all flex items-center justify-center cursor-pointer focus:outline-none focus:ring-2 focus:ring-emerald-500/20 active:scale-95'
                                }
                                aria-label={
                                  isActive
                                    ? lifecycleCopy.deactivateAria(patient.patient_name || patient.name)
                                    : lifecycleCopy.reactivateAria(patient.patient_name || patient.name)
                                }
                                title={
                                  isActive
                                    ? lifecycleCopy.deactivateTooltip
                                    : lifecycleCopy.reactivateTooltip
                                }
                              >
                                {isActive ? (
                                  <UserX className="w-5 h-5 text-amber-800 group-hover/tip:text-white transition-colors" />
                                ) : (
                                  <UserCheck className="w-5 h-5 text-[#1C3B2B] group-hover/tip:text-white transition-colors" />
                                )}
                              </button>
                              <div className="pointer-events-none absolute bottom-full mb-2 left-1/2 -translate-x-1/2 hidden group-hover/tip:flex flex-col items-center z-30 transition-all duration-150">
                                <span className="whitespace-nowrap rounded-lg bg-slate-950 px-2.5 py-1 text-[11px] font-bold text-white shadow-lg">
                                  {isActive
                                    ? lifecycleCopy.deactivateTooltip
                                    : lifecycleCopy.reactivateTooltip}
                                </span>
                                <span className="w-2 h-2 -mt-1 rotate-45 bg-slate-950"></span>
                              </div>
                            </div>
                          )}

                          {/* 4. Delete Patient Button */}
                          {canDeletePatient && (
                            <div className="relative group/tip">
                              <button
                                type="button"
                                onClick={() => setPatientForDelete(patient)}
                                className="w-10 h-10 rounded-xl bg-rose-50 hover:bg-rose-600 text-rose-700 hover:text-white border border-rose-200 hover:border-rose-600 shadow-2xs transition-all flex items-center justify-center cursor-pointer focus:outline-none focus:ring-2 focus:ring-rose-500/20 active:scale-95"
                                aria-label={lifecycleCopy.deleteAria(patient.patient_name || patient.name)}
                                title={lifecycleCopy.deleteTooltip}
                              >
                                <Trash2 className="w-5 h-5 text-rose-700 group-hover/tip:text-white transition-colors" />
                              </button>
                              <div className="pointer-events-none absolute bottom-full mb-2 left-1/2 -translate-x-1/2 hidden group-hover/tip:flex flex-col items-center z-30 transition-all duration-150">
                                <span className="whitespace-nowrap rounded-lg bg-slate-950 px-2.5 py-1 text-[11px] font-bold text-white shadow-lg">
                                  {lifecycleCopy.deleteTooltip}
                                </span>
                                <span className="w-2 h-2 -mt-1 rotate-45 bg-slate-950"></span>
                              </div>
                            </div>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </div>

        {/* Pagination Footer */}
        <div className="border-t border-slate-200 bg-slate-50/90 px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs font-semibold text-slate-700">
          <div>
            عرض <strong className="text-slate-950 font-black">{startCount}</strong> إلى{' '}
            <strong className="text-slate-950 font-black">{endCount}</strong> من إجمالي{' '}
            <strong className="text-emerald-800 font-black">{total}</strong> مريض
          </div>

          <div className="flex items-center gap-2">
            {isPending && <Loader2 className="w-4 h-4 text-emerald-600 animate-spin ml-2" />}

            <Button
              variant="outline"
              size="sm"
              onClick={() => goToPage(page - 1)}
              disabled={page <= 0 || isPending}
              className="gap-1 text-xs font-bold border-slate-300 text-slate-800 hover:bg-slate-200/80 shadow-2xs"
            >
              <ChevronRight className="w-4 h-4" />
              <span>السابق</span>
            </Button>

            <span className="px-2 font-mono font-bold text-slate-900">
              {page + 1} / {Math.max(1, totalPages)}
            </span>

            <Button
              variant="outline"
              size="sm"
              onClick={() => goToPage(page + 1)}
              disabled={page + 1 >= totalPages || isPending}
              className="gap-1 text-xs font-bold border-slate-300 text-slate-800 hover:bg-slate-200/80 shadow-2xs"
            >
              <span>التالي</span>
              <ChevronLeft className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </Card>

      {/* Appointment Booking Dialog */}
      {defaults && (
        <QuickAppointmentDialog
          open={appointmentDialogOpen}
          onOpenChange={setAppointmentDialogOpen}
          defaults={defaults}
          initialPatient={patientForAppointment}
          onAppointmentBooked={() => {
            router.refresh();
          }}
        />
      )}

      {/* Delete Patient Dialog */}
      {patientForDelete && (
        <DeletePatientDialog
          open={Boolean(patientForDelete)}
          onOpenChange={(open) => {
            if (!open) setPatientForDelete(null);
          }}
          patientId={patientForDelete.name}
          patientName={patientForDelete.patient_name || patientForDelete.name}
          expectedModified={patientForDelete.modified}
          canDeactivate={canDeactivatePatient}
          locale={locale}
          onDeleted={() => {
            router.refresh();
          }}
          onRequestDeactivate={() => {
            const target = patientForDelete;
            setPatientForDelete(null);
            setPatientForDeactivate(target);
          }}
        />
      )}

      {/* Deactivate / Reactivate Account Dialog */}
      {patientForDeactivate && (
        <DeactivatePatientDialog
          open={Boolean(patientForDeactivate)}
          onOpenChange={(open) => {
            if (!open) setPatientForDeactivate(null);
          }}
          patientId={patientForDeactivate.name}
          patientName={patientForDeactivate.patient_name || patientForDeactivate.name}
          currentStatus={patientForDeactivate.status || 'Active'}
          expectedModified={patientForDeactivate.modified}
          locale={locale}
          onCompleted={() => {
            router.refresh();
          }}
        />
      )}
    </>
  );
}
