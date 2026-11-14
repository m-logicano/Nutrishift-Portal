import type { CareSession, CareModality, CareSessionStatus } from './care-session.contract';
import type { VitalSignsRecord, QuickVitalsInput } from './vitals.contract';

export interface CareSessionFilter {
  date?: string;
  modality: CareModality;
  practitionerId?: string;
  branchId?: string;
  status?: CareSessionStatus | 'all';
}

export interface CareAssessmentFilter {
  status?: 'all' | 'submitted' | 'in_review' | 'approved' | 'conflict';
  modality?: CareModality | 'all';
  search?: string;
  limit?: number;
}

export interface CareNutritionPlanFilter {
  tier?: string;
  modality?: CareModality | 'all';
  status?: 'pending' | 'in_progress' | 'completed';
  limit?: number;
}

export interface CareVitalsFilter {
  patientId?: string;
  fromDate?: string;
  toDate?: string;
  visceralRisk?: 'Normal' | 'Elevated' | 'High Risk' | 'all';
  limit?: number;
}

export interface StaffActor {
  email: string;
  name: string;
  role: string;
}

export interface ICareGateway {
  getSessions(filter: CareSessionFilter): Promise<CareSession[]>;
  updateSessionStatus(sessionId: string, newStatus: CareSessionStatus, actor: StaffActor): Promise<void>;
  getVitalsLedger(filter: CareVitalsFilter): Promise<VitalSignsRecord[]>;
  recordQuickVitals(input: QuickVitalsInput, actor: StaffActor): Promise<VitalSignsRecord>;
}
