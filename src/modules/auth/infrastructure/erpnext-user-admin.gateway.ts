import 'server-only';
import { z } from 'zod';
import { erpnext, ERPNextApiError } from '@/lib/erpnext/client';
import { ConfigurationError } from '@/lib/errors';
import type { StaffRole } from '@/config/permissions';
import {
  isCustomerOnlyFrappeUser,
  MANAGED_FRAPPE_PORTAL_ROLES,
  PORTAL_ROLE_FRAPPE_CANDIDATES,
  STAFF_DIRECTORY_CONFIG,
} from '@/config/staff-management';
import type { PractitionerSummary } from '../domain/staff-directory.types';

const FrappeRoleItemSchema = z.object({
  role: z.string(),
});

const RawFrappeUserListItemSchema = z.object({
  name: z.string(),
  email: z.string().optional().nullable(),
  full_name: z.string().optional().nullable(),
  first_name: z.string().optional().nullable(),
  enabled: z.union([z.number(), z.boolean()]).optional().default(1),
  user_type: z.string().optional().nullable(),
});

const RawFrappeUserDocSchema = RawFrappeUserListItemSchema.extend({
  mobile_no: z.string().optional().nullable(),
  roles: z.array(FrappeRoleItemSchema).optional().default([]),
});

const RawRoleNameSchema = z.object({
  name: z.string(),
});

const RawPractitionerSchema = z.object({
  name: z.string(),
  practitioner_name: z.string().optional().nullable(),
  user_id: z.string().optional().nullable(),
  status: z.string().optional().nullable(),
  department: z.string().optional().nullable(),
});

export interface ERPNextUserWithRoles {
  readonly name: string;
  readonly email: string;
  readonly fullName: string;
  readonly mobileNo?: string | null;
  readonly enabled: boolean;
  readonly userType: string;
  readonly roles: string[];
}

function normalizeUserDoc(raw: z.infer<typeof RawFrappeUserDocSchema>): ERPNextUserWithRoles {
  const cleanName = raw.name.trim();
  const resolvedEmail = (raw.email || cleanName).trim().toLowerCase();
  const resolvedFullName = (raw.full_name || raw.first_name || cleanName).trim();

  return {
    name: cleanName,
    email: resolvedEmail,
    fullName: resolvedFullName,
    mobileNo: raw.mobile_no?.trim() || null,
    enabled: raw.enabled !== 0 && raw.enabled !== false,
    userType: (raw.user_type || STAFF_DIRECTORY_CONFIG.websiteUserType).trim(),
    roles: (raw.roles ?? []).map((r) => r.role.trim()).filter(Boolean),
  };
}

function normalizePractitionerDoc(raw: z.infer<typeof RawPractitionerSchema>): PractitionerSummary {
  return {
    name: raw.name,
    practitionerName: (raw.practitioner_name || raw.name).trim(),
    userId: raw.user_id ? raw.user_id.trim() : null,
    status: raw.status ?? null,
    department: raw.department ?? null,
  };
}

function splitFirstAndLastName(fullName: string): { firstName: string; lastName?: string } {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length <= 1) {
    return { firstName: parts[0] || fullName.trim() };
  }
  return {
    firstName: parts[0]!,
    lastName: parts.slice(1).join(' '),
  };
}

function computeMergedFrappeRoles(
  existingRoles: readonly string[],
  options: {
    readonly stripRoles?: readonly string[];
    readonly ensureRoles?: readonly string[];
    readonly replaceManagedRoles?: boolean;
  }
): Array<{ role: string }> {
  const managedLower = new Set(MANAGED_FRAPPE_PORTAL_ROLES.map((r) => r.trim().toLowerCase()));
  const stripLower = new Set((options.stripRoles ?? []).map((r) => r.trim().toLowerCase()));
  const retainedRoles = existingRoles.filter((role) => {
    const lower = role.trim().toLowerCase();
    if (stripLower.has(lower)) return false;
    if (options.replaceManagedRoles && managedLower.has(lower)) return false;
    return true;
  });

  const retainedLower = new Set(retainedRoles.map((r) => r.trim().toLowerCase()));
  const mergedRoles = [...retainedRoles];
  for (const role of options.ensureRoles ?? []) {
    const lower = role.trim().toLowerCase();
    if (!retainedLower.has(lower)) {
      mergedRoles.push(role);
      retainedLower.add(lower);
    }
  }
  return mergedRoles.map((role) => ({ role }));
}

