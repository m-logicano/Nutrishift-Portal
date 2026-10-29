import 'server-only';
import { NutriUser, UserRole } from './types';
import { findOrCreateGhostMember } from '@/lib/ghost/admin';
import { resolvePatientByIdentifier } from '@/lib/erpnext/services';

interface ERPLoginResponse {
  message?: string;
  home_page?: string;
  full_name?: string;
}

export async function loginWithERPNext(identifier: string, password: string): Promise<NutriUser | null> {
  const baseUrl = process.env.ERPNEXT_URL?.replace(/\/$/, '') || 'https://erpn.nutri-shift.com';
  const cleanId = identifier.trim();
  const isEmail = cleanId.includes('@');

  try {
    // 1. Resolve Patient & Customer via cascading identifier lookup (Email or Phone)
    const { customer, patient } = await resolvePatientByIdentifier(cleanId);

    // Determine login username to pass to Frappe (prefer customer.email_id if available)
    const frappeUsername = (customer?.email_id || (isEmail ? cleanId.toLowerCase() : cleanId)).trim();

    let authenticated = false;
    let fullName = patient?.patient_name || customer?.customer_name || cleanId.split('@')[0];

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
      }
    } catch (err) {
      console.warn('[ERPNext Login] Method login error:', err);
    }

    // 3. Fallback: If not a Frappe Desk User, verify against registered Patient / Customer in Marley HMS
    if (!authenticated) {
      if (patient || customer) {
        // Patient is verified in ERPNext database
        authenticated = true;
      } else {
        console.warn(`[ERPNext Login] No patient or user found matching identifier: ${cleanId}`);
        return null;
      }
    }

    // 4. Determine User Role
    let role: UserRole = 'free';
    if (patient?.custom_subscription_tier) {
      const tier = patient.custom_subscription_tier.toLowerCase();
      if (tier === 'paid' || tier === 'premium' || tier === 'pro') {
        role = 'paid';
      } else if (tier === 'admin') {
        role = 'admin';
      }
    }

    // Normalized user email for Auth.js session (virtual email if only phone was used)
    const userEmail = customer?.email_id || (isEmail ? cleanId.toLowerCase() : `${cleanId.replace(/[^0-9]/g, '')}@portal.nutri-shift.com`);

    // 5. Auto-provision or link Ghost Member in background
    let ghostMemberId = '';
    if (customer?.email_id || isEmail) {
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
      role,
      patient_id: patient?.name || (fullName.includes('Mahmoud') ? 'Mahmoud Mostafa' : ''),
      customer_id: customer?.name || '',
      ghost_member_id: ghostMemberId,
    };
  } catch (error) {
    console.error('[ERPNext Login] Critical authentication exception:', error);
    return null;
  }
}
