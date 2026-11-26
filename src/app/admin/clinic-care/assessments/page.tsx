import React from 'react';
import { cookies } from 'next/headers';
import { requireStaff } from '@/lib/auth/guards';
import { getFilteredAssessmentsAction } from '@/actions/care';
import { AssessmentsQueueView } from '@/components/admin/care/AssessmentsQueueView';
import { CARE_CONFIG } from '@/config/care';
import { CARE_COPY } from '@/copy/care';

interface PageProps {
  searchParams: Promise<{
    status?: string;
  }>;
}

export default async function ClinicCareAssessmentsPage(props: PageProps) {
  await requireStaff('admin', 'dietitian');
  const [cookieStore, { status: filterStatus }] = await Promise.all([
    cookies(),
    props.searchParams,
  ]);
  const rawLocale = cookieStore.get('NEXT_LOCALE')?.value || cookieStore.get('NS_LOCALE')?.value;
  const isEn = rawLocale?.toLowerCase() === 'en';
  const copy = isEn ? CARE_COPY.en : CARE_COPY.ar;

  const res = await getFilteredAssessmentsAction(
    CARE_CONFIG.modalities.clinic,
    filterStatus
  );

  return (
    <AssessmentsQueueView
      assessments={res.success && res.data ? res.data : []}
      title={copy.clinic.assessments.title}
      subtitle={copy.clinic.assessments.subtitle}
      emptyMessage={copy.clinic.assessments.empty}
      basePath={CARE_CONFIG.routes.clinic.assessments}
      activeStatus={filterStatus}
      fetchError={res.success ? null : res.error || copy.errors.fetchFailed}
    />
  );
}
