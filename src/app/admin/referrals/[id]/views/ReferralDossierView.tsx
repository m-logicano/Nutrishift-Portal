'use client';

import React from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Printer,
  Clock,
  Phone,
  FileText,
  CheckCircle,
  AlertTriangle,
  ExternalLink,
} from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { REFERRALS_COPY_AR } from '@/copy/referrals.ar';
import type { ClinicalReferral } from '@/modules/referrals/domain/referral.types';
import { ReferralScopeBadge } from '@/components/referrals/ReferralScopeBadge';
import { ReferralStatusBadge } from '@/components/referrals/ReferralStatusBadge';
import { UrgencyBadge } from '@/components/referrals/UrgencyBadge';
import { isSlaBreached } from '@/modules/referrals/domain/sla-evaluator';

interface ReferralDossierViewProps {
  referral: ClinicalReferral;
}

export function ReferralDossierView({ referral }: ReferralDossierViewProps) {
  const breached = isSlaBreached(referral.sla, referral.status);
  const destinationName =
    referral.externalFacilityName ||
    referral.targetOperatorName ||
    referral.targetTenantName ||
    REFERRALS_COPY_AR.scopes[referral.scope];

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      {/* Top Bar Navigation */}
      <div className="flex items-center justify-between gap-4">
        <Link href="/admin/referrals/outbound">
          <Button variant="ghost" size="sm" className="rounded-xl gap-2 text-slate-600 hover:text-slate-900">
            <ArrowRight className="h-4 w-4" />
            العودة لقائمة الإحالات
          </Button>
        </Link>
        <Button
          variant="outline"
          size="sm"
          onClick={() => window.print()}
          className="rounded-xl gap-1.5 border-slate-200"
        >
          <Printer className="h-4 w-4 text-slate-500" />
          {REFERRALS_COPY_AR.actions.exportPdf}
        </Button>
      </div>

      {/* Main Dossier Card */}
      <Card className="border-slate-100 shadow-sm rounded-3xl overflow-hidden">
        {/* Banner Header */}
        <div className="bg-gradient-to-r from-indigo-900 via-indigo-800 to-slate-900 p-6 text-white space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-mono text-sm font-bold bg-white/10 px-3 py-1 rounded-lg backdrop-blur-md">
                {referral.referralNumber}
              </span>
              <UrgencyBadge urgency={referral.urgency} />
              <ReferralStatusBadge status={referral.status} />
              <ReferralScopeBadge scope={referral.scope} />
              {breached && (
                <Badge variant="destructive" className="gap-1 font-bold">
                  <AlertTriangle className="h-3 w-3" />
                  {REFERRALS_COPY_AR.fields.slaEscalated}
                </Badge>
              )}
            </div>
            <div className="text-xs text-indigo-200">
              تاريخ الإنشاء: {new Date(referral.createdAt).toLocaleDateString('ar-EG', {
                year: 'numeric',
                month: 'long',
                day: 'numeric',
              })}
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pt-2">
            <div>
              <span className="text-xs text-indigo-200 uppercase tracking-wider font-semibold">المريض المُحال</span>
              <h1 className="text-2xl font-black text-white mt-0.5">{referral.patientName}</h1>
              <div className="flex items-center gap-2 text-xs text-indigo-100 font-mono mt-1" dir="ltr">
                <Phone className="h-3.5 w-3.5" />
                {referral.patientPhone}
              </div>
            </div>
            <div className="text-left sm:text-right bg-white/10 px-4 py-2.5 rounded-2xl backdrop-blur-md">
              <span className="text-[11px] text-indigo-200 block">الجهة والمنشأة المستهدفة</span>
              <span className="text-base font-bold text-white">{destinationName}</span>
              <span className="block text-[11px] text-indigo-200 mt-0.5">
                {REFERRALS_COPY_AR.facilityTypes[referral.targetFacilityType]}
              </span>
            </div>
          </div>
        </div>

        <CardContent className="p-6 sm:p-8 space-y-8">
          {/* Clinical Mandate & Justification */}
          <div className="space-y-4">
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2 border-b border-slate-100 pb-2">
              <FileText className="h-5 w-5 text-indigo-600" />
              الهدف السريري ومبررات التحويل
            </h2>
            <div className="bg-slate-50 p-4 rounded-2xl border border-slate-100 space-y-2">
              <span className="text-xs font-semibold text-slate-500 block">المطلوب من الجهة المستلمة:</span>
              <p className="text-base text-slate-800 font-medium leading-relaxed">{referral.referralGoal}</p>
            </div>

            <div className="space-y-2">
              <span className="text-xs font-semibold text-slate-600 block">المبررات السريرية المحددة:</span>
              <div className="flex flex-wrap gap-2">
                {referral.reasons.map((r, idx) => (
                  <span
                    key={idx}
                    className="text-xs bg-indigo-50/70 border border-indigo-100 text-indigo-900 px-3 py-1.5 rounded-xl font-medium"
                  >
                    • {REFERRALS_COPY_AR.reasons[r as keyof typeof REFERRALS_COPY_AR.reasons] || r}
                  </span>
                ))}
              </div>
            </div>

            {referral.clinicalNotes && (
              <div className="space-y-1 text-xs text-slate-600 bg-amber-50/50 p-3.5 rounded-2xl border border-amber-100">
                <strong className="text-amber-900">ملاحظات سريرية إضافية:</strong>
                <p className="mt-1 leading-relaxed text-slate-700">{referral.clinicalNotes}</p>
              </div>
            )}
          </div>

          {/* SLA Tracking Info */}
          <div className="space-y-4">
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2 border-b border-slate-100 pb-2">
              <Clock className="h-5 w-5 text-teal-600" />
              تتبع المهل الزمنية ومستوى الخدمة (SLA Tracking)
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div className="bg-slate-50 p-3.5 rounded-2xl border border-slate-100">
                <span className="text-slate-500 block mb-1">وقت إصدار الإحالة</span>
                <span className="font-semibold text-slate-800">{new Date(referral.sla.orderedAt).toLocaleString('ar-EG')}</span>
              </div>
              <div className="bg-slate-50 p-3.5 rounded-2xl border border-slate-100">
                <span className="text-slate-500 block mb-1">أقصى موعد للاستجابة</span>
                <span className="font-semibold text-slate-800">{new Date(referral.sla.targetResponseDeadline).toLocaleString('ar-EG')}</span>
              </div>
              <div className="bg-slate-50 p-3.5 rounded-2xl border border-slate-100">
                <span className="text-slate-500 block mb-1">الموعد المستهدف للكشف</span>
                <span className="font-semibold text-slate-800">{new Date(referral.sla.targetAppointmentDeadline).toLocaleString('ar-EG')}</span>
              </div>
            </div>
          </div>

          {/* Response & Findings Section */}
          {referral.response && (
            <div className="space-y-4">
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2 border-b border-slate-100 pb-2">
                <CheckCircle className="h-5 w-5 text-emerald-600" />
                سجل الاستجابة وإغلاق الحلقة السريرية
              </h2>
              <div className="bg-emerald-50/50 p-5 rounded-2xl border border-emerald-100 space-y-3">
                <div className="flex flex-wrap items-center justify-between text-xs text-emerald-900 pb-2 border-b border-emerald-100">
                  <span>
                    تم الرد والتوثيق بواسطة: <strong>{referral.response.respondedBy}</strong>
                  </span>
                  <span>{new Date(referral.response.respondedAt).toLocaleString('ar-EG')}</span>
                </div>

                {referral.response.responseNotes && (
                  <div className="text-xs text-slate-700">
                    <strong className="text-slate-900 block mb-1">ملاحظات التنسيق الميداني:</strong>
                    <p className="bg-white p-3 rounded-xl border border-emerald-100">{referral.response.responseNotes}</p>
                  </div>
                )}

                {referral.response.findingsSummary && (
                  <div className="text-xs text-slate-700 space-y-1.5 pt-2">
                    <strong className="text-emerald-900 text-sm block">تقرير النتائج والفحوصات المعتمدة:</strong>
                    <p className="bg-white p-4 rounded-xl border border-emerald-200 text-slate-800 font-medium leading-relaxed">
                      {referral.response.findingsSummary}
                    </p>
                  </div>
                )}

                {referral.response.findingsDocumentUrl && (
                  <a
                    href={referral.response.findingsDocumentUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-700 hover:text-indigo-900 bg-white px-3 py-1.5 rounded-lg border border-slate-200 mt-2"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    عرض المستند أو التقرير المرفق
                  </a>
                )}
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
