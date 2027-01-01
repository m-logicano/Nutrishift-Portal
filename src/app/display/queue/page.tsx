import React from 'react';
import { cookies } from 'next/headers';
import { PatientTvDualHubView } from '@/components/tv/PatientTvDualHubView';
import { getLiveTvQueueData } from '@/lib/queue-display/tv-queue.service';

interface DisplayQueuePageProps {
  searchParams: Promise<{
    clinic?: string;
    design?: 'cinematic' | 'luxury';
    mode?: 'marquee' | 'fade' | 'cards';
  }>;
}

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export default async function DisplayQueuePage({ searchParams }: DisplayQueuePageProps) {
  const resolvedParams = await searchParams;
  const clinicId = resolvedParams.clinic || 'all';

  const cookieStore = await cookies();
  const cookieDesign = cookieStore.get('nutrishift_tv_design')?.value;
  const cookieMode = cookieStore.get('nutrishift_tv_announcement_mode')?.value;

  const initialDesign =
    resolvedParams.design === 'luxury' || resolvedParams.design === 'cinematic'
      ? resolvedParams.design
      : cookieDesign === 'luxury' || cookieDesign === 'cinematic'
      ? cookieDesign
      : undefined;

  const initialAnnouncementMode =
    resolvedParams.mode === 'marquee' ||
    resolvedParams.mode === 'fade' ||
    resolvedParams.mode === 'cards'
      ? resolvedParams.mode
      : cookieMode === 'marquee' || cookieMode === 'fade' || cookieMode === 'cards'
      ? cookieMode
      : undefined;

  // Fetch real data from live appointments & clinic database
  const initialState = await getLiveTvQueueData(clinicId);

  return (
    <main className="w-full h-full">
      <PatientTvDualHubView
        initialState={initialState}
        clinicId={clinicId}
        initialDesign={initialDesign}
        initialAnnouncementMode={initialAnnouncementMode}
      />
    </main>
  );
}
