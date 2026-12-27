'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  Search,
  Plus,
  ArrowUpRight,
  Clock,
  AlertTriangle,
  Building2,
  Calendar,
} from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { REFERRALS_COPY_AR } from '@/copy/referrals.ar';
import type { ClinicalReferral } from '@/modules/referrals/domain/referral.types';
import { ReferralScopeBadge } from '@/components/referrals/ReferralScopeBadge';
import { ReferralStatusBadge } from '@/components/referrals/ReferralStatusBadge';
import { UrgencyBadge } from '@/components/referrals/UrgencyBadge';
import { isSlaBreached, getRemainingTimeFormatted } from '@/modules/referrals/domain/sla-evaluator';
import { QuickReferralModal } from '@/components/referrals/QuickReferralModal';
import { PatientProfileLink } from '@/components/admin/PatientProfileLink';

interface OutboundReferralsLedgerViewProps {
  initialReferrals: ClinicalReferral[];
  total: number;
}

export function OutboundReferralsLedgerView({
  initialReferrals,
  total,
}: OutboundReferralsLedgerViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [urgencyFilter, setUrgencyFilter] = useState<string>('ALL');
  const [isModalOpen, setIsModalOpen] = useState(false);

  const filtered = initialReferrals.filter((ref) => {
    if (statusFilter !== 'ALL' && ref.status !== statusFilter) return false;
    if (urgencyFilter !== 'ALL' && ref.urgency !== urgencyFilter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      const matchName = ref.patientName.toLowerCase().includes(q);
      const matchNum = ref.referralNumber.toLowerCase().includes(q);
      const matchPhone = ref.patientPhone.includes(q);
      if (!matchName && !matchNum && !matchPhone) return false;
    }
    return true;
  });

  return (
    <div className="space-y-6">
      {/* Header & Quick Action */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-100 shadow-sm">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <ArrowUpRight className="h-6 w-6 text-indigo-600" />
            {REFERRALS_COPY_AR.nav.outbound}
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            إجمالي الإحالات الصادرة: <span className="font-semibold text-slate-800">{total}</span> إحالة
          </p>
        </div>
        <Button
          onClick={() => setIsModalOpen(true)}
          className="bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl shadow-sm gap-2"
        >
          <Plus className="h-4 w-4" />
          {REFERRALS_COPY_AR.actions.newReferral}
        </Button>
      </div>

      {/* Filter Bar */}
      <Card className="border-slate-100 shadow-sm rounded-2xl">
        <CardContent className="p-4">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <div className="relative md:col-span-2">
              <Search className="absolute right-3 top-3 h-4 w-4 text-slate-400" />
              <Input
                placeholder={REFERRALS_COPY_AR.actions.searchPlaceholder}
                value={searchQuery}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setSearchQuery(e.target.value)}
                className="pr-9 rounded-xl border-slate-200"
              />
            </div>
            <div>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="flex h-10 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <SelectItemOption value="ALL">{REFERRALS_COPY_AR.actions.filterAll}</SelectItemOption>
                {Object.entries(REFERRALS_COPY_AR.statuses).map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <select
                value={urgencyFilter}
                onChange={(e) => setUrgencyFilter(e.target.value)}
                className="flex h-10 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="ALL">كافة درجات الاستعجال</option>
                {Object.entries(REFERRALS_COPY_AR.urgencies).map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Referral Ledger List */}
      {filtered.length === 0 ? (
        <Card className="border-dashed border-2 border-slate-200 rounded-2xl p-12 text-center bg-slate-50/50">
          <div className="max-w-sm mx-auto space-y-3">
            <div className="h-12 w-12 rounded-full bg-indigo-50 text-indigo-600 flex items-center justify-center mx-auto">
              <Building2 className="h-6 w-6" />
            </div>
            <h3 className="font-semibold text-slate-900 text-lg">لا توجد إحالات صادرة مطابقة</h3>
            <p className="text-sm text-slate-500">
              لم يتم العثور على أي إحالات تطابق معايير البحث الحالية، أو لم يتم تسجيل إحالات بعد.
            </p>
          </div>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {filtered.map((ref) => {
            const breached = isSlaBreached(ref.sla, ref.status);
            const remaining = getRemainingTimeFormatted(ref.sla.targetResponseDeadline);
            const destinationDisplay =
              ref.externalFacilityName ||
              ref.targetOperatorName ||
              ref.targetTenantName ||
              REFERRALS_COPY_AR.scopes[ref.scope];

            return (
              <Card
                key={ref.id}
                className="hover:border-indigo-200 transition-all duration-200 shadow-sm rounded-2xl overflow-hidden border-slate-100"
              >
                <CardContent className="p-5">
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    {/* Left: Patient & Basic Metadata */}
                    <div className="space-y-2">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono text-xs font-bold bg-slate-100 text-slate-700 px-2 py-0.5 rounded-md">
                          {ref.referralNumber}
                        </span>
                        <UrgencyBadge urgency={ref.urgency} />
                        <ReferralStatusBadge status={ref.status} />
                        <ReferralScopeBadge scope={ref.scope} />
                        {breached && (
                          <span className="inline-flex items-center gap-1 text-xs font-bold text-rose-700 bg-rose-50 px-2 py-0.5 rounded-md border border-rose-200">
                            <AlertTriangle className="h-3 w-3" />
                            {REFERRALS_COPY_AR.fields.slaEscalated}
                          </span>
                        )}
                      </div>

                      <div className="flex items-baseline gap-3">
                        <h2 className="text-lg font-bold text-slate-900">
                          <PatientProfileLink
                            patientId={ref.patientId}
                            patientName={ref.patientName}
                            patientPhone={ref.patientPhone}
                            className="text-lg font-bold text-slate-900"
                          />
                        </h2>
                        <span className="text-xs text-slate-500 font-mono" dir="ltr">
                          {ref.patientPhone}
                        </span>
                      </div>

                      <div className="flex items-center gap-4 text-xs text-slate-500 flex-wrap">
                        <span className="flex items-center gap-1">
                          <Building2 className="h-3.5 w-3.5 text-slate-400" />
                          <strong className="text-slate-700">الجهة:</strong> {destinationDisplay}
                        </span>
                        <span>•</span>
                        <span>
                          <strong className="text-slate-700">الطبيب المُحيل:</strong> {ref.orderingPractitionerName}
                        </span>
                        <span>•</span>
                        <span className="flex items-center gap-1">
                          <Calendar className="h-3.5 w-3.5 text-slate-400" />
                          {new Date(ref.createdAt).toLocaleDateString('ar-EG', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </span>
                      </div>

                      <p className="text-sm text-slate-600 line-clamp-2 bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                        <strong className="text-slate-800">الهدف: </strong>
                        {ref.referralGoal}
                      </p>
                    </div>

                    {/* Right: SLA Clock & Actions */}
                    <div className="flex flex-col items-start lg:items-end justify-between gap-3 shrink-0">
                      <div className="text-xs flex items-center gap-1.5 bg-slate-100 px-3 py-1.5 rounded-xl text-slate-600">
                        <Clock className="h-3.5 w-3.5 text-slate-500" />
                        <span>المهلة:</span>
                        <span className={remaining.isOverdue ? 'font-bold text-rose-600' : 'font-semibold text-slate-800'}>
                          {remaining.formatted} {remaining.isOverdue ? '(متأخر)' : ''}
                        </span>
                      </div>

                      <Link href={`/admin/referrals/${ref.id}`}>
                        <Button variant="outline" size="sm" className="rounded-xl border-slate-200 gap-1.5 hover:bg-indigo-50 hover:text-indigo-700 hover:border-indigo-200">
                          {REFERRALS_COPY_AR.actions.viewDossier}
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        </Button>
                      </Link>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Quick Referral Dispatch Modal */}
      <QuickReferralModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSuccess={() => {
          setIsModalOpen(false);
          window.location.reload();
        }}
      />
    </div>
  );
}

function SelectItemOption({ value, children }: { value: string; children: React.ReactNode }) {
  return <option value={value}>{children}</option>;
}
