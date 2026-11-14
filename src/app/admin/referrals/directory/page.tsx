import React from 'react';
import { getFacilitiesDirectoryAction } from '@/modules/referrals/application/manage-facilities.action';
import { FacilitiesDirectoryView } from './views/FacilitiesDirectoryView';

export const dynamic = 'force-dynamic';

export default async function FacilitiesDirectoryPage() {
  const result = await getFacilitiesDirectoryAction();
  const facilities = result.success && result.facilities ? result.facilities : [];

  return <FacilitiesDirectoryView initialFacilities={facilities} />;
}
