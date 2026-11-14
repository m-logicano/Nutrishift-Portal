import React from 'react';
import Link from 'next/link';
import { Activity, Eye, FileText, Send } from 'lucide-react';
import { requireStaff } from '@/lib/auth/guards';
import { getPatientProfile } from '@/lib/erpnext/services';
import { CARE_CONFIG } from '@/config/care';
import { assessmentsCopyAr } from '@/copy/assessments.ar';
import { assessmentDispatchRepository } from '@/modules/assessments/infrastructure/repositories/assessment-dispatch.repo';
import { assessmentLedgerRepository } from '@/modules/assessments/infrastructure/repositories/assessment-ledger.repo';
import { AssessmentLinkActions } from '@/components/assessments/AssessmentLinkActions';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

interface PageProps {
  readonly params: Promise<{ id: string }>;
}

const STATUS_STYLE: Readonly<Record<string, string>> = {
  Submitted: 'bg-sky-50 text-sky-700 border-sky-200',
  In_Review: 'bg-amber-50 text-amber-800 border-amber-200',
  Approved: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Archived: 'bg-slate-100 text-slate-600 border-slate-200',
  Conflict: 'bg-rose-50 text-rose-700 border-rose-200',
};

export default async function AdminPatientAssessmentsPage({
  params,
}: PageProps): Promise<React.ReactElement> {
  await requireStaff('admin', 'dietitian', 'receptionist');
  const { id } = await params;
  const patientId = decodeURIComponent(id);

  const [assessments, dispatches, profile] = await Promise.all([
    assessmentLedgerRepository.findByPatientId(patientId),
    assessmentDispatchRepository.findByPatientId(patientId),
    getPatientProfile(patientId).catch(() => null),
  ]);

  return (
    <div dir="rtl" className="space-y-6">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between border-b border-slate-100 pb-3">
          <CardTitle className="text-base text-slate-900 flex items-center gap-2">
            <FileText className="w-5 h-5 text-indigo-600" />
            <span>سجل التقييمات الإكلينيكية للمريض</span>
          </CardTitle>
          <Badge variant="outline" className="border-slate-300 text-slate-600 text-xs">
            إجمالي: {assessments.length}
          </Badge>
        </CardHeader>

        <CardContent className="pt-4">
          {assessments.length === 0 ? (
            <div className="text-center py-10 text-xs text-slate-500">
              لا توجد استمارات تقييم مسجلة لهذا المريض حتى الآن.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {assessments.map((entry) => (
                <div
                  key={entry.id}
                  className="py-4 flex flex-col md:flex-row md:items-center justify-between gap-3"
                >
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-slate-800">
                        {entry.id.slice(0, 8)}
                      </span>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                          STATUS_STYLE[entry.status] || 'bg-slate-100 text-slate-700 border-slate-200'
                        }`}
                      >
                        {entry.status}
                      </span>
                      <span className="text-xs text-slate-500 font-mono">
                        {entry.submittedAt}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
                      {entry.vitals.weightKg != null && (
                        <span className="inline-flex items-center gap-1 font-medium text-emerald-700">
                          <Activity className="w-3.5 h-3.5" />
                          <span>
                            الوزن: {entry.vitals.weightKg} كجم
                            {entry.vitals.bmi != null ? ` • BMI ${entry.vitals.bmi}` : ''}
                          </span>
                        </span>
                      )}
                      {entry.staffNotes && (
                        <span className="text-slate-500 truncate max-w-md">
                          • ملاحظات: {entry.staffNotes}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <Link
                      href={`${CARE_CONFIG.routes.online.assessments}/${encodeURIComponent(entry.id)}`}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold text-xs transition"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>عرض المراجعة الكاملة</span>
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between border-b border-slate-100 pb-3">
          <CardTitle className="text-base text-slate-900 flex items-center gap-2">
            <Send className="w-5 h-5 text-emerald-600" />
            <span>سجل إرسال روابط التقييم قبل الجلسات</span>
          </CardTitle>
          <Badge variant="outline" className="border-slate-300 text-slate-600 text-xs">
            إجمالي: {dispatches.length}
          </Badge>
        </CardHeader>

        <CardContent className="pt-4">
          {dispatches.length === 0 ? (
            <div className="text-center py-8 text-xs text-slate-500">
              {assessmentsCopyAr.portalEmpty.subtitle}
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {dispatches.map((dispatch) => (
                <div
                  key={dispatch.id}
                  className="py-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
                >
                  <div className="space-y-1 text-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono font-bold text-slate-800">
                        {dispatch.appointmentId}
                      </span>
                      <span className="text-slate-400">•</span>
                      <span className="text-slate-600">
                        المحاولات: {dispatch.attemptCount}
                      </span>
                      {dispatch.lastError && (
                        <span className="text-rose-600 font-medium">
                          ({dispatch.lastError})
                        </span>
                      )}
                    </div>
                  </div>

                  <AssessmentLinkActions
                    variant="inline"
                    appointmentId={dispatch.appointmentId}
                    patientId={patientId}
                    patientName={profile?.patient_name || dispatch.patientName}
                    patientPhone={profile?.mobile || dispatch.patientPhone || undefined}
                    assessmentUrl={dispatch.assessmentUrl}
                    dispatchStatus={dispatch.dispatchStatus}
                    submittedAssessmentId={dispatch.submittedAssessmentId}
                  />
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
