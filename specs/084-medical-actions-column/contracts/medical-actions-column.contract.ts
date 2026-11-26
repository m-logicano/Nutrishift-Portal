/**
 * Contract: Medical Actions Column Interface & Component Boundaries
 * Feature: 084-medical-actions-column
 */

import { z } from 'zod';
import type React from 'react';
import type { AdminUiLocale } from '@/config/locale';
import type { DossierHeaderTone } from '@/config/patient-profile';

export const MEDICAL_DOSSIER_SECTIONS = [
  'clinical',
  'eatingBehavior',
  'dietaryPreferences',
  'weightHistory',
  'lifestyleActivity',
  'familyHistory',
] as const;

export type MedicalDossierSectionKey = (typeof MEDICAL_DOSSIER_SECTIONS)[number];

export const MedicalDossierSectionKeySchema = z.enum(MEDICAL_DOSSIER_SECTIONS);

export interface SectionActionsCopy {
  readonly columnTitle: string;
  readonly columnSubtitle: string;
  readonly noActionsTitle: string;
  readonly noActionsDescription: string;
  readonly activeCountBadge: (count: number) => string;
  readonly conditionPrefix: string;
  readonly tagsPrefix: string;
  readonly severities: {
    readonly advisory: string;
    readonly important: string;
    readonly critical: string;
  };
}

export interface ProposedClinicalActionContract {
  readonly ruleId: string;
  readonly ruleName: string;
  readonly category: string;
  readonly actionType: string;
  readonly titleAr: string;
  readonly titleEn: string;
  readonly descriptionAr: string;
  readonly descriptionEn: string;
  readonly dietaryTags: string[];
  readonly severity: 'advisory' | 'important' | 'critical';
  readonly matchedCondition: string;
  readonly targetSection?: MedicalDossierSectionKey;
}

export interface SectionProposedActionsColumnProps {
  readonly actions: ProposedClinicalActionContract[];
  readonly locale?: AdminUiLocale;
  readonly copy?: SectionActionsCopy;
}

export interface PatientDossierSectionCardContractProps {
  readonly title: string;
  readonly subtitle: string;
  readonly icon: React.ReactElement;
  readonly tone: DossierHeaderTone;
  readonly badge?: React.ReactElement;
  readonly defaultOpen?: boolean;
  readonly collapseLabel?: string;
  readonly expandLabel?: string;
  readonly actionsColumn?: React.ReactNode;
  readonly children: React.ReactNode;
}
