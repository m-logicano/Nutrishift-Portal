import 'server-only';
import { NutriUser, UserKind, StaffRole, PatientTier, UserRole } from './types';
import { findOrCreateGhostMember } from '@/lib/ghost/admin';
import { resolvePatientByIdentifier } from '@/lib/erpnext/services';
import { isStaffRoleId } from '@/config/permissions';
import {
  inferPortalRoleFromFrappeRoles,
  isCustomerOnlyFrappeUser,
  STAFF_DIRECTORY_CONFIG,
} from '@/config/staff-management';
import { erpnextUserAdminGateway } from '@/modules/auth/infrastructure/erpnext-user-admin.gateway';
import { getStaffOverrides } from '@/modules/auth/infrastructure/role-policy.repo';

import { ERPNEXT_CONFIG } from '@/config/erpnext';

interface ERPLoginResponse {
  message?: string;
  home_page?: string;
  full_name?: string;
}

/**
 * Checks ERPNext for staff roles for a given email or username, honoring explicit
 * StaffOverrides when the ERPNext System User is enabled.
 * Rejects Website Users from ever elevating into staff sessions.
 * Fails loud on non-404 HTTP/network errors so transient outages do not silently
 * downgrade staff accounts into patient sessions.
 */
export async function checkERPNextStaffRole(identifier: string): Promise<StaffRole | null> {
  const cleanId = identifier.trim().toLowerCase();

  if (!process.env.ERPNEXT_ADMIN_API_KEY || !process.env.ERPNEXT_ADMIN_API_SECRET) {
    return null;
  }

  const erpUser = await erpnextUserAdminGateway.getUserWithRoles(cleanId);
  if (!erpUser || !erpUser.enabled) {
    return null;
  }

  if (
    erpUser.userType === STAFF_DIRECTORY_CONFIG.websiteUserType ||
    isCustomerOnlyFrappeUser(erpUser.roles)
  ) {
    return null;
  }

  const overrides = await getStaffOverrides();
  const docName = erpUser.name.trim();
  const emailLower = erpUser.email.trim().toLowerCase();
  const override =
    overrides[cleanId] ??
    overrides[emailLower] ??
    (docName ? overrides[docName] ?? overrides[docName.toLowerCase()] : undefined);
  if (override && isStaffRoleId(override.roleId)) {
    return override.roleId;
  }

  return inferPortalRoleFromFrappeRoles(erpUser.roles, docName || cleanId);
}

export async function loginWithERPNext(identifier: string, password: string): Promise<NutriUser | null> {
  const baseUrl = process.env.ERPNEXT_URL?.replace(/\/$/, '') || 'https://erpn.nutri-shift.com';
  const cleanId = identifier.trim();
  const isEmail = cleanId.includes('@');

  try {
    // 1. Resolve Patient & Customer via cascading identifier lookup (Email or Phone)
    // Skip Next.js fetch cache so newly registered customers resolve immediately on post-signup login.
    const { customer, patient } = await resolvePatientByIdentifier(cleanId, { skipCache: true });

    // For email logins, authenticate with the exact typed email (critical for family dependents
    // whose Frappe/Patient email differs from Customer.email_id). For phone logins, resolve
    // Patient.email before Customer.email_id.
    const frappeUsername = isEmail
      ? cleanId.toLowerCase()
      : (patient?.email?.trim().toLowerCase() || customer?.email_id?.trim().toLowerCase() || cleanId);

    let authenticated = false;
    let fullName = patient?.patient_name || customer?.customer_name || cleanId.split('@')[0];
    let staffRole: StaffRole | undefined;
    let isStaff = false;

    // 2. Authenticate with Frappe / ERPNext Desk User API
    const loginRes = await fetch(`${baseUrl}/api/method/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        usr: frappeUsername,
        pwd: password,
      }),
      cache: 'no-store',
      signal: AbortSignal.timeout(ERPNEXT_CONFIG.apiTimeoutMs),
    });

    if (loginRes.ok) {
      const loginData: ERPLoginResponse = await loginRes.json();
      if (loginData.full_name) {
        fullName = loginData.full_name;
      }
      authenticated = true;

      // Query User Roles via Admin API (throws on transient 5xx -> aborts login cleanly)
      const roleFromERP = await checkERPNextStaffRole(frappeUsername);
      if (roleFromERP) {
        isStaff = true;
        staffRole = roleFromERP;
      }
    }

    // 3. In accordance with SEC-01 & Constitution Principle I (Fail Loud), strictly require successful Frappe credentials authentication
    if (!authenticated) {
      console.warn(`[ERPNext Login] Invalid credentials for identifier: ${cleanId}`);
      return null;
    }

    // Block disabled non-staff patient/customer accounts from creating a new session
    if (!isStaff) {
      const patientDisabled = (patient?.status || '').trim().toLowerCase() === 'disabled';
      const customerDisabled = !patient && (customer?.disabled === 1 || customer?.disabled === true);
      if (patientDisabled || customerDisabled) {
        console.warn('[ERPNext Login] Blocked login for deactivated portal account:', {
          patientDisabled,
          customerDisabled,
        });
        return null;
      }
    }

    // 4. Resolve User Kind, Tier, and Role
    const kind: UserKind = isStaff ? 'staff' : patient ? 'patient' : 'customer';
    let tier: PatientTier = 'free';

    if (patient?.custom_subscription_tier) {
      const rawTier = patient.custom_subscription_tier.toLowerCase().trim();
      if (['starter', 'vip', 'intensive', 'elite'].includes(rawTier)) {
        tier = rawTier as PatientTier;
      } else if (rawTier === 'paid' || rawTier === 'premium' || rawTier === 'pro') {
        tier = 'vip';
      }
    }

    const role: UserRole = isStaff && staffRole ? staffRole : patient ? tier : 'customer';

    // Normalized user email for Auth.js session (preserve patient's own email over family Customer.email_id)
    const userEmail = isEmail
      ? (patient?.email?.trim().toLowerCase() || cleanId.toLowerCase())
      : (
          patient?.email?.trim().toLowerCase() ||
          customer?.email_id?.trim().toLowerCase() ||
          `${cleanId.replace(/[^0-9]/g, '')}@portal.nutri-shift.com`
        );

    // 5. Auto-provision or link Ghost Member in background (only for patients or content users)
    let ghostMemberId = '';
    if (!isStaff && (patient?.email || customer?.email_id || isEmail)) {
      try {
        const ghostMember = await findOrCreateGhostMember({
          email: userEmail,
          name: fullName,
          note: `Synced from ERPNext Marley HMS. Patient: ${patient?.name || 'Unassigned'}`,
        });
        ghostMemberId = ghostMember?.id || '';
      } catch (ghostErr) {
        console.warn('[Ghost Sync] Non-blocking sync warning:', ghostErr);
      }
    }

    return {
      id: patient?.name || customer?.name || userEmail,
      email: userEmail,
      name: fullName,
      kind,
      role,
      staffRole,
      tier,
      patient_id: patient?.name || '',
      customer_id: customer?.name || '',
      ghost_member_id: ghostMemberId,
    };
  } catch (error) {
    console.error('[ERPNext Login] Critical authentication exception:', error);
    return null;
  }
}
