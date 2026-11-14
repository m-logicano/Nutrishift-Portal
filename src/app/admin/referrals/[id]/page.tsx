import React from 'react';
import { notFound } from 'next/navigation';
import { referralCacheRepo } from '@/modules/referrals/infrastructure/referral-cache.repo';
import { ReferralDossierView } from './views/ReferralDossierView';

export const dynamic = 'force-dynamic';

interface ReferralDossierPageProps {
  params: Promise<{ id: string }>;
}

export default async function ReferralDossierPage({ params }: ReferralDossierPageProps) {
  const { id } = await params;
  const referral = await referralCacheRepo.getById(id);

  if (!referral) {
    notFound();
  }

  return <ReferralDossierView referral={referral} />;
}
