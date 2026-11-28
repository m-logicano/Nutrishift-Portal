import { erpnext, ERPNextApiError } from '@/lib/erpnext/client';
import { z } from 'zod';

const FrappeUserDocSchema = z.object({
  name: z.string(),
  email: z.string().optional().nullable(),
  first_name: z.string().optional().nullable(),
  full_name: z.string().optional().nullable(),
});

export type FrappeUserDoc = z.infer<typeof FrappeUserDocSchema>;

/**
 * Gateway for Frappe User account identity and password verification/updates.
 */
export class ERPNextUserGateway {
  /**
   * Fetches Frappe User profile by email.
   */
  async getUserByEmail(email: string): Promise<FrappeUserDoc | null> {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) return null;
    try {
      return await erpnext.get<FrappeUserDoc>(
        `/api/resource/User/${encodeURIComponent(cleanEmail)}`,
        FrappeUserDocSchema,
        { revalidate: 0 }
      );
    } catch (err) {
      if (err instanceof ERPNextApiError && err.status === 404) {
        return null;
      }
      throw err;
    }
  }

  /**
   * Updates Frappe User display name (`first_name`) for the authenticated user email.
   */
  async updateUserDisplayName(email: string, fullName: string): Promise<FrappeUserDoc> {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) {
      throw new Error('[ERPNextUserGateway] email is required to update display name');
    }
    return erpnext.put<FrappeUserDoc>(
      `/api/resource/User/${encodeURIComponent(cleanEmail)}`,
      FrappeUserDocSchema,
      { first_name: fullName.trim() }
    );
  }

  /**
   * Verifies current password against Frappe `/api/method/login` before allowing changes.
   */
  async verifyCurrentPassword(email: string, currentPassword: string): Promise<boolean> {
    const baseUrl = (process.env.ERPNEXT_URL || 'https://erpn.nutri-shift.com').replace(/\/$/, '');
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !currentPassword) return false;

    const response = await fetch(`${baseUrl}/api/method/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        usr: cleanEmail,
        pwd: currentPassword,
      }),
      cache: 'no-store',
    });

    if (response.ok) return true;
    if (response.status === 401 || response.status === 403) return false;
    throw new Error(`[ERPNextUserGateway] Credential verification failed with status ${response.status}`);
  }

  /**
   * Updates Frappe User password (`new_password`) after current-password verification.
   */
  async updateUserPassword(email: string, newPassword: string): Promise<FrappeUserDoc> {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) {
      throw new Error('[ERPNextUserGateway] email is required to update password');
    }
    return erpnext.put<FrappeUserDoc>(
      `/api/resource/User/${encodeURIComponent(cleanEmail)}`,
      FrappeUserDocSchema,
      { new_password: newPassword }
    );
  }
}
