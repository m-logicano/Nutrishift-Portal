import React, { Suspense } from 'react';
import { cookies } from 'next/headers';
import { AlertCircle } from 'lucide-react';
import { requireStaff } from '@/lib/auth/guards';
import { getCareSessionsAction } from '@/actions/care';
import { getClinicDefaults } from '@/modules/admin/clinic-settings';
import {
  ClinicSessionsView,
  type PractitionerOption,
} from '@/components/admin/care/ClinicSessionsView';
import { getClinicToday } from '@/lib/timezone';
import { CARE_CONFIG } from '@/config/care';
import { CARE_COPY } from '@/copy/care';
import type { ClinicCareSession } from '@/modules/care/domain/care-session.types';

interface PageProps {
  searchParams: Promise<{
    date?: string;
    branch?: string;
    practitioner?: string;
  }>;
}

async function ClinicSessionsStream({
  date,
  initialBranch,
  initialPractitioner,
}: {
  date?: string;
  initialBranch?: string;
  initialPractitioner?: string;
}) {
  const targetDate = date || getClinicToday();

  const [cookieStore, sessionsRes, clinicDefaults] = await Promise.all([
    cookies(),
    getCareSessionsAction({
      date: targetDate,
      modality: CARE_CONFIG.modalities.clinic,
    }),
    getClinicDefaults(),
  ]);
  const rawLocale = cookieStore.get('NEXT_LOCALE')?.value || cookieStore.get('NS_LOCALE')?.value;
  const isEn = rawLocale?.toLowerCase() === 'en';
  const copy = isEn ? CARE_COPY.en : CARE_COPY.ar;

  if (!sessionsRes.success || !sessionsRes.data) {
    return (
      <div
        role="alert"
        className="flex items-start gap-3 p-4 rounded-xl border border-rose-200 bg-rose-50 text-rose-800 text-sm"
      >
        <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-rose-600" />
        <div>
          <div className="font-bold">{copy.errors.fetchFailed}</div>
          <div className="text-xs text-rose-700 mt-0.5">
            {sessionsRes.error || copy.errors.fetchFailed}
          </div>
        </div>
      </div>
    );
  }

  const clinicSessions = sessionsRes.data.filter(
    (s): s is ClinicCareSession => s.modality === CARE_CONFIG.modalities.clinic
  );

  const branchSet = new Set<string>();
  if (clinicDefaults.branches) {
    for (const b of clinicDefaults.branches) {
      if (b.nameAr) branchSet.add(b.nameAr);
    }
  }
  for (const s of clinicSessions) {
    if (s.branchName) branchSet.add(s.branchName);
  }

  const practitionerMap = new Map<string, PractitionerOption>();
  for (const doc of clinicDefaults.activePractitioners) {
    if (doc.active) {
      practitionerMap.set(doc.id, { id: doc.id, name: doc.name });
    }
  }
  for (const s of clinicSessions) {
    if (s.practitionerId && !practitionerMap.has(s.practitionerId)) {
      practitionerMap.set(s.practitionerId, {
        id: s.practitionerId,
        name: s.practitionerName,
      });
    }
  }

  return (
    <ClinicSessionsView
      initialSessions={clinicSessions}
      branches={Array.from(branchSet)}
      practitioners={Array.from(practitionerMap.values())}
      initialBranch={initialBranch}
      initialPractitioner={initialPractitioner}
    />
  );
}

export default async function ClinicCareSessionsPage(props: PageProps) {
  await requireStaff('admin', 'clinic_manager', 'receptionist', 'dietitian', 'nurse');
  const { date, branch, practitioner } = await props.searchParams;

  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-20 rounded-xl border border-slate-200 bg-slate-100 animate-pulse"
              />
            ))}
          </div>
          <div className="h-40 rounded-xl border border-slate-200 bg-slate-100 animate-pulse" />
        </div>
      }
    >
      <ClinicSessionsStream
        date={date}
        initialBranch={branch}
        initialPractitioner={practitioner}
      />
    </Suspense>
  );
}
