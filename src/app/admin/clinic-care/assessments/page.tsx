import React from 'react';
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
  const { status: filterStatus } = await props.searchParams;

  const res = await getFilteredAssessmentsAction(
    CARE_CONFIG.modalities.clinic,
    filterStatus
  );

  return (
    <AssessmentsQueueView
      assessments={res.success && res.data ? res.data : []}
      title={CARE_COPY.ar.clinic.assessments.title}
      subtitle={CARE_COPY.ar.clinic.assessments.subtitle}
      emptyMessage={CARE_COPY.ar.clinic.assessments.empty}
      basePath={CARE_CONFIG.routes.clinic.assessments}
      activeStatus={filterStatus}
      fetchError={res.success ? null : res.error || CARE_COPY.ar.errors.fetchFailed}
    />
  );
}
