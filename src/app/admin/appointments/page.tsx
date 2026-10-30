import React from 'react';
import { requireStaff } from '@/lib/auth/guards';
import { getClinicDefaults } from '@/modules/admin/clinic-settings';
import { getTodayAppointments } from '@/modules/admin/appointment-desk';
import { QuickBookingForm } from '@/components/admin/QuickBookingForm';
import { AppointmentStatusBtn } from '@/components/admin/AppointmentStatusBtn';
import { Calendar, Clock, User, Phone, CalendarDays, CheckCircle2 } from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Table, TableHeader, TableBody, TableHead, TableRow, TableCell } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';

export default async function AppointmentsDeskPage() {
  await requireStaff('admin', 'receptionist');

  const [defaults, appointments] = await Promise.all([
    getClinicDefaults(),
    getTodayAppointments(),
  ]);

  const checkedInCount = appointments.filter((a) => a.status === 'Checked In').length;
  const pendingCount = appointments.filter((a) => a.status === 'Scheduled' || a.status === 'Open').length;
  const noShowCount = appointments.filter((a) => a.status === 'No-Show').length;

  return (
    <div className="space-y-6">
      {/* Page Header with Clinical Identity & Quick Stats */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-slate-200/80">
        <div>
          <h1 className="text-xl lg:text-2xl font-bold text-slate-900 flex items-center gap-2.5">
            <Calendar className="w-5 h-5 text-emerald-600 shrink-0" />
            <span>مكتب الاستقبال وإدارة الحجوزات</span>
          </h1>
          <p className="text-xs lg:text-sm text-slate-500 mt-2 leading-relaxed">
            تسجيل فوري للمرضى ومتابعة حضور اليوم في فرع <strong className="text-slate-800 font-semibold">{defaults.defaultClinicBranch}</strong>
          </p>
        </div>

        {/* Quick Stats Pills */}
        <div className="flex items-center gap-2.5">
          <div className="px-3.5 py-2 rounded-xl bg-white border border-slate-200 shadow-xs flex items-center gap-2 text-xs">
            <span className="text-slate-500 font-medium">مواعيد اليوم:</span>
            <span className="font-bold text-slate-900 font-mono text-sm">{appointments.length}</span>
          </div>

          <div className="px-3.5 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 flex items-center gap-2 text-xs">
            <span className="font-medium">تم الحضور:</span>
            <span className="font-bold font-mono text-sm">{checkedInCount}</span>
          </div>

          <div className="px-3.5 py-2 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 flex items-center gap-2 text-xs">
            <span className="font-medium">في الانتظار:</span>
            <span className="font-bold font-mono text-sm">{pendingCount}</span>
          </div>

          {noShowCount > 0 && (
            <div className="px-3.5 py-2 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 flex items-center gap-2 text-xs">
              <span className="font-medium">لم يحضر:</span>
              <span className="font-bold font-mono text-sm">{noShowCount}</span>
            </div>
          )}
        </div>
      </div>

      {/* 2-Column Split Desk Architecture */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 xl:gap-8 items-start">
        {/* Right Column: Quick Booking Form (5 Cols) */}
        <div className="xl:col-span-5 xl:sticky xl:top-20">
          <QuickBookingForm defaults={defaults} />
        </div>

        {/* Left Column: Today's Appointments Schedule Table (7 Cols) */}
        <div className="xl:col-span-7">
          <Card className="bg-white border-slate-200/90 shadow-xs">
            <CardHeader className="flex flex-row items-center justify-between border-b border-slate-100 p-6 pb-4">
              <div className="space-y-1.5">
                <CardTitle className="text-base text-slate-900 flex items-center gap-2">
                  <CalendarDays className="w-4 h-4 text-emerald-600" />
                  جدول مواعيد اليوم المسجلة
                </CardTitle>
                <CardDescription className="text-xs text-slate-500">
                  تحديث فوري للحالة بنقرة واحدة (Check-in / تم الحضور)
                </CardDescription>
              </div>
              <Badge variant="gold" className="text-xs px-2.5 py-0.5 font-mono">
                {appointments.length} مواعيد
              </Badge>
            </CardHeader>

            <CardContent className="p-0">
              {appointments.length === 0 ? (
                <div className="text-center py-16 px-4 space-y-3.5">
                  <div className="w-14 h-14 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto border border-emerald-100 shadow-xs">
                    <CalendarDays className="w-6 h-6" />
                  </div>
                  <div className="text-sm font-bold text-slate-800">لا توجد مواعيد مسجلة اليوم حتى الآن</div>
                  <p className="text-xs text-slate-500 max-w-sm mx-auto leading-relaxed">
                    استخدم نموذج الحجز الفوري على اليمين لتسجيل موعد جديد لكشف أولي أو متابعة.
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader className="bg-slate-50/80">
                      <TableRow>
                        <TableHead className="pr-6 text-xs font-semibold text-slate-600">اسم المريض</TableHead>
                        <TableHead className="text-xs font-semibold text-slate-600">الوقت</TableHead>
                        <TableHead className="text-xs font-semibold text-slate-600">الطبيب</TableHead>
                        <TableHead className="text-xs font-semibold text-slate-600">الحالة</TableHead>
                        <TableHead className="text-xs font-semibold text-slate-600">ملاحظات</TableHead>
                        <TableHead className="pl-6 text-left text-xs font-semibold text-slate-600">الإجراء</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {appointments.map((appt) => (
                        <TableRow key={appt.id} className="hover:bg-slate-50/80 transition-colors">
                          <TableCell className="pr-6 font-medium">
                            <div className="font-semibold text-sm text-slate-900">{appt.patientName}</div>
                            <div className="text-[11px] text-slate-400 font-mono">{appt.patientId}</div>
                          </TableCell>
                          <TableCell className="text-slate-700">
                            <div className="flex items-center gap-1.5 font-mono text-emerald-700 font-medium text-xs">
                              <Clock className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                              <span>{appt.appointmentTime || '--:--'}</span>
                            </div>
                          </TableCell>
                          <TableCell className="text-xs text-slate-700 font-medium">
                            {appt.practitionerName}
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-1.5 flex-wrap">
                              {appt.queueSequence ? (
                                <span className="inline-flex items-center px-1.5 py-0.5 rounded-md text-[10px] font-mono font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                                  #{appt.queueSequence}
                                </span>
                              ) : null}
                              <Badge
                                variant={appt.status === 'Checked In' ? 'default' : 'secondary'}
                                className="text-[11px]"
                              >
                                {appt.status === 'Checked In'
                                  ? 'تم الحضور'
                                  : appt.status === 'Scheduled'
                                  ? 'مجدول'
                                  : appt.status === 'Open'
                                  ? 'في الانتظار'
                                  : appt.status}
                              </Badge>
                            </div>
                          </TableCell>
                          <TableCell className="text-slate-500 text-xs font-sans max-w-[120px] truncate">
                            {appt.notes || '—'}
                          </TableCell>
                          <TableCell className="pl-6 text-left">
                            <AppointmentStatusBtn
                              appointmentId={appt.id}
                              currentStatus={appt.status}
                            />
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
