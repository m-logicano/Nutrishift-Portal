import React from 'react';
import Link from 'next/link';
import { requireStaff } from '@/lib/auth/guards';
import { getTodayAppointments } from '@/modules/admin/appointment-desk';
import { listVaultDocuments } from '@/modules/admin/document-vault';
import { getClinicDefaults, getPrimaryBranch } from '@/modules/admin/clinic-settings';
import { AppointmentStatusBtn } from '@/components/admin/AppointmentStatusBtn';
import { formatTime12h } from '@/lib/formatters/time';
import { ApproveDocumentBtn } from '@/components/admin/ApproveDocumentBtn';
import { PatientProfileLink } from '@/components/admin/PatientProfileLink';
import {
  CalendarDays,
  Clock,
  User,
  FileCheck2,
  PlusCircle,
  FileText,
  Sliders,
  ChevronLeft,
  Hospital,
  CheckCircle2,
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

export default async function AdminDashboardPage() {
  const staff = await requireStaff();

  const [appointments, vaultDocs, defaults] = await Promise.all([
    getTodayAppointments(),
    listVaultDocuments(),
    getClinicDefaults(),
  ]);

  const primaryBranch = getPrimaryBranch(defaults);

  const pendingDocs = vaultDocs.filter((d) => d.status === 'pending_review');

  return (
    <div className="space-y-8">
      {/* 1. Clinical Light Hero Banner */}
      <div className="relative overflow-hidden rounded-2xl border border-emerald-100 bg-gradient-to-l from-emerald-50 via-teal-50/30 to-white p-6 lg:p-8 shadow-xs">
        <div className="absolute -left-12 -top-12 h-48 w-48 rounded-full bg-emerald-500/5 blur-2xl pointer-events-none" />
        <div className="absolute -right-12 -bottom-12 h-48 w-48 rounded-full bg-amber-500/5 blur-2xl pointer-events-none" />

        <div className="relative flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2.5">
            <div className="flex items-center gap-2">
              <span className="relative flex h-2.5 w-2.5">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-600"></span>
              </span>
              <span className="text-xs font-semibold text-emerald-700 tracking-wider uppercase">
                مكتب الاستقبال والإدارة النشط
              </span>
              <Badge variant="gold" className="text-[10px] mr-1">
                عيادة التغذية المعتمدة
              </Badge>
            </div>

            <h1 className="text-2xl lg:text-3xl font-extrabold text-slate-900 tracking-tight flex items-center gap-2">
              <span>مرحباً بك،</span>
              <bdi className="text-emerald-800">{staff.name || 'عضو الفريق'}</bdi>
              <span>👋</span>
            </h1>

            <p className="text-sm text-slate-600 max-w-2xl leading-relaxed">
              الفرع المعتمد: <strong className="text-slate-900 font-semibold">{primaryBranch.nameAr}</strong> — دوام اليوم من{' '}
              <span className="text-emerald-700 font-mono font-medium">{primaryBranch.workingHoursStart}</span> حتى{' '}
              <span className="text-emerald-700 font-mono font-medium">{primaryBranch.workingHoursEnd}</span> ({defaults.defaultAppointmentDurationMinutes} دقيقة / كشف)
            </p>
          </div>

          {/* Quick Actions using canonical shadcn Buttons */}
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <Button variant="default" asChild className="gap-2 font-semibold shadow-sm">
              <Link href="/admin/appointments">
                <PlusCircle className="w-4 h-4" />
                <span>حجز موعد جديد</span>
              </Link>
            </Button>

            <Button variant="secondary" asChild className="gap-2">
              <Link href="/admin/documents">
                <FileText className="w-4 h-4 text-amber-600" />
                <span>رفع مستند</span>
              </Link>
            </Button>

            {staff.staffRole === 'admin' && (
              <Button variant="outline" asChild className="gap-2">
                <Link href="/admin/settings">
                  <Sliders className="w-4 h-4 text-purple-600" />
                  <span>القيم الافتراضية</span>
                </Link>
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* 2. KPI Cards (Canonical shadcn <Card>) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* KPI 1: Today's Appointments */}
        <Card className="hover:border-emerald-300 transition-all duration-200">
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-xs font-medium text-slate-500">
              مواعيد اليوم
            </CardTitle>
            <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center border border-emerald-200">
              <CalendarDays className="w-4 h-4" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-slate-900 font-sans">{appointments.length}</div>
            <p className="text-xs text-slate-500 mt-1">حجوزات مسجلة على نظام العيادة</p>
          </CardContent>
        </Card>

        {/* KPI 2: Pending Plans */}
        <Card className="hover:border-amber-300 transition-all duration-200">
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-xs font-medium text-slate-500">
              خطط بانتظار المراجعة
            </CardTitle>
            <div className="w-8 h-8 rounded-lg bg-amber-50 text-amber-700 flex items-center justify-center border border-amber-200">
              <FileCheck2 className="w-4 h-4" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-amber-700 font-sans">
              {pendingDocs.length}
            </div>
            <p className="text-xs text-slate-500 mt-1">
              تم استلامها من تطبيق الخطط الخارجي
            </p>
          </CardContent>
        </Card>

        {/* KPI 3: Duty Dietitians */}
        <Card className="hover:border-teal-300 transition-all duration-200">
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-xs font-medium text-slate-500">
              الأطباء المناوبين
            </CardTitle>
            <div className="w-8 h-8 rounded-lg bg-teal-50 text-teal-700 flex items-center justify-center border border-teal-200">
              <User className="w-4 h-4" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-slate-900 font-sans">
              {defaults.activePractitioners.filter((p) => p.active).length}
            </div>
            <p className="text-xs text-slate-500 mt-1">استشاريين تغذية متاحين اليوم</p>
          </CardContent>
        </Card>

        {/* KPI 4: Clinic Info */}
        <Card className="hover:border-purple-300 transition-all duration-200">
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-xs font-medium text-slate-500">
              الفرع ونظام العمل
            </CardTitle>
            <div className="w-8 h-8 rounded-lg bg-purple-50 text-purple-700 flex items-center justify-center border border-purple-200">
              <Hospital className="w-4 h-4" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-sm font-bold text-slate-900 truncate">
              {primaryBranch.nameAr}
            </div>
            <div className="flex items-center gap-2 mt-1">
              <Badge variant="outline" className="text-[10px] text-purple-700 bg-purple-50 border-purple-200">
                مقر العيادة
              </Badge>
              <span className="text-xs text-slate-500 font-mono">
                {primaryBranch.workingHoursStart} - {primaryBranch.workingHoursEnd}
              </span>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* 3. Action Grid: Today's Appointments & Pending Plans */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left 2 Cols: Today's Appointments */}
        <div className="lg:col-span-2 space-y-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between border-b border-slate-100 pb-4">
              <div className="space-y-1">
                <CardTitle className="text-lg text-slate-900 flex items-center gap-2">
                  <CalendarDays className="w-5 h-5 text-emerald-600" />
                  مواعيد اليوم (مكتب الاستقبال)
                </CardTitle>
                <CardDescription className="text-xs text-slate-500">
                  قائمة الحجوزات والمتابعات المسجلة لهذا اليوم.
                </CardDescription>
              </div>

              <Button variant="ghost" size="sm" asChild className="gap-1 text-xs">
                <Link href="/admin/appointments">
                  <span>عرض الجدول الكامل</span>
                  <ChevronLeft className="w-3.5 h-3.5" />
                </Link>
              </Button>
            </CardHeader>

            <CardContent className="pt-4">
              {appointments.length === 0 ? (
                <div className="text-center py-10 space-y-3">
                  <div className="w-12 h-12 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto border border-emerald-100 shadow-xs">
                    <CalendarDays className="w-6 h-6" />
                  </div>
                  <div className="text-sm font-bold text-slate-800">لا توجد مواعيد مجدولة لهذا اليوم حتى الآن</div>
                  <p className="text-xs text-slate-500 max-w-sm mx-auto leading-relaxed">
                    يمكنك تسجيل مريض أو كشف فوري جديد عبر زر الحجز السريع.
                  </p>
                  <Button variant="default" size="sm" asChild className="mt-2 font-medium">
                    <Link href="/admin/appointments">
                      <PlusCircle className="w-3.5 h-3.5 ml-1.5" />
                      تسجيل أول حجز لليوم
                    </Link>
                  </Button>
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {appointments.map((appt) => (
                    <div
                      key={appt.id}
                      className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/80 px-2 rounded-xl transition"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <PatientProfileLink
                            patientId={appt.patientId}
                            patientName={appt.patientName}
                            patientPhone={appt.patientPhone}
                            patientEmail={appt.patientEmail}
                            className="font-bold text-sm text-slate-900"
                          />
                          <span className="text-xs font-mono text-slate-400">
                            ({appt.patientId})
                          </span>
                        </div>
                        <div className="flex items-center gap-3 text-xs text-slate-500">
                          <span className="flex items-center gap-1 font-mono text-emerald-700 font-medium">
                            <Clock className="w-3.5 h-3.5 text-emerald-600" />
                            {formatTime12h(appt.appointmentTime, { locale: 'ar', fallback: '--:--' })}
                          </span>
                          <span>•</span>
                          <span>{appt.practitionerName}</span>
                          {appt.notes && (
                            <>
                              <span>•</span>
                              <span className="text-slate-400 truncate max-w-xs">{appt.notes}</span>
                            </>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <AppointmentStatusBtn
                          appointmentId={appt.id}
                          currentStatus={appt.status}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Right 1 Col: Pending Reviews */}
        <div className="space-y-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between border-b border-slate-100 pb-4">
              <div className="space-y-1">
                <CardTitle className="text-lg text-slate-900 flex items-center gap-2">
                  <FileText className="w-5 h-5 text-amber-600" />
                  خطط بانتظار الاعتماد
                </CardTitle>
                <CardDescription className="text-xs text-slate-500">
                  واردة من أدوات الخطط
                </CardDescription>
              </div>
              <Badge variant="gold">
                {pendingDocs.length}
              </Badge>
            </CardHeader>

            <CardContent className="pt-4">
              {pendingDocs.length === 0 ? (
                <div className="text-center py-10 space-y-2.5">
                  <div className="w-10 h-10 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto border border-emerald-100 shadow-xs">
                    <CheckCircle2 className="w-5 h-5" />
                  </div>
                  <div className="text-sm font-bold text-slate-800">الخزينة مكتملة</div>
                  <p className="text-xs text-slate-500 max-w-xs mx-auto leading-relaxed">
                    جميع الخطط الواردة معتمدة وجاهزة للمرضى.
                  </p>
                  <Button variant="ghost" size="sm" asChild className="text-xs text-emerald-700 hover:text-emerald-800 hover:bg-emerald-50 mt-1">
                    <Link href="/admin/documents">
                      <span>عرض أرشيف الخزينة</span>
                      <ChevronLeft className="w-3.5 h-3.5" />
                    </Link>
                  </Button>
                </div>
              ) : (
                <div className="space-y-3">
                  {pendingDocs.map((doc) => (
                    <div
                      key={doc.id}
                      className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 space-y-2 hover:border-amber-300 transition"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-semibold text-xs text-slate-900 truncate">
                            {doc.fileName}
                          </div>
                          <div className="text-[11px] text-slate-500 font-mono mt-0.5 flex items-center gap-1">
                            <span>المريض:</span>
                            <PatientProfileLink
                              patientId={doc.patientId}
                              className="text-[11px] font-mono text-emerald-700 font-bold"
                            />
                          </div>
                        </div>
                        <Badge variant="outline" className="text-[10px] bg-white">
                          {doc.fileCategory}
                        </Badge>
                      </div>

                      <div className="pt-2 flex items-center justify-end gap-2 border-t border-slate-200/60">
                        <ApproveDocumentBtn documentId={doc.id} patientId={doc.patientId} />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
