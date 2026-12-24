'use client';

import React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, ArrowRight, PlusCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { QuickBookingForm } from '@/components/admin/QuickBookingForm';
import { useSafeLocale } from '@/lib/i18n/LocaleContext';
import { isArabicLocale } from '@/lib/formatters/time';
import { APPOINTMENTS_COPY } from '@/copy/appointments';
import { APPOINTMENTS_CONFIG } from '@/config/appointments';
import type { ClinicDefaults } from '@/modules/admin/clinic-settings.types';

interface NewAppointmentBookingViewProps {
  defaults: ClinicDefaults;
}

export function NewAppointmentBookingView({ defaults }: NewAppointmentBookingViewProps) {
  const router = useRouter();
  const { locale } = useSafeLocale();
  const isAr = isArabicLocale(locale);
  const copy = isAr ? APPOINTMENTS_COPY.ar : APPOINTMENTS_COPY.en;
  const BackIcon = isAr ? ArrowRight : ArrowLeft;

  const handleReturnToDesk = () => {
    router.push(APPOINTMENTS_CONFIG.routes.adminDesk);
    router.refresh();
  };

  return (
    <div className="space-y-6">
      <div className="relative overflow-hidden rounded-3xl border border-slate-200/90 bg-gradient-to-l from-amber-50/50 via-white to-slate-50/60 p-5 sm:p-6 shadow-xs">
        <div className="relative flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-amber-500 to-amber-600 text-white flex items-center justify-center shadow-sm shrink-0 ring-4 ring-amber-50">
              <PlusCircle className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
                {copy.desk.newBookingPageTitle}
              </h1>
              <p className="text-xs text-slate-600 mt-1">
                {copy.desk.newBookingPageSubtitle}
              </p>
            </div>
          </div>

          <Button asChild variant="outline" size="sm" className="h-10 px-4 rounded-xl text-xs font-bold self-start sm:self-auto">
            <Link href={APPOINTMENTS_CONFIG.routes.adminDesk}>
              <BackIcon className="w-4 h-4 shrink-0" />
              <span>{copy.desk.backToDeskBtn}</span>
            </Link>
          </Button>
        </div>
      </div>

      <div className="max-w-4xl mx-auto">
        <QuickBookingForm
          defaults={defaults}
          practitionerServices={defaults.practitionerServices}
          onViewDirectory={handleReturnToDesk}
          onSwitchToDirectory={handleReturnToDesk}
        />
      </div>
    </div>
  );
}
