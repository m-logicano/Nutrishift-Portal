'use client';

import React from 'react';
import { PortalBookingView } from '@/views/portal/PortalBookingView';
import type { ClinicDefaults } from '@/modules/admin/clinic-settings.types';

interface Props {
  defaults: ClinicDefaults;
  locale?: string;
}

/**
 * Legacy wrapper for PortalBookingView to preserve backward compatibility.
 */
export function PublicBookingWizard({ defaults, locale = 'ar' }: Props) {
  return <PortalBookingView defaults={defaults} locale={locale} />;
}
