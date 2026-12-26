/**
 * Idempotent Provisioning & Migration Script: provision-file-document-metadata-fields.ts
 *
 * Pattern 1 — Unified ERPNext `File` Metadata (Single Source of Truth):
 * 1. Syncs `File-file_category.options` strictly to canonical `STORAGE_CONFIG.CATEGORIES`
 *    (removes legacy `'Medical Report'` with zero backward-compat option kept).
 * 2. Provisions `custom_document_source`, `custom_uploaded_by`, and `custom_upload_notes` on `File`.
 * 3. Migrates any existing `Patient` `File` rows:
 *    - `'Medical Report'` -> `'General Document'`
 *    - Empty `custom_document_source` -> `'clinic'` or `'patient'` when unambiguously derivable.
 */

import { z } from 'zod';
import { STORAGE_CONFIG, type DocumentSource } from '@/config/storage';
import { erpnext } from '@/lib/erpnext/client';

const CustomFieldSchema = z.object({
  name: z.string().optional(),
  fieldname: z.string().optional(),
  options: z.string().optional().nullable(),
});

const LegacyPatientFileSchema = z.object({
  name: z.string(),
  file_category: z.string().optional().nullable(),
  custom_document_status: z.string().optional().nullable(),
  custom_document_source: z.string().optional().nullable(),
});

export const FILE_METADATA_CUSTOM_FIELDS = [
  {
    dt: 'File',
    fieldname: 'custom_document_source',
    label: 'Document Source',
    fieldtype: 'Select',
    options: STORAGE_CONFIG.DOCUMENT_SOURCES.join('\n'),
    description: 'Origin of clinical file upload: clinic (healthcare provider) or patient',
    insert_after: 'custom_document_status',
  },
  {
    dt: 'File',
    fieldname: 'custom_uploaded_by',
    label: 'Uploaded By',
    fieldtype: 'Data',
    description: 'Authenticated actor email or patient ID who uploaded this file via Nutrishift Portal',
    insert_after: 'custom_document_source',
  },
  {
    dt: 'File',
    fieldname: 'custom_upload_notes',
    label: 'Upload Notes',
    fieldtype: 'Small Text',
    description: 'Optional clinical or patient-provided notes attached at upload time',
    insert_after: 'custom_uploaded_by',
  },
] as const;

export const CANONICAL_FILE_CATEGORY_OPTIONS = STORAGE_CONFIG.CATEGORIES.join('\n');

export interface FileProvisionSummary {
  readonly categoryOptionsSynced: boolean;
  readonly fieldsCreated: string[];
  readonly fieldsExisting: string[];
  readonly migratedFiles: number;
  readonly skippedAmbiguousFiles: string[];
}

function deriveMigrationSource(row: z.infer<typeof LegacyPatientFileSchema>): DocumentSource | null {
  if (row.file_category === 'Diet Plan') return 'clinic';
  if (row.file_category === 'Follow-up Personal Photos') return 'patient';
  if (row.custom_document_status === 'pending_review') return 'patient';
  return null;
}

async function syncFileCategoryOptions(): Promise<boolean> {
  const customFieldName = 'File-file_category';
  const existing = await erpnext.get<z.infer<typeof CustomFieldSchema>>(
    `/api/resource/Custom Field/${encodeURIComponent(customFieldName)}`,
    CustomFieldSchema
  );

  const currentOptions = (existing.options ?? '').trim();
  if (currentOptions === CANONICAL_FILE_CATEGORY_OPTIONS) {
    return false;
  }

  await erpnext.put(`/api/resource/Custom Field/${encodeURIComponent(customFieldName)}`, z.any(), {
    options: CANONICAL_FILE_CATEGORY_OPTIONS,
  });
  return true;
}

async function ensureCustomField(
  field: (typeof FILE_METADATA_CUSTOM_FIELDS)[number]
): Promise<'created' | 'existing'> {
  const customFieldName = `${field.dt}-${field.fieldname}`;
  try {
    const existing = await erpnext.get<z.infer<typeof CustomFieldSchema>>(
      `/api/resource/Custom Field/${encodeURIComponent(customFieldName)}`,
      CustomFieldSchema
    );
    if (existing?.name) {
      return 'existing';
    }
  } catch (err: unknown) {
    const status = (err as { status?: number })?.status;
    if (status !== 404) {
      throw err;
    }
  }

  await erpnext.post('/api/resource/Custom Field', CustomFieldSchema, field);
  return 'created';
}

async function migrateExistingPatientFiles(): Promise<{
  migratedFiles: number;
  skippedAmbiguousFiles: string[];
}> {
  const filters = [['attached_to_doctype', '=', STORAGE_CONFIG.DEFAULTS.ATTACHED_TO_DOCTYPE]];
  const fields = ['name', 'file_category', 'custom_document_status', 'custom_document_source'];
  const rows = await erpnext.get<Array<z.infer<typeof LegacyPatientFileSchema>>>(
    `/api/resource/File?filters=${encodeURIComponent(JSON.stringify(filters))}&fields=${encodeURIComponent(JSON.stringify(fields))}&limit_page_length=500`,
    z.array(LegacyPatientFileSchema)
  );

  let migratedFiles = 0;
  const skippedAmbiguousFiles: string[] = [];

  for (const row of rows) {
    const updates: Record<string, string> = {};
    if (row.file_category === 'Medical Report') {
      updates.file_category = 'General Document';
    }
    const existingSource = (row.custom_document_source ?? '').trim();
    if (!existingSource) {
      const derived = deriveMigrationSource(row);
      if (derived) {
        updates.custom_document_source = derived;
      } else {
        skippedAmbiguousFiles.push(row.name);
      }
    }
    if (Object.keys(updates).length > 0) {
      await erpnext.put(`/api/resource/File/${encodeURIComponent(row.name)}`, z.any(), updates);
      migratedFiles += 1;
    }
  }

  return { migratedFiles, skippedAmbiguousFiles };
}

/**
 * Provisions canonical ERPNext `File` metadata fields, syncs `file_category` options,
 * and migrates existing `Patient` `File` rows cleanly.
 */
export async function provisionFileDocumentMetadataFields(): Promise<FileProvisionSummary> {
  const categoryOptionsSynced = await syncFileCategoryOptions();
  const fieldsCreated: string[] = [];
  const fieldsExisting: string[] = [];

  for (const field of FILE_METADATA_CUSTOM_FIELDS) {
    const result = await ensureCustomField(field);
    if (result === 'created') {
      fieldsCreated.push(field.fieldname);
    } else {
      fieldsExisting.push(field.fieldname);
    }
  }

  const { migratedFiles, skippedAmbiguousFiles } = await migrateExistingPatientFiles();
  return {
    categoryOptionsSynced,
    fieldsCreated,
    fieldsExisting,
    migratedFiles,
    skippedAmbiguousFiles,
  };
}

async function runCli(): Promise<void> {
  const fs = await import('node:fs');
  if (fs.existsSync('.env.local')) {
    const envText = fs.readFileSync('.env.local', 'utf8');
    for (const line of envText.split(/\r?\n/)) {
      const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
      if (match && !process.env[match[1]]) {
        process.env[match[1]] = match[2].replace(/^['"]|['"]$/g, '');
      }
    }
  }
  const summary = await provisionFileDocumentMetadataFields();
  console.log('[Provision File Metadata] Complete:', JSON.stringify(summary, null, 2));
}

if (require.main === module) {
  runCli().catch((err: unknown) => {
    console.error('[Provision File Metadata] Failed:', err);
    process.exit(1);
  });
}
