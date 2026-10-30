import React from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireStaff } from '@/lib/auth/guards';
import {
  getPatientProfile,
  getPatientAppointments,
  getPatientVitalSigns,
  getPatientFiles,
  getPatientInvoices,
} from '@/lib/erpnext/services';
import { getPatientAuditLogs } from '@/lib/audit/logger';
import { TierOverrideDialog } from '@/components/admin/TierOverrideDialog';
import { PatientDetailsTabs } from '@/components/admin/PatientDetailsTabs';
import {
  User,
  Phone,
  Mail,
  MapPin,
  CalendarDays,
  PlusCircle,
  FileUp,
  ChevronRight,
  Shield,
  HeartPulse,
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function AdminPatientDetailPage({ params }: PageProps) {
  const staff = await requireStaff();
  const { id } = await params;
  const patientId = decodeURIComponent(id);

  // Parallel data fetching across ERPNext & Redis
  const [profile, appointments, vitalSigns, files, auditLogs] = await Promise.all([
    getPatientProfile(patientId),
    getPatientAppointments(patientId),
    getPatientVitalSigns(patientId),
    getPatientFiles(patientId),
    getPatientAuditLogs(patientId, 30),
  ]);

  if (!profile) {
    notFound();
  }

  // If customer is linked, fetch invoices
  const invoices = profile.customer ? await getPatientInvoices(profile.customer) : [];

  const tier = profile.custom_subscription_tier || 'free';
  const isActive = (profile.status || 'Active').toLowerCase() === 'active';

  const renderTierBadge = (t: string) => {
    switch (t.toLowerCase()) {
      case 'vip':
        return <Badge variant="gold" className="text-xs">VIP (المميز)</Badge>;
      case 'elite':
        return <Badge variant="default" className="text-xs">إيليت (Elite)</Badge>;
      case 'intensive':
        return <Badge variant="secondary" className="border-purple-200 text-purple-800 bg-purple-50 text-xs">مكثف (Intensive)</Badge>;
      case 'starter':
        return <Badge variant="secondary" className="border-teal-200 text-teal-800 bg-teal-50 text-xs">ستارتر (Starter)</Badge>;
      default:
        return <Badge variant="outline" className="border-slate-300 text-slate-600 text-xs">مجاني (Free)</Badge>;
    }
  };

  return (
    <div className="space-y-6">
      {/* Breadcrumb Back Link */}
      <div>
        <Link
          href="/admin/patients"
          className="inline-flex items-center gap-1.5 text-xs text-emerald-700 hover:text-emerald-800 font-medium transition"
        >
          <ChevronRight className="w-4 h-4" />
          <span>العودة إلى سجل المرضى</span>
        </Link>
      </div>

      {/* Patient Hero Profile Card (Canonical shadcn <Card>) */}
      <Card className="bg-white border-slate-200 shadow-sm overflow-hidden relative">
        <div className="absolute -left-12 -top-12 h-44 w-44 rounded-full bg-emerald-500/5 blur-2xl pointer-events-none" />
        <div className="absolute -right-12 -bottom-12 h-44 w-44 rounded-full bg-amber-500/5 blur-2xl pointer-events-none" />

        <CardContent className="p-6 lg:p-8 space-y-6 relative">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            {/* Patient Info */}
            <div className="flex items-start gap-4">
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-emerald-600 to-teal-500 flex items-center justify-center text-white text-xl font-bold shadow-md shadow-emerald-700/20 shrink-0">
                <User className="w-8 h-8" />
              </div>

              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-3">
                  <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
                    {profile.patient_name || profile.name}
                  </h1>
                  {renderTierBadge(tier)}
                  <span
                    className={`text-xs px-2.5 py-0.5 rounded-full font-medium ${
                      isActive
                        ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                        : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {isActive ? 'نشط بالعيادة' : profile.status}
                  </span>
                </div>

                <div className="text-xs text-slate-500 font-mono flex items-center gap-3 mt-1">
                  <span>كود المريض: <strong className="text-slate-800">{profile.name}</strong></span>
                  {profile.customer && <span>• كود العميل: {profile.customer}</span>}
                  {profile.creation && (
                    <span>
                      • مسجل منذ:{' '}
                      {new Date(profile.creation).toLocaleDateString('ar-EG')}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Quick Action Buttons */}
            <div className="flex flex-wrap items-center gap-2.5">
              <TierOverrideDialog
                patientId={profile.name}
                patientName={profile.patient_name || profile.name}
                currentTier={tier}
                staffRole={staff.staffRole}
              />

              <Button variant="default" size="sm" asChild className="gap-1.5 font-semibold">
                <Link href="/admin/appointments">
                  <PlusCircle className="w-3.5 h-3.5" />
                  <span>حجز موعد</span>
                </Link>
              </Button>

              <Button variant="secondary" size="sm" asChild className="gap-1.5">
                <Link href="/admin/documents">
                  <FileUp className="w-3.5 h-3.5 text-amber-600" />
                  <span>رفع مستند</span>
                </Link>
              </Button>
            </div>
          </div>

          {/* Contact & Demographic Metadata Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-4 border-t border-slate-100 text-xs">
            <div className="space-y-1">
              <span className="text-slate-500 font-medium">رقم الهاتف:</span>
              <div className="flex items-center gap-1.5 text-slate-800 font-mono">
                <Phone className="w-3.5 h-3.5 text-emerald-600" />
                <span>{profile.mobile || 'غير مسجل'}</span>
              </div>
            </div>

            <div className="space-y-1">
              <span className="text-slate-500 font-medium">البريد الإلكتروني:</span>
              <div className="flex items-center gap-1.5 text-slate-800 truncate">
                <Mail className="w-3.5 h-3.5 text-emerald-600" />
                <span className="truncate">{profile.email || 'غير مسجل'}</span>
              </div>
            </div>

            <div className="space-y-1">
              <span className="text-slate-500 font-medium">البلد / الإقامة:</span>
              <div className="flex items-center gap-1.5 text-slate-800">
                <MapPin className="w-3.5 h-3.5 text-amber-600" />
                <span>{profile.country || 'مصر'}</span>
              </div>
            </div>

            <div className="space-y-1">
              <span className="text-slate-500 font-medium">فصيلة الدم / النوع:</span>
              <div className="flex items-center gap-1.5 text-slate-800">
                <HeartPulse className="w-3.5 h-3.5 text-rose-500" />
                <span>
                  {profile.blood_group || 'غير محدد'} {profile.sex ? `(${profile.sex})` : ''}
                </span>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Tabs with Deep View (Appointments, Documents, Vitals, Invoices, Audit) */}
      <PatientDetailsTabs
        patientId={profile.name}
        appointments={appointments}
        vitalSigns={vitalSigns}
        files={files}
        invoices={invoices}
        auditLogs={auditLogs}
      />
    </div>
  );
}
