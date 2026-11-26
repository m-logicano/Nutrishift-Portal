'use client';

import React from 'react';
import { AlertTriangle, Activity, Pill, ShieldAlert, Baby } from 'lucide-react';
import type { AssessmentVitals } from '@/modules/assessments/domain/assessment.types';
import type { AdminUiLocale } from '@/config/locale';
import { assessmentsCopyAr } from '@/copy/assessments.ar';
import { assessmentsCopyEn } from '@/copy/assessments.en';

export interface AssessmentClinicalAlertsProps {
  readonly vitals?: AssessmentVitals | null;
  readonly locale?: AdminUiLocale;
}

export function AssessmentClinicalAlerts({
  vitals,
  locale = 'ar',
}: AssessmentClinicalAlertsProps): React.ReactElement | null {
  if (!vitals) return null;

  const copy = locale === 'en' ? assessmentsCopyEn : assessmentsCopyAr;
  const alerts = [];

  if (vitals.bmi && vitals.bmi >= 30) {
    alerts.push({
      id: 'high-bmi',
      label: `${copy.alerts.highBmi} (BMI: ${vitals.bmi})`,
      icon: Activity,
      color: 'bg-amber-50 text-amber-800 border-amber-200',
    });
  }

  if (vitals.hasChronicDiseases) {
    alerts.push({
      id: 'chronic',
      label: copy.alerts.chronicDiseases,
      icon: AlertTriangle,
      color: 'bg-rose-50 text-rose-700 border-rose-200',
    });
  }

  if (vitals.hasMedications) {
    alerts.push({
      id: 'meds',
      label: copy.alerts.medications,
      icon: Pill,
      color: 'bg-sky-50 text-sky-700 border-sky-200',
    });
  }

  if (vitals.hasAllergies) {
    alerts.push({
      id: 'allergies',
      label: copy.alerts.allergies,
      icon: ShieldAlert,
      color: 'bg-orange-50 text-orange-700 border-orange-200',
    });
  }

  if (vitals.isPregnantOrLactating) {
    alerts.push({
      id: 'pregnancy',
      label: copy.alerts.pregnancyLactation,
      icon: Baby,
      color: 'bg-purple-50 text-purple-700 border-purple-200',
    });
  }

  if (alerts.length === 0) return null;

  return (
    <div className="flex flex-wrap items-center gap-2.5">
      {alerts.map((alert) => {
        const Icon = alert.icon;
        return (
          <span
            key={alert.id}
            className={`inline-flex items-center gap-2 px-4 py-1.5 rounded-xl text-sm font-bold border shadow-2xs ${alert.color}`}
          >
            <Icon className="w-4 h-4 shrink-0" />
            <span>{alert.label}</span>
          </span>
        );
      })}
    </div>
  );
}