/**
 * Typed ERPNext REST gateway for managing Frappe Users, Roles, and Healthcare Practitioners.
 */
export class ERPNextUserAdminGateway {
  /**
   * Lists active Frappe Role names configured in ERPNext.
   */
  async listActiveFrappeRoles(): Promise<string[]> {
    const params = new URLSearchParams({
      fields: JSON.stringify(['name']),
      filters: JSON.stringify([['disabled', '=', 0]]),
      limit_page_length: String(STAFF_DIRECTORY_CONFIG.roleListLimit),
    });
    const docs = await erpnext.get<Array<z.infer<typeof RawRoleNameSchema>>>(
      `/api/resource/Role?${params.toString()}`,
      z.array(RawRoleNameSchema),
      { revalidate: 300, tags: ['erpnext-roles'] }
    );
    return docs.map((d) => d.name.trim()).filter(Boolean);
  }

  /**
   * Intersects candidate Frappe roles for a portal role against active roles on ERPNext.
   * Throws ConfigurationError if zero candidate roles exist on the live server.
   */
  async resolveValidFrappeRolesForPortalRole(portalRole: StaffRole): Promise<string[]> {
    const activeRoles = await this.listActiveFrappeRoles();
    const activeLower = new Map(activeRoles.map((r) => [r.toLowerCase(), r]));
    const candidates = PORTAL_ROLE_FRAPPE_CANDIDATES[portalRole];
    const matched = candidates
      .map((candidate) => activeLower.get(candidate.toLowerCase()))
      .filter((role): role is string => Boolean(role));

    if (matched.length === 0) {
      throw new ConfigurationError(
        `ERPNext Frappe Roles for [${portalRole}]`,
        `None of the configured candidate roles (${candidates.join(', ')}) exist or are enabled in ERPNext Role DocType.`
      );
    }

    return matched;
  }

  /**
   * Fetches a single Frappe User record including its `roles` child table, or null if not found.
   * For email identifiers whose User.name differs (e.g. Administrator), falls back to an exact email query on 404.
   */
  async getUserWithRoles(identifier: string): Promise<ERPNextUserWithRoles | null> {
    const cleanId = identifier.trim();
    if (!cleanId) return null;

    try {
      const doc = await erpnext.get<z.infer<typeof RawFrappeUserDocSchema>>(
        `/api/resource/User/${encodeURIComponent(cleanId)}`,
        RawFrappeUserDocSchema,
        { revalidate: 0 }
      );
      return normalizeUserDoc(doc);
    } catch (err) {
      if (!(err instanceof ERPNextApiError && err.status === 404)) {
        throw err;
      }
    }

    if (!cleanId.includes('@')) {
      return null;
    }

    const params = new URLSearchParams({
      fields: JSON.stringify(['name']),
      filters: JSON.stringify([['email', '=', cleanId.toLowerCase()]]),
      limit_page_length: '1',
    });
    const matches = await erpnext.get<Array<z.infer<typeof RawRoleNameSchema>>>(
      `/api/resource/User?${params.toString()}`,
      z.array(RawRoleNameSchema),
      { revalidate: 0 }
    );
    const matchedName = matches?.[0]?.name?.trim();
    if (!matchedName || matchedName.toLowerCase() === cleanId.toLowerCase()) {
      return null;
    }

    try {
      const doc = await erpnext.get<z.infer<typeof RawFrappeUserDocSchema>>(
        `/api/resource/User/${encodeURIComponent(matchedName)}`,
        RawFrappeUserDocSchema,
        { revalidate: 0 }
      );
      return normalizeUserDoc(doc);
    } catch (err) {
      if (err instanceof ERPNextApiError && err.status === 404) {
        return null;
      }
      throw err;
    }
  }

