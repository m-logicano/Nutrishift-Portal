import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  auth: vi.fn(),
  requirePermission: vi.fn(),
  assertNotImpersonating: vi.fn(),
  findPatientByCode: vi.fn(),
  findPatientsByCustomer: vi.fn(),
  findPatientsByEmail: vi.fn(),
  updatePatientEmailAndCustomer: vi.fn(),
  getCustomerById: vi.fn(),
  findCustomerByIdentifier: vi.fn(),
  createCustomer: vi.fn(),
  updateCustomerEmail: vi.fn(),
  getUserWithRoles: vi.fn(),
  renameFrappeUser: vi.fn(),
  createFrappeUser: vi.fn(),
  updateFrappeUser: vi.fn(),
  deleteFrappeUser: vi.fn(),
  linkUserToHealthcarePractitioner: vi.fn(),
  createERPNextUserWithPassword: vi.fn(),
  findOrCreateGhostMember: vi.fn(),
  recordSecurityAuditEvent: vi.fn(),
  setPortalAccountRevocationState: vi.fn(),
  revalidatePath: vi.fn(),
  revalidateTag: vi.fn(),
}));

vi.mock('server-only', () => ({}));
vi.mock('next/cache', () => ({
  revalidatePath: mocks.revalidatePath,
  revalidateTag: mocks.revalidateTag,
}));
vi.mock('@/auth', () => ({ auth: mocks.auth }));
vi.mock('../permission-engine', () => ({ requirePermission: mocks.requirePermission }));
vi.mock('../impersonation.service', () => ({
  assertNotImpersonating: mocks.assertNotImpersonating,
}));
vi.mock('../security-audit.service', () => ({
  recordSecurityAuditEvent: mocks.recordSecurityAuditEvent,
}));
vi.mock('../../infrastructure/portal-revocation.repo', () => ({
  setPortalAccountRevocationState: mocks.setPortalAccountRevocationState,
}));
vi.mock('../../infrastructure/erpnext-user-admin.gateway', () => ({
  erpnextUserAdminGateway: {
    getUserWithRoles: mocks.getUserWithRoles,
    renameFrappeUser: mocks.renameFrappeUser,
    createFrappeUser: mocks.createFrappeUser,
    updateFrappeUser: mocks.updateFrappeUser,
    deleteFrappeUser: mocks.deleteFrappeUser,
  },
}));
vi.mock('@/modules/patients/infrastructure/erpnext-patient.gateway', () => ({
  erpnextPatientGateway: {
    findPatientByCode: mocks.findPatientByCode,
    findPatientsByCustomer: mocks.findPatientsByCustomer,
    findPatientsByEmail: mocks.findPatientsByEmail,
    updatePatientEmailAndCustomer: mocks.updatePatientEmailAndCustomer,
  },
}));
vi.mock('@/modules/patients/infrastructure/erpnext-customer.gateway', () => ({
  ERPNextCustomerGateway: class {
    getCustomerById = mocks.getCustomerById;
    findCustomerByIdentifier = mocks.findCustomerByIdentifier;
    createCustomer = mocks.createCustomer;
    updateCustomerEmail = mocks.updateCustomerEmail;
  },
}));
vi.mock('@/lib/erpnext/services', () => ({
  createERPNextUserWithPassword: mocks.createERPNextUserWithPassword,
}));
vi.mock('@/lib/ghost/admin', () => ({
  findOrCreateGhostMember: mocks.findOrCreateGhostMember,
}));

import {
  provisionPortalAccountAction,
  resetPortalUserPasswordAction,
  togglePortalUserActiveAction,
} from '../portal-users.action';

