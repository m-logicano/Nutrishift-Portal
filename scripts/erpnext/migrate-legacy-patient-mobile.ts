/**
 * migrate-legacy-patient-mobile.ts
 *
 * Scans existing Patient and Lead records in ERPNext where mobile numbers
 * are not in canonical E.164 format (+201..., +9665...) and normalizes them.
 *
 * Usage:
 *   npx tsx scripts/erpnext/migrate-legacy-patient-mobile.ts           # Dry Run (audit report only)
 *   npx tsx scripts/erpnext/migrate-legacy-patient-mobile.ts --execute # Live Migration
 */

import fs from 'fs';
import path from 'path';
import { normalizePhoneToE164 } from '../../src/modules/patients/domain/phone-normalizer';

const envPath = path.resolve(__dirname, '../../.env.local');
const env = fs.existsSync(envPath) ? fs.readFileSync(envPath, 'utf8') : '';
const getVar = (name: string): string | null => {
  const m = env.match(new RegExp('^' + name + '=(.*)$', 'm'));
  return m ? m[1].trim() : process.env[name] || null;
};

const ERPNEXT_URL = getVar('ERPNEXT_URL');
const API_KEY = getVar('ERPNEXT_ADMIN_API_KEY') || getVar('ERPNEXT_API_KEY');
const API_SECRET = getVar('ERPNEXT_ADMIN_API_SECRET') || getVar('ERPNEXT_API_SECRET');

if (!ERPNEXT_URL || !API_KEY || !API_SECRET) {
  console.error('[FATAL] Missing ERPNext credentials in .env.local');
  process.exit(1);
}

const headers = {
  Authorization: `token ${API_KEY}:${API_SECRET}`,
  'Content-Type': 'application/json',
};

const isExecute = process.argv.includes('--execute');

async function erpRequest<T>(endpoint: string, method = 'GET', body: unknown = null): Promise<T> {
  const res = await fetch(`${ERPNEXT_URL}${endpoint}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });

  if (!res.ok) {
    const errorText = await res.text();
    throw new Error(`[${res.status}] ${endpoint}: ${errorText}`);
  }

  const json = await res.json();
  return (json.data || json) as T;
}

interface DocRecord {
  name: string;
  mobile?: string;
  mobile_no?: string;
  patient_name?: string;
  lead_name?: string;
}

interface MigrationItem {
  doctype: string;
  id: string;
  name: string;
  original: string;
  normalized: string;
  status: 'PENDING_UPDATE' | 'UPDATED' | 'UNCHANGED' | 'INVALID';
}

async function migrateDocType(
  doctype: 'Patient' | 'Lead',
  phoneField: 'mobile' | 'mobile_no',
  nameField: 'patient_name' | 'lead_name'
): Promise<MigrationItem[]> {
  console.log(`\nScanning ${doctype} records...`);
  const items: MigrationItem[] = [];

  const records = await erpRequest<DocRecord[]>(
    `/api/resource/${doctype}?fields=["name","${phoneField}","${nameField}"]&limit_page_length=500`
  );

  for (const doc of records) {
    const rawPhone = (doc[phoneField] || '').trim();
    if (!rawPhone) continue;

    const normalized = normalizePhoneToE164(rawPhone);
    const docName = doc[nameField] || doc.name;

    if (!normalized || normalized.length < 9) {
      items.push({
        doctype,
        id: doc.name,
        name: docName,
        original: rawPhone,
        normalized: normalized || 'INVALID',
        status: 'INVALID',
      });
      continue;
    }

    if (rawPhone !== normalized) {
      if (isExecute) {
        try {
          await erpRequest(
            `/api/resource/${doctype}/${encodeURIComponent(doc.name)}`,
            'PUT',
            { [phoneField]: normalized }
          );
          items.push({
            doctype,
            id: doc.name,
            name: docName,
            original: rawPhone,
            normalized,
            status: 'UPDATED',
          });
        } catch (err) {
          console.error(`Failed to update ${doctype} ${doc.name}:`, err);
        }
      } else {
        items.push({
          doctype,
          id: doc.name,
          name: docName,
          original: rawPhone,
          normalized,
          status: 'PENDING_UPDATE',
        });
      }
    } else {
      items.push({
        doctype,
        id: doc.name,
        name: docName,
        original: rawPhone,
        normalized,
        status: 'UNCHANGED',
      });
    }
  }

  return items;
}

async function main() {
  console.log('================================================================');
  console.log(`ERPNext Mobile Number Normalization Migration`);
  console.log(`Mode: ${isExecute ? 'LIVE EXECUTION (--execute)' : 'DRY RUN (Preview)'}`);
  console.log(`Target: ${ERPNEXT_URL}`);
  console.log('================================================================');

  const patientResults = await migrateDocType('Patient', 'mobile', 'patient_name');
  const leadResults = await migrateDocType('Lead', 'mobile_no', 'lead_name');

  const allItems = [...patientResults, ...leadResults];
  const pendingOrUpdated = allItems.filter((i) => i.status === 'PENDING_UPDATE' || i.status === 'UPDATED');
  const invalid = allItems.filter((i) => i.status === 'INVALID');

  console.log('\n--- Summary ---');
  console.log(`Total Records Scanned: ${allItems.length}`);
  console.log(`Records Requiring Normalization: ${pendingOrUpdated.length}`);
  console.log(`Invalid Phone Numbers: ${invalid.length}`);

  const reportPath = path.resolve(__dirname, 'migration-dryrun-report.json');
  fs.writeFileSync(reportPath, JSON.stringify(allItems, null, 2), 'utf8');
  console.log(`\nDetailed report written to: ${reportPath}`);
}

main().catch((err) => {
  console.error('[FATAL]', err);
  process.exit(1);
});