  /**
   * Checks whether an ERPNext Role grants Desk access (`desk_access === 1`).
   */
  async getRoleDeskAccess(roleName: string): Promise<boolean> {
    const doc = await erpnext.get<{ name: string; desk_access?: number | boolean }>(
      `/api/resource/Role/${encodeURIComponent(roleName.trim())}`,
      z.object({
        name: z.string(),
        desk_access: z.union([z.number(), z.boolean()]).optional().default(0),
      }),
      { revalidate: 0 }
    );
    return doc.desk_access === 1 || doc.desk_access === true;
  }

  private async hydrateUserSummariesWithRoles(
    summaries: ReadonlyArray<z.infer<typeof RawFrappeUserListItemSchema>>
  ): Promise<ERPNextUserWithRoles[]> {
    const hydrated: ERPNextUserWithRoles[] = [];
    const batchSize = STAFF_DIRECTORY_CONFIG.userFetchBatchSize;

    for (let i = 0; i < summaries.length; i += batchSize) {
      const batch = summaries.slice(i, i + batchSize);
      const users = await Promise.all(
        batch.map((item) => this.getUserWithRoles(item.name))
      );

      for (let j = 0; j < users.length; j++) {
        const userDoc = users[j];
        if (userDoc) {
          hydrated.push(userDoc);
          continue;
        }
        const fallbackItem = batch[j];
        if (fallbackItem) {
          hydrated.push(
            normalizeUserDoc({
              ...fallbackItem,
              roles: [],
            })
          );
        }
      }
    }

    return hydrated;
  }

  private async listUsersByUserType(
    userType: typeof STAFF_DIRECTORY_CONFIG.systemUserType | typeof STAFF_DIRECTORY_CONFIG.websiteUserType
  ): Promise<ERPNextUserWithRoles[]> {
    const params = new URLSearchParams({
      fields: JSON.stringify(['name', 'email', 'full_name', 'first_name', 'enabled', 'user_type']),
      filters: JSON.stringify([
        ['user_type', '=', userType],
        ['name', 'not in', [...STAFF_DIRECTORY_CONFIG.excludedUserIds]],
      ]),
      order_by: 'creation asc',
      limit_page_length: String(STAFF_DIRECTORY_CONFIG.userListLimit),
    });

    const summaries = await erpnext.get<Array<z.infer<typeof RawFrappeUserListItemSchema>>>(
      `/api/resource/User?${params.toString()}`,
      z.array(RawFrappeUserListItemSchema),
      { revalidate: 0 }
    );

    return this.hydrateUserSummariesWithRoles(summaries);
  }

  /**
   * Lists Frappe System Users (both active and disabled) and hydrates their roles in bounded batches.
   * Fails loud if hydrating user roles fails so staff permissions are never silently degraded.
   */
  async listStaffCandidateUsers(): Promise<ERPNextUserWithRoles[]> {
    return this.listUsersByUserType(STAFF_DIRECTORY_CONFIG.systemUserType);
  }

  /**
   * Lists all Frappe Website Users plus any misclassified Customer-only System Users.
   */
  async listWebsiteAndPortalUsers(): Promise<ERPNextUserWithRoles[]> {
    const [websiteUsers, systemUsers] = await Promise.all([
      this.listUsersByUserType(STAFF_DIRECTORY_CONFIG.websiteUserType),
      this.listUsersByUserType(STAFF_DIRECTORY_CONFIG.systemUserType),
    ]);

    const seen = new Set(websiteUsers.map((u) => u.name.trim().toLowerCase()));
    const leakedCustomers = systemUsers.filter(
      (u) => !seen.has(u.name.trim().toLowerCase()) && isCustomerOnlyFrappeUser(u.roles)
    );

    return [...websiteUsers, ...leakedCustomers];
  }

