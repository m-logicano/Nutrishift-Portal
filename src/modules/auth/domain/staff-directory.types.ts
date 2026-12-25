import type { PermissionKey } from '@/config/permissions';

export interface StaffUserItem {
  userId: string;
  email: string;
  frappeUserName?: string;
  fullName: string;
  mobileNo?: string | null;
  roleId: string;
  active: boolean;
  practitionerId?: string | null;
  customGranted: PermissionKey[];
  customRevoked: PermissionKey[];
  frappeRoles?: string[];
  isProtected?: boolean;
}

export interface PractitionerSummary {
  name: string;
  practitionerName: string;
  userId?: string | null;
  status?: string | null;
  department?: string | null;
}

export interface StaffMemberProfile {
  readonly member: StaffUserItem;
  readonly practitioner: PractitionerSummary | null;
  readonly overrideUpdatedAt: string | null;
  readonly overrideUpdatedBy: string | null;
}

export interface SecurityAuditItem {
  id: string;
  eventType: string;
  actorEmail: string;
  targetId?: string;
  details: string;
  timestamp: string;
}
