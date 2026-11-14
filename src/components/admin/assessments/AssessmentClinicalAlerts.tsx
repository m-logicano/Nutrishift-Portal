'use client';

import React from 'react';
import { AlertTriangle, Activity, Pill, ShieldAlert, Baby } from 'lucide-react';
import type { AssessmentVitals } from '@/modules/assessments/domain/assessment.types';
import { assessmentsCopyAr } from '@/copy/assessments.ar';

interface AssessmentClinicalAlertsProps {
  vitals?: AssessmentVitals | null;
}

export function AssessmentClinicalAlerts({ vitals }: AssessmentClinicalAlertsProps) {
  if (!vitals) return null;

  const alerts = [];

  if (vitals.bmi && vitals.bmi >= 30) {
    alerts.push({
      id: 'high-bmi',
      label: `${assessmentsCopyAr.alerts.highBmi} (BMI: ${vitals.bmi})`,
      icon: Activity,
      color: 'bg-amber-500/10 text-amber-400 border-amber-500/20',
    });
  }

  if (vitals.hasChronicDiseases) {
    alerts.push({
      id: 'chronic',
      label: assessmentsCopyAr.alerts.chronicDiseases,
      icon: AlertTriangle,
      color: 'bg-rose-500/10 text-rose-400 border-rose-500/20',
    });
  }

  if (vitals.hasMedications) {
    alerts.push({
      id: 'meds',
      label: assessmentsCopyAr.alerts.medications,
      icon: Pill,
      color: 'bg-blue-500/10 text-blue-400 border-blue-500/20',
    });
  }

  if (vitals.hasAllergies) {
    alerts.push({
      id: 'allergies',
      label: assessmentsCopyAr.alerts.allergies,
      icon: ShieldAlert,
      color: 'bg-orange-500/10 text-orange-400 border-orange-500/20',
    });
  }

  if (vitals.isPregnantOrLactating) {
    alerts.push({
      id: 'pregnancy',
      label: assessmentsCopyAr.alerts.pregnancyLactation,
      icon: Baby,
      color: 'bg-purple-500/10 text-purple-400 border-purple-500/20',
    });
  }

  if (alerts.length === 0) return null;

  return (
    <div className="flex flex-wrap items-center gap-2" dir="rtl">
      {alerts.map((alert) => {
        const Icon = alert.icon;
        return (
          <span
            key={alert.id}
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border ${alert.color}`}
          >
            <Icon className="w-3.5 h-3.5" />
            <span>{alert.label}</span>
          </span>
        );
      })}
    </div>
  );
}