  /**
   * Creates a Frappe User record in ERPNext.
   * Fails loud and rolls back if a Website User is coerced to System User by ERPNext role desk_access.
   */
  async createFrappeUser(input: {
    email: string;
    fullName: string;
    password: string;
    userType: typeof STAFF_DIRECTORY_CONFIG.systemUserType | typeof STAFF_DIRECTORY_CONFIG.websiteUserType;
    roles: readonly string[];
    mobileNo?: string;
  }): Promise<ERPNextUserWithRoles> {
    const cleanEmail = input.email.trim().toLowerCase();
    const cleanFullName = input.fullName.trim();
    const { firstName, lastName } = splitFirstAndLastName(cleanFullName);

    const payload: Record<string, unknown> = {
      email: cleanEmail,
      first_name: firstName,
      ...(lastName ? { last_name: lastName } : {}),
      full_name: cleanFullName,
      new_password: input.password,
      user_type: input.userType,
      enabled: 1,
      send_welcome_email: 0,
      roles: input.roles.map((role) => ({ role })),
    };

    if (input.mobileNo?.trim()) {
      payload.mobile_no = input.mobileNo.trim();
    }

    const created = await erpnext.post<z.infer<typeof RawFrappeUserDocSchema>>(
      '/api/resource/User',
      RawFrappeUserDocSchema,
      payload,
      { revalidate: 0 }
    );

    const normalized = normalizeUserDoc(created);
    if (
      input.userType === STAFF_DIRECTORY_CONFIG.websiteUserType &&
      normalized.userType !== STAFF_DIRECTORY_CONFIG.websiteUserType
    ) {
      try {
        await this.deleteFrappeUser(normalized.name || cleanEmail);
      } catch (rollbackErr) {
        console.error('[ERPNextUserAdminGateway] Rollback after user_type mismatch failed:', {
          email: cleanEmail,
          error: rollbackErr,
        });
      }
      throw new ConfigurationError(
        'ERPNext Frappe Website User Type',
        `ERPNext coerced user [${cleanEmail}] from Website User to [${normalized.userType}]. Verify Role/Customer.desk_access is 0.`
      );
    }

    return normalized;
  }

  /**
   * Updates a Frappe User record.
   * When `replaceManagedRoles` is true, strips stale portal-managed Frappe roles before applying `ensureRoles`,
   * preserving unrelated ERPNext Desk roles (e.g. HR Manager, Stock User).
   * When `stripRoles` is supplied, removes those roles case-insensitively before applying `ensureRoles`.
   */
  async updateFrappeUser(
    identifier: string,
    updates: {
      enabled?: boolean;
      newPassword?: string;
      userType?: typeof STAFF_DIRECTORY_CONFIG.systemUserType | typeof STAFF_DIRECTORY_CONFIG.websiteUserType;
      stripRoles?: readonly string[];
      ensureRoles?: readonly string[];
      replaceManagedRoles?: boolean;
    }
  ): Promise<ERPNextUserWithRoles> {
    const cleanId = identifier.trim();
    const payload: Record<string, unknown> = {};

    if (updates.enabled !== undefined) {
      payload.enabled = updates.enabled ? 1 : 0;
    }

    if (updates.newPassword !== undefined) {
      payload.new_password = updates.newPassword;
    }

    if (updates.userType !== undefined) {
      payload.user_type = updates.userType;
    }

    const hasRoleUpdates = Boolean(
      (updates.ensureRoles && updates.ensureRoles.length > 0) ||
        (updates.stripRoles && updates.stripRoles.length > 0)
    );
    if (hasRoleUpdates) {
      const existing = await this.getUserWithRoles(cleanId);
      if (!existing) {
        throw new ERPNextApiError(404, `/api/resource/User/${encodeURIComponent(cleanId)}`, 'User not found');
      }
      payload.roles = computeMergedFrappeRoles(existing.roles, updates);
    }

    const updated = await erpnext.put<z.infer<typeof RawFrappeUserDocSchema>>(
      `/api/resource/User/${encodeURIComponent(cleanId)}`,
      RawFrappeUserDocSchema,
      payload
    );

    const normalized = normalizeUserDoc(updated);
    if (
      updates.userType === STAFF_DIRECTORY_CONFIG.websiteUserType &&
      normalized.userType !== STAFF_DIRECTORY_CONFIG.websiteUserType
    ) {
      throw new ConfigurationError(
        'ERPNext Frappe Website User Type',
        `ERPNext coerced User [${normalized.email}] to [${normalized.userType}] instead of [${STAFF_DIRECTORY_CONFIG.websiteUserType}]. Ensure Role "${normalized.roles.join(', ')}" does not have Desk Access (desk_access=1).`
      );
    }

    return normalized;
  }

