import 'server-only';
import { NutriUser, UserKind, StaffRole, PatientTier, UserRole } from './types';
import { findOrCreateGhostMember } from '@/lib/ghost/admin';
import { resolvePatientByIdentifier } from '@/lib/erpnext/services';

interface ERPLoginResponse {
  message?: string;
  home_page?: string;
  full_name?: string;
}

interface FrappeRoleItem {
  role: string;
}

interface FrappeUserResponse {
  data?: {
    name?: string;
    email?: string;
    full_name?: string;
    roles?: FrappeRoleItem[];
  };
}

/**
 * Checks ERPNext for staff roles for a given email or username.
 */
export async function checkERPNextStaffRole(identifier: string): Promise<StaffRole | null> {
  const baseUrl = process.env.ERPNEXT_URL?.replace(/\/$/, '') || 'https://erpn.nutri-shift.com';
  const cleanId = identifier.trim().toLowerCase();

  if (!process.env.ERPNEXT_ADMIN_API_KEY || !process.env.ERPNEXT_ADMIN_API_SECRET) {
    return null;
  }

  try {
    const userRes = await fetch(`${baseUrl}/api/resource/User/${encodeURIComponent(cleanId)}`, {
      headers: {
        Authorization: `token ${process.env.ERPNEXT_ADMIN_API_KEY}:${process.env.ERPNEXT_ADMIN_API_SECRET}`,
        Accept: 'application/json',
      },
      cache: 'no-store',
    });

    if (!userRes.ok) return null;

    const userData: FrappeUserResponse = await userRes.json();
    const roles = (userData.data?.roles || []).map((r) => r.role.toLowerCase());

    if (
      roles.includes('system manager') ||
      roles.includes('administrator') ||
      roles.includes('healthcare administrator') ||
      cleanId === 'administrator'
    ) {
      return 'admin';
    }
    if (
      roles.includes('receptionist') ||
      roles.includes('front desk') ||
      roles.includes('nursing user') ||
      roles.includes('support team')
    ) {
      return 'receptionist';
    }
    if (
      roles.includes('dietitian') ||
      roles.includes('nutritionist') ||
      roles.includes('physician')
    ) {
      return 'dietitian';
    }
    return null;
  } catch (err) {
    console.warn('[ERPNext Staff Check] Error:', err);
    return null;
  }
}

export async function loginWithERPNext(identifier: string, password: string): Promise<NutriUser | null> {
  const baseUrl = process.env.ERPNEXT_URL?.replace(/\/$/, '') || 'https://erpn.nutri-shift.com';
  const cleanId = identifier.trim();
  const isEmail = cleanId.includes('@');

  try {
    // 1. Resolve Patient & Customer via cascading identifier lookup (Email or Phone)
    // Skip Next.js fetch cache so newly registered customers resolve immediately on post-signup login.
    const { customer, patient } = await resolvePatientByIdentifier(cleanId, { skipCache: true });

    // Determine login username to pass to Frappe
    const frappeUsername = (customer?.email_id || (isEmail ? cleanId.toLowerCase() : cleanId)).trim();

    let authenticated = false;
    let fullName = patient?.patient_name || customer?.customer_name || cleanId.split('@')[0];
    let staffRole: StaffRole | undefined;
    let isStaff = false;

    // 2. Try authenticating with Frappe / ERPNext Desk User API
    try {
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
      });

      if (loginRes.ok) {
        const loginData: ERPLoginResponse = await loginRes.json();
        if (loginData.full_name) {
          fullName = loginData.full_name;
        }
        authenticated = true;

        // Query User Roles via Admin API
        const roleFromERP = await checkERPNextStaffRole(frappeUsername);
        if (roleFromERP) {
          isStaff = true;
          staffRole = roleFromERP;
        }
      }
    } catch (err) {
      console.warn('[ERPNext Login] Method login error:', err);
    }

    // 3. In accordance with SEC-01 & Constitution Principle I (Fail Loud), strictly require successful Frappe credentials authentication
    if (!authenticated) {
      console.warn(`[ERPNext Login] Invalid credentials for identifier: ${cleanId}`);
      return null;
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
      } else if (rawTier === 'admin' && !isStaff) {
        isStaff = true;
        staffRole = 'admin';
      }
    }

    const role: UserRole = isStaff && staffRole ? staffRole : patient ? tier : 'customer';

    // Normalized user email for Auth.js session (virtual email if only phone was used)
    const userEmail =
      customer?.email_id ||
      (isEmail ? cleanId.toLowerCase() : `${cleanId.replace(/[^0-9]/g, '')}@portal.nutri-shift.com`);

    // 5. Auto-provision or link Ghost Member in background (only for patients or content users)
    let ghostMemberId = '';
    if (!isStaff && (customer?.email_id || isEmail)) {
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