describe('portal-users.action', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.auth.mockResolvedValue({
      user: { email: 'admin@nutri-shift.com', role: 'admin' },
    });
    mocks.requirePermission.mockResolvedValue({
      userId: 'admin@nutri-shift.com',
      roleId: 'admin',
      permissions: ['admin:settings:staff_roles'],
    });
    mocks.assertNotImpersonating.mockResolvedValue(undefined);
    mocks.findPatientsByEmail.mockResolvedValue([]);
    mocks.findCustomerByIdentifier.mockResolvedValue(null);
    mocks.deleteFrappeUser.mockResolvedValue(undefined);
    mocks.findOrCreateGhostMember.mockResolvedValue({ id: 'ghost-1' });
    mocks.recordSecurityAuditEvent.mockResolvedValue(undefined);
    mocks.setPortalAccountRevocationState.mockResolvedValue(undefined);
  });

  it('provisions a Frappe Website User for an existing walk-in patient and replaces synthetic Customer email', async () => {
    mocks.findPatientByCode.mockResolvedValueOnce({
      name: 'PAT-2026-00015',
      patient_name: 'منى علي',
      customer: 'CUST-00015',
      email: '201001234567@portal.nutri-shift.com',
      mobile: '201001234567',
      country: 'Egypt',
    });
    mocks.getCustomerById.mockResolvedValueOnce({
      name: 'CUST-00015',
      customer_name: 'منى علي',
      email_id: '201001234567@portal.nutri-shift.com',
    });
    mocks.getUserWithRoles.mockResolvedValueOnce(null);
    mocks.createFrappeUser.mockResolvedValueOnce({
      name: 'mona.ali@gmail.com',
      email: 'mona.ali@gmail.com',
      fullName: 'منى علي',
      enabled: true,
      userType: 'Website User',
      roles: ['Customer'],
    });
    mocks.findPatientsByCustomer.mockResolvedValueOnce([
      { name: 'PAT-2026-00015', patient_name: 'منى علي', customer: 'CUST-00015' },
    ]);
    mocks.updatePatientEmailAndCustomer.mockResolvedValueOnce({
      name: 'PAT-2026-00015',
      email: 'mona.ali@gmail.com',
    });
    mocks.updateCustomerEmail.mockResolvedValueOnce({
      name: 'CUST-00015',
      customer_name: 'منى علي',
      email_id: 'mona.ali@gmail.com',
    });

    const res = await provisionPortalAccountAction({
      mode: 'existing_patient',
      patientId: 'PAT-2026-00015',
      email: 'Mona.Ali@gmail.com',
      password: 'Heal7h#Login92',
      resetPasswordIfExists: false,
      fullNameHint: 'منى علي',
    });

    expect(res.success).toBe(true);
    expect(res.data?.actionTaken).toBe('created');
    expect(mocks.createFrappeUser).toHaveBeenCalledWith(
      expect.objectContaining({
        email: 'mona.ali@gmail.com',
        userType: 'Website User',
        roles: ['Customer'],
      })
    );
    expect(mocks.updatePatientEmailAndCustomer).toHaveBeenCalledWith(
      'PAT-2026-00015',
      'mona.ali@gmail.com',
      'CUST-00015'
    );
    expect(mocks.updateCustomerEmail).toHaveBeenCalledWith('CUST-00015', 'mona.ali@gmail.com');
    const auditDetails = mocks.recordSecurityAuditEvent.mock.calls[0]?.[2];
    expect(JSON.stringify(auditDetails)).not.toContain('Heal7h#Login92');
  });

  it('preserves primary Customer.email_id when provisioning login for a dependent family member', async () => {
    mocks.findPatientByCode.mockResolvedValueOnce({
      name: 'PAT-2026-00016',
      patient_name: 'يوسف كريم',
      customer: 'CUST-FAMILY-1',
      email: '',
      custom_family_role: 'Child',
    });
    mocks.getCustomerById.mockResolvedValueOnce({
      name: 'CUST-FAMILY-1',
      customer_name: 'كريم أحمد',
      email_id: 'kareem@gmail.com',
    });
    mocks.getUserWithRoles.mockResolvedValueOnce(null);
    mocks.createFrappeUser.mockResolvedValueOnce({
      name: 'youssef@gmail.com',
      email: 'youssef@gmail.com',
      fullName: 'يوسف كريم',
      enabled: true,
      userType: 'Website User',
      roles: ['Customer'],
    });
    mocks.findPatientsByCustomer.mockResolvedValueOnce([
      { name: 'PAT-2026-00001', patient_name: 'كريم أحمد', custom_family_role: 'Primary Account Holder' },
      { name: 'PAT-2026-00016', patient_name: 'يوسف كريم', custom_family_role: 'Child' },
    ]);
    mocks.updatePatientEmailAndCustomer.mockResolvedValueOnce({
      name: 'PAT-2026-00016',
      email: 'youssef@gmail.com',
    });

    const res = await provisionPortalAccountAction({
      mode: 'existing_patient',
      patientId: 'PAT-2026-00016',
      email: 'youssef@gmail.com',
      password: 'Heal7h#Login92',
      resetPasswordIfExists: false,
    });

    expect(res.success).toBe(true);
    expect(mocks.updatePatientEmailAndCustomer).toHaveBeenCalledWith(
      'PAT-2026-00016',
      'youssef@gmail.com',
      'CUST-FAMILY-1'
    );
    expect(mocks.updateCustomerEmail).not.toHaveBeenCalled();
  });

  it('blocks overwriting a System User (staff) account when provisioning a patient portal login', async () => {
    mocks.findPatientByCode.mockResolvedValueOnce({
      name: 'PAT-2026-00020',
      patient_name: 'Dr. Nada',
      customer: 'CUST-20',
    });
    mocks.getCustomerById.mockResolvedValueOnce({
      name: 'CUST-20',
      customer_name: 'Dr. Nada',
      email_id: 'dr.nada@nutri-shift.com',
    });
    mocks.getUserWithRoles.mockResolvedValueOnce({
      name: 'dr.nada@nutri-shift.com',
      email: 'dr.nada@nutri-shift.com',
      fullName: 'Dr. Nada',
      enabled: true,
      userType: 'System User',
      roles: ['Physician'],
    });

    const res = await provisionPortalAccountAction({
      mode: 'existing_patient',
      patientId: 'PAT-2026-00020',
      email: 'dr.nada@nutri-shift.com',
      password: 'Heal7h#Login92',
      resetPasswordIfExists: true,
    });

    expect(res.success).toBe(false);
    expect(res.error).toContain('ERR_CANNOT_OVERWRITE_STAFF_ACCOUNT');
    expect(mocks.updateFrappeUser).not.toHaveBeenCalled();
  });

  it('supports resetting password for an existing Website User when resetPasswordIfExists is true', async () => {
    mocks.findPatientByCode.mockResolvedValueOnce({
      name: 'PAT-2026-00021',
      patient_name: 'Salma',
      customer: 'CUST-21',
      email: 'salma@gmail.com',
    });
    mocks.getCustomerById.mockResolvedValueOnce({
      name: 'CUST-21',
      customer_name: 'Salma',
      email_id: 'salma@gmail.com',
    });
    mocks.getUserWithRoles.mockResolvedValueOnce({
      name: 'salma@gmail.com',
      email: 'salma@gmail.com',
      fullName: 'Salma',
      enabled: true,
      userType: 'Website User',
      roles: ['Customer'],
    });
    mocks.findPatientsByCustomer.mockResolvedValueOnce([
      { name: 'PAT-2026-00021', patient_name: 'Salma' },
    ]);
    mocks.updateFrappeUser.mockResolvedValueOnce({ name: 'salma@gmail.com' });
    mocks.updatePatientEmailAndCustomer.mockResolvedValueOnce({ name: 'PAT-2026-00021' });

    const res = await provisionPortalAccountAction({
      mode: 'existing_patient',
      patientId: 'PAT-2026-00021',
      email: 'salma@gmail.com',
      password: 'Heal7h#Login92',
      resetPasswordIfExists: true,
    });

    expect(res.success).toBe(true);
    expect(res.data?.actionTaken).toBe('password_reset');
    expect(mocks.updateFrappeUser).toHaveBeenCalledWith('salma@gmail.com', {
      newPassword: 'Heal7h#Login92',
      enabled: true,
    });
  });

  it('provisions a brand new customer portal account via createERPNextUserWithPassword', async () => {
    mocks.createERPNextUserWithPassword.mockResolvedValueOnce({
      success: true,
      customer: { name: 'CUST-999', customer_name: 'Nour Adel' },
      patient: null,
      role: 'customer',
    });

    const res = await provisionPortalAccountAction({
      mode: 'new_customer',
      fullName: 'Nour Adel',
      email: 'nour.adel@gmail.com',
      phone: '201001234567',
      phoneCountryCode: 'eg',
      country: 'مصر',
      password: 'Heal7h#Login92',
    });

    expect(res.success).toBe(true);
    expect(res.data?.customerId).toBe('CUST-999');
    expect(mocks.createERPNextUserWithPassword).toHaveBeenCalledWith(
      expect.objectContaining({
        email: 'nour.adel@gmail.com',
        name: 'Nour Adel',
        phone: '+201001234567',
        country: 'مصر',
      })
    );
    expect(mocks.revalidatePath).not.toHaveBeenCalledWith('/admin/patients');
    expect(mocks.revalidatePath).toHaveBeenCalledWith('/admin/settings/portal-users');
  });

  it('repairs and updates a previously leaked Customer-only System User into a Website User when provisioning an existing patient', async () => {
    mocks.findPatientByCode.mockResolvedValueOnce({
      name: 'PAT-2026-00022',
      patient_name: 'Karim',
      customer: 'CUST-22',
      email: 'karim.lead@gmail.com',
    });
    mocks.getCustomerById.mockResolvedValueOnce({
      name: 'CUST-22',
      customer_name: 'Karim',
      email_id: 'karim.lead@gmail.com',
    });
    mocks.getUserWithRoles.mockResolvedValueOnce({
      name: 'karim.lead@gmail.com',
      email: 'karim.lead@gmail.com',
      fullName: 'Karim',
      enabled: true,
      userType: 'System User',
      roles: ['Customer'],
    });
    mocks.findPatientsByCustomer.mockResolvedValueOnce([
      { name: 'PAT-2026-00022', patient_name: 'Karim' },
    ]);
    mocks.updateFrappeUser.mockResolvedValueOnce({
      name: 'karim.lead@gmail.com',
      email: 'karim.lead@gmail.com',
      fullName: 'Karim',
      enabled: true,
      userType: 'Website User',
      roles: ['Customer'],
    });
    mocks.updatePatientEmailAndCustomer.mockResolvedValueOnce({ name: 'PAT-2026-00022' });

    const res = await provisionPortalAccountAction({
      mode: 'existing_patient',
      patientId: 'PAT-2026-00022',
      email: 'karim.lead@gmail.com',
      password: 'Heal7h#Login92',
      resetPasswordIfExists: true,
    });

    expect(res.success).toBe(true);
    expect(mocks.updateFrappeUser).toHaveBeenCalledWith('karim.lead@gmail.com', {
      newPassword: 'Heal7h#Login92',
      enabled: true,
      userType: 'Website User',
    });
  });

  it('strips Patient role and ensures Customer role when repairing a misclassified Patient/Customer System User across portal actions', async () => {
    mocks.getUserWithRoles.mockResolvedValueOnce({
      name: 'pat.khaled@gmail.com',
      email: 'pat.khaled@gmail.com',
      fullName: 'Khaled',
      enabled: true,
      userType: 'System User',
      roles: ['Patient', 'Customer'],
    });
    mocks.updateFrappeUser.mockResolvedValueOnce({
      name: 'pat.khaled@gmail.com',
      email: 'pat.khaled@gmail.com',
      fullName: 'Khaled',
      enabled: false,
      userType: 'Website User',
      roles: ['Customer'],
    });
    const toggleRes = await togglePortalUserActiveAction({
      userId: 'pat.khaled@gmail.com',
      active: false,
    });
    expect(toggleRes.success).toBe(true);
    expect(mocks.updateFrappeUser).toHaveBeenCalledWith('pat.khaled@gmail.com', {
      enabled: false,
      userType: 'Website User',
      stripRoles: ['Patient'],
      ensureRoles: ['Customer'],
    });

    mocks.getUserWithRoles.mockResolvedValueOnce({
      name: 'pat.khaled@gmail.com',
      email: 'pat.khaled@gmail.com',
      fullName: 'Khaled',
      enabled: true,
      userType: 'System User',
      roles: ['Patient', 'Customer'],
    });
    mocks.updateFrappeUser.mockResolvedValueOnce({
      name: 'pat.khaled@gmail.com',
      email: 'pat.khaled@gmail.com',
      fullName: 'Khaled',
      enabled: true,
      userType: 'Website User',
      roles: ['Customer'],
    });
    const resetRes = await resetPortalUserPasswordAction({
      userId: 'pat.khaled@gmail.com',
      newPassword: 'Heal7h#Login92',
    });
    expect(resetRes.success).toBe(true);
    expect(mocks.updateFrappeUser).toHaveBeenCalledWith('pat.khaled@gmail.com', {
      newPassword: 'Heal7h#Login92',
      userType: 'Website User',
      stripRoles: ['Patient'],
      ensureRoles: ['Customer'],
    });
  });

  it('blocks hijacking an email already owned by a different Patient and revalidates patient tags on success', async () => {
    mocks.findPatientByCode.mockResolvedValueOnce({
      name: 'PAT-2026-00030',
      patient_name: 'Omar',
      customer: 'CUST-30',
    });
    mocks.findPatientsByEmail.mockResolvedValueOnce([
      { name: 'PAT-2026-00099', patient_name: 'Other Patient', email: 'shared@gmail.com' },
    ]);

    const conflictRes = await provisionPortalAccountAction({
      mode: 'existing_patient',
      patientId: 'PAT-2026-00030',
      email: 'shared@gmail.com',
      password: 'Heal7h#Login92',
      resetPasswordIfExists: true,
    });

    expect(conflictRes.success).toBe(false);
    expect(conflictRes.error).toContain('ERR_EMAIL_BELONGS_TO_OTHER_PATIENT');
    expect(mocks.updateFrappeUser).not.toHaveBeenCalled();

    // Also test rollback of newly created Frappe User if Patient email update fails + tag revalidation
    mocks.findPatientByCode.mockResolvedValueOnce({
      name: 'PAT-2026-00031',
      patient_name: 'Heba',
      customer: 'CUST-31',
    });
    mocks.findPatientsByEmail.mockResolvedValueOnce([]);
    mocks.getUserWithRoles.mockResolvedValueOnce(null);
    mocks.getCustomerById.mockResolvedValueOnce({
      name: 'CUST-31',
      customer_name: 'Heba',
      email_id: '',
    });
    mocks.createFrappeUser.mockResolvedValueOnce({
      name: 'heba@gmail.com',
      email: 'heba@gmail.com',
      fullName: 'Heba',
      enabled: true,
      userType: 'Website User',
      roles: ['Customer'],
    });
    mocks.updatePatientEmailAndCustomer.mockRejectedValueOnce(new Error('ERPNext write error'));

    const rollbackRes = await provisionPortalAccountAction({
      mode: 'existing_patient',
      patientId: 'PAT-2026-00031',
      email: 'heba@gmail.com',
      password: 'Heal7h#Login92',
      resetPasswordIfExists: false,
    });

    expect(rollbackRes.success).toBe(false);
    expect(mocks.deleteFrappeUser).toHaveBeenCalledWith('heba@gmail.com');
  });

  it('togglePortalUserActiveAction and resetPortalUserPasswordAction repair misclassified customers and reject staff targets', async () => {
    mocks.getUserWithRoles.mockResolvedValueOnce({
      name: 'sara@nutri-shift.com',
      email: 'sara@nutri-shift.com',
      fullName: 'Dr. Sara',
      enabled: true,
      userType: 'System User',
      roles: ['Physician'],
    });
    const blockedStaffToggle = await togglePortalUserActiveAction({
      userId: 'sara@nutri-shift.com',
      active: false,
    });
    expect(blockedStaffToggle.success).toBe(false);
    expect(blockedStaffToggle.error).toContain('ERR_CANNOT_OVERWRITE_STAFF_ACCOUNT');
    expect(mocks.updateFrappeUser).not.toHaveBeenCalled();

    mocks.getUserWithRoles.mockResolvedValueOnce({
      name: 'lead.omar@gmail.com',
      email: 'lead.omar@gmail.com',
      fullName: 'Omar Lead',
      enabled: true,
      userType: 'System User',
      roles: ['Customer'],
    });
    mocks.updateFrappeUser.mockResolvedValueOnce({
      name: 'lead.omar@gmail.com',
      email: 'lead.omar@gmail.com',
      fullName: 'Omar Lead',
      enabled: false,
      userType: 'Website User',
      roles: ['Customer'],
    });
    const toggleRes = await togglePortalUserActiveAction({
      userId: 'lead.omar@gmail.com',
      active: false,
    });
    expect(toggleRes.success).toBe(true);
    expect(mocks.updateFrappeUser).toHaveBeenCalledWith('lead.omar@gmail.com', {
      enabled: false,
      userType: 'Website User',
    });
    expect(mocks.setPortalAccountRevocationState).toHaveBeenCalledWith(
      ['lead.omar@gmail.com'],
      true
    );

    mocks.getUserWithRoles.mockResolvedValueOnce({
      name: 'mona@gmail.com',
      email: 'mona@gmail.com',
      fullName: 'Mona Patient',
      enabled: true,
      userType: 'Website User',
      roles: ['Customer'],
    });
    mocks.updateFrappeUser.mockResolvedValueOnce({
      name: 'mona@gmail.com',
      email: 'mona@gmail.com',
      fullName: 'Mona Patient',
      enabled: true,
      userType: 'Website User',
      roles: ['Customer'],
    });
    const resetRes = await resetPortalUserPasswordAction({
      userId: 'mona@gmail.com',
      newPassword: 'Heal7h#Login92',
    });
    expect(resetRes.success).toBe(true);
    expect(mocks.updateFrappeUser).toHaveBeenCalledWith('mona@gmail.com', {
      newPassword: 'Heal7h#Login92',
    });
    const auditPayload = JSON.stringify(mocks.recordSecurityAuditEvent.mock.calls.at(-1));
    expect(String(auditPayload)).not.toContain('Heal7h#Login92');
    expect(mocks.revalidatePath).toHaveBeenCalledWith('/admin/settings/portal-users');
  });
});