  /**
   * Renames an existing Frappe User document (e.g., migrating a synthetic phone-only email
   * to a real Gmail) so the user's password hash and login credentials remain intact.
   */
  async renameFrappeUser(oldEmail: string, newEmail: string): Promise<string> {
    const cleanOld = oldEmail.trim().toLowerCase();
    const cleanNew = newEmail.trim().toLowerCase();
    if (!cleanOld || !cleanNew || cleanOld === cleanNew) {
      throw new Error('[ERPNextUserAdminGateway] Distinct oldEmail and newEmail are required');
    }

    const result = await erpnext.post<unknown>(
      '/api/method/frappe.client.rename_doc',
      z.unknown(),
      {
        doctype: 'User',
        old_name: cleanOld,
        new_name: cleanNew,
        merge: 0,
      },
      { revalidate: 0 }
    );
    return typeof result === 'string' && result.trim() ? result.trim() : cleanNew;
  }

  /**
   * Deletes a newly created Frappe User during atomic multi-step rollback.
   */
  async deleteFrappeUser(identifier: string): Promise<void> {
    await erpnext.delete(`/api/resource/User/${encodeURIComponent(identifier.trim())}`, z.unknown(), {
      revalidate: 0,
    });
  }

  /**
   * Lists Healthcare Practitioner documents from ERPNext.
   */
  async listHealthcarePractitioners(): Promise<PractitionerSummary[]> {
    const params = new URLSearchParams({
      fields: JSON.stringify(['name', 'practitioner_name', 'user_id', 'status', 'department']),
      limit_page_length: String(STAFF_DIRECTORY_CONFIG.practitionerListLimit),
    });

    const docs = await erpnext.get<Array<z.infer<typeof RawPractitionerSchema>>>(
      `/api/resource/Healthcare Practitioner?${params.toString()}`,
      z.array(RawPractitionerSchema),
      { revalidate: 0 }
    );

    return docs.map(normalizePractitionerDoc);
  }

  /**
   * Links an existing ERPNext Healthcare Practitioner to a Frappe User email (`user_id`).
   */
  async linkUserToHealthcarePractitioner(
    practitionerName: string,
    userEmail: string
  ): Promise<PractitionerSummary> {
    const doc = await erpnext.put<z.infer<typeof RawPractitionerSchema>>(
      `/api/resource/Healthcare Practitioner/${encodeURIComponent(practitionerName.trim())}`,
      RawPractitionerSchema,
      { user_id: userEmail.trim().toLowerCase() }
    );
    return normalizePractitionerDoc(doc);
  }

  /**
   * Creates a new Healthcare Practitioner document linked to a Frappe User (`user_id`).
   */
  async createHealthcarePractitioner(input: {
    practitionerName: string;
    userEmail: string;
    department?: string;
    mobilePhone?: string;
  }): Promise<PractitionerSummary> {
    const cleanName = input.practitionerName.trim();
    const { firstName, lastName } = splitFirstAndLastName(cleanName);

    const payload: Record<string, unknown> = {
      first_name: firstName,
      ...(lastName ? { last_name: lastName } : {}),
      practitioner_name: cleanName,
      user_id: input.userEmail.trim().toLowerCase(),
      status: 'Active',
    };

    if (input.department?.trim()) {
      payload.department = input.department.trim();
    }
    if (input.mobilePhone?.trim()) {
      payload.mobile_phone = input.mobilePhone.trim();
    }

    const doc = await erpnext.post<z.infer<typeof RawPractitionerSchema>>(
      '/api/resource/Healthcare Practitioner',
      RawPractitionerSchema,
      payload,
      { revalidate: 0 }
    );

    return normalizePractitionerDoc(doc);
  }
}

export const erpnextUserAdminGateway = new ERPNextUserAdminGateway();
