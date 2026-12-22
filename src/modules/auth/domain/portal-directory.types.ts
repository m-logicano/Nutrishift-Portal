export type PortalAccountStage = 'patient' | 'lead';

export interface PortalUserItem {
  readonly userId: string;
  readonly email: string;
  readonly frappeUserName: string;
  readonly fullName: string;
  readonly mobile: string | null;
  readonly active: boolean;
  readonly userType: string;
  readonly misclassifiedSystemUser: boolean;
  readonly stage: PortalAccountStage;
  readonly patientId: string | null;
  readonly patientName: string | null;
  readonly customerId: string | null;
  readonly customerName: string | null;
}
