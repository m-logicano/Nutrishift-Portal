import type { CareSession, CareModality, CareSessionStatus } from './care-session.types';
import type {
  VitalSignsRecord,
  QuickVitalsInput,
  UpdateQuickVitalsInput,
  DeleteQuickVitalsInput,
} from './vitals.types';
import type { CareTaskboardResponse } from '@/modules/online-care/contracts/online-care.contract';
import type {
  ClinicalFlags,
  DispatchStatus,
  RecommendationDispatchSummary,
} from '@/modules/assessments/domain/assessment.types';

export interface CareSessionFilter {
  date?: string;
  modality: CareModality;
  practitionerId?: string;
  branchId?: string;
  status?: CareSessionStatus | 'all';
}

export interface CareVitalsFilter {
  patientId?: string;
  fromDate?: string;
  toDate?: string;
  visceralRisk?: 'Normal' | 'Elevated' | 'High Risk' | 'all';
  limit?: number;
}

export interface CareAssessmentListItem {
  name: string;
  id?: string;
  assessment_name?: string;
  assessment_date?: string;
  patient?: string | null;
  patientName?: string | null;
  patientPhone?: string | null;
  customer?: string | null;
  appointment?: string | null;
  status: string;
  weight_kg?: number | null;
  height_cm?: number | null;
  bmi?: number | null;
  conflictReason?: string | null;
  warnings?: string[];
  clinicalFlags?: ClinicalFlags;
  version?: number;
  reviewedBy?: string | null;
  reviewedAt?: string | null;
  hasPublicRecommendations?: boolean;
  recommendationDispatch?: RecommendationDispatchSummary | null;

  // Dispatched awaiting fields
  isDispatchedAwaiting?: boolean;
  dispatchStatus?: DispatchStatus;
  assessmentUrl?: string;
  formId?: string;
  formTitleAr?: string | null;
  formTitleEn?: string | null;
  dispatchMessageAr?: string | null;
  dispatchMessageEn?: string | null;
  patientSalutationAr?: string | null;
  patientSalutationEn?: string | null;
}

export interface StaffActor {
  email: string;
  name: string;
  role: string;
}

export interface ICareGateway {
  getSessions(filter: CareSessionFilter): Promise<CareSession[]>;
  updateSessionStatus(sessionId: string, newStatus: CareSessionStatus, actor: StaffActor, tenantId?: string): Promise<void>;
  getFilteredAssessments(modality: CareModality, status?: string): Promise<CareAssessmentListItem[]>;
  getCareTaskboard(modality: CareModality): Promise<CareTaskboardResponse>;
  getVitalsLedger(filter: CareVitalsFilter): Promise<VitalSignsRecord[]>;
  recordQuickVitals(input: QuickVitalsInput, actor: StaffActor): Promise<VitalSignsRecord>;
  updateQuickVitals(input: UpdateQuickVitalsInput, actor: StaffActor): Promise<VitalSignsRecord>;
  deleteQuickVitals(input: DeleteQuickVitalsInput, actor: StaffActor): Promise<{ appointmentId: string | null }>;
}
