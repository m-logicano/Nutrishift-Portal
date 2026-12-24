'use client';

import React, { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { PATIENT_PROFILE_CONFIG } from '@/config/patient-profile';
import { patientProfileCopyAr } from '@/copy/patient-profile.ar';
import { Card, CardContent } from '@/components/ui/card';

export type DossierHeaderTone = keyof typeof PATIENT_PROFILE_CONFIG.dossierHeaderTones;

export interface PatientDossierSectionCardProps {
  readonly title: string;
  readonly subtitle: string;
  readonly icon: React.ReactElement;
  readonly tone: DossierHeaderTone;
  readonly badge?: React.ReactElement;
  readonly headerActions?: React.ReactNode;
  readonly defaultOpen?: boolean;
  readonly collapseLabel?: string;
  readonly expandLabel?: string;
  readonly actionsColumn?: React.ReactNode;
  readonly children: React.ReactNode;
}

/**
 * Reusable collapsible clinical dossier card with a soft, distinct light-tinted header
 * that clearly separates sections and toggles cleanly without layout clutter.
 */
export function PatientDossierSectionCard({
  title,
  subtitle,
  icon,
  tone,
  badge,
  headerActions,
  defaultOpen = true,
  collapseLabel = patientProfileCopyAr.dossier.accordion.collapseLabel,
  expandLabel = patientProfileCopyAr.dossier.accordion.expandLabel,
  actionsColumn,
  children,
}: PatientDossierSectionCardProps): React.ReactElement {
  const [isOpen, setIsOpen] = useState(defaultOpen);
  const styles = PATIENT_PROFILE_CONFIG.dossierHeaderTones[tone];
  const toggleAriaLabel = isOpen ? `${collapseLabel}: ${title}` : `${expandLabel}: ${title}`;

  return (
    <Card className="bg-white border-slate-200/90 rounded-2xl shadow-2xs overflow-hidden">
      <div
        className={`w-full px-5 py-3.5 border-b transition-colors flex items-center justify-between gap-3 ${
          styles.headerBg
        } ${isOpen ? '' : 'border-b-0'}`}
      >
        <button
          type="button"
          onClick={() => setIsOpen((prev) => !prev)}
          aria-expanded={isOpen}
          aria-label={toggleAriaLabel}
          className="flex-1 min-w-0 text-start flex items-center gap-3 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1C3B2B]/30 rounded-lg"
        >
          <div
            className={`w-9 h-9 rounded-xl border flex items-center justify-center shadow-2xs shrink-0 ${styles.iconWrap}`}
          >
            {icon}
          </div>
          <div className="min-w-0 space-y-0.5">
            <h3 className={`text-sm font-extrabold truncate ${styles.titleColor}`}>{title}</h3>
            <p className={`text-[11px] font-medium truncate ${styles.subtitleColor}`}>{subtitle}</p>
          </div>
        </button>

        <div className="flex items-center gap-2 shrink-0">
          {badge}
          {headerActions}
          <button
            type="button"
            onClick={() => setIsOpen((prev) => !prev)}
            aria-label={toggleAriaLabel}
            className={`w-7 h-7 rounded-lg bg-white/80 border border-white flex items-center justify-center transition-transform duration-200 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1C3B2B]/30 ${
              styles.chevronColor
            } ${isOpen ? 'rotate-180' : 'rotate-0'}`}
          >
            <ChevronDown className="w-4 h-4" />
          </button>
        </div>
      </div>

      {isOpen && (
        <CardContent className="p-5">
          {actionsColumn ? (
            <div className="grid grid-cols-1 lg:grid-cols-4 gap-4 xl:gap-5 items-start">
              <div className="lg:col-span-3 min-w-0">{children}</div>
              <aside
                aria-label={`${title} - actions`}
                className="lg:col-span-1 border-t lg:border-t-0 lg:border-s border-slate-200/90 pt-4 lg:pt-0 lg:ps-4 min-w-0"
              >
                {actionsColumn}
              </aside>
            </div>
          ) : (
            children
          )}
        </CardContent>
      )}
    </Card>
  );
}
