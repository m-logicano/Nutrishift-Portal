import React from 'react';
import { requireStaff } from '@/lib/auth/guards';
import { getFilteredAssessmentsAction } from '@/actions/care';
import { AssessmentsQueueView } from '@/components/admin/care/AssessmentsQueueView';
import { CARE_CONFIG } from '@/config/care';
import { CARE_COPY } from '@/copy/care';
import { assessmentsCopyAr } from '@/copy/assessments.ar';

interface PageProps {
  searchParams: Promise<{
    status?: string;
  }>;
}

export default async function OnlineCareAssessmentsQueuePage(props: PageProps) {
  await requireStaff('admin', 'dietitian');
  const { status: filterStatus } = await props.searchParams;

  const res = await getFilteredAssessmentsAction(
    CARE_CONFIG.modalities.online,
    filterStatus
  );

  return (
    <AssessmentsQueueView
      assessments={res.success && res.data ? res.data : []}
      title={assessmentsCopyAr.queue.title}
      subtitle={CARE_COPY.ar.online.assessments.subtitle}
      emptyMessage={CARE_COPY.ar.online.assessments.empty}
      basePath={CARE_CONFIG.routes.online.assessments}
      activeStatus={filterStatus}
      fetchError={res.success ? null : res.error || CARE_COPY.ar.errors.fetchFailed}
    />
  );
}
