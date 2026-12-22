import React from 'react';
import { cookies } from 'next/headers';
import { requireStaff } from '@/lib/auth/guards';
import { STAFF_ROLE_GROUPS } from '@/config/permissions';
import { getFilteredAssessmentsAction } from '@/actions/care';
import { AssessmentsQueueView } from '@/components/admin/care/AssessmentsQueueView';
import { CARE_CONFIG } from '@/config/care';
import { CARE_COPY } from '@/copy/care';
import { assessmentsCopyAr } from '@/copy/assessments.ar';
import { assessmentsCopyEn } from '@/copy/assessments.en';

interface PageProps {
  searchParams: Promise<{
    status?: string;
  }>;
}

export default async function OnlineCareAssessmentsQueuePage(props: PageProps) {
  await requireStaff(...STAFF_ROLE_GROUPS.clinicalPractitioners);
  const [cookieStore, { status: filterStatus }] = await Promise.all([
    cookies(),
    props.searchParams,
  ]);
  const rawLocale = cookieStore.get('NEXT_LOCALE')?.value || cookieStore.get('NS_LOCALE')?.value;
  const isEn = rawLocale?.toLowerCase() === 'en';
  const careCopy = isEn ? CARE_COPY.en : CARE_COPY.ar;
  const assessCopy = isEn ? assessmentsCopyEn : assessmentsCopyAr;

  const res = await getFilteredAssessmentsAction(
    CARE_CONFIG.modalities.online,
    filterStatus
  );

  return (
    <AssessmentsQueueView
      assessments={res.success && res.data ? res.data : []}
      title={assessCopy.queue.title}
      subtitle={careCopy.online.assessments.subtitle}
      emptyMessage={careCopy.online.assessments.empty}
      basePath={CARE_CONFIG.routes.online.assessments}
      activeStatus={filterStatus}
      fetchError={res.success ? null : res.error || careCopy.errors.fetchFailed}
    />
  );
}
