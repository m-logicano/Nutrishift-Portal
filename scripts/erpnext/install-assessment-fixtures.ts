/**
 * Script: install-assessment-fixtures.ts
 * Purpose: Installs custom fields and DocType 'Patient Assessment' into ERPNext instance.
 */

import { erpnext } from '@/lib/erpnext/client';
import { z } from 'zod';

const CustomFieldCreateResponseSchema = z.object({
  name: z.string().optional(),
});

interface CustomFieldPayload {
  dt: string;
  fieldname: string;
  label: string;
  fieldtype: string;
  options?: string;
  default?: string;
  description?: string;
}

const customFields: CustomFieldPayload[] = [
  {
    dt: 'File',
    fieldname: 'custom_allow_download',
    label: 'Allow Patient Download',
    fieldtype: 'Check',
    default: '0',
    description: 'If 0, file can only be viewed in secure inline viewer; binary download is blocked.',
  },
  {
    dt: 'Customer',
    fieldname: 'custom_assigned_digital_products',
    label: 'Assigned Digital Products',
    fieldtype: 'Table',
    options: 'Assigned Digital Product Item',
  },
  {
    dt: 'Patient',
    fieldname: 'custom_family_role',
    label: 'Family Role',
    fieldtype: 'Select',
    options: 'Primary Account Holder\nSpouse\nChild\nParent\nOther',
    default: 'Primary Account Holder',
  },
  {
    dt: 'Patient',
    fieldname: 'custom_primary_patient',
    label: 'Primary Patient',
    fieldtype: 'Link',
    options: 'Patient',
    description: 'Link to primary account holder patient if dependent',
  },
];

export async function installFixtures() {
  console.log('[Fixtures Installer] Beginning installation of ERPNext fixtures...');

  for (const field of customFields) {
    try {
      console.log(`[Fixtures Installer] Creating/updating custom field ${field.dt}:${field.fieldname}`);
      await erpnext.post(
        '/api/resource/Custom Field',
        CustomFieldCreateResponseSchema,
        field
      );
    } catch (err) {
      console.warn(`[Fixtures Installer] Custom field ${field.fieldname} may already exist or error:`, err);
    }
  }

  console.log('[Fixtures Installer] Completed fixture checks.');
}

if (require.main === module) {
  installFixtures()
    .then(() => process.exit(0))
    .catch((e) => {
      console.error(e);
      process.exit(1);
    });
}
