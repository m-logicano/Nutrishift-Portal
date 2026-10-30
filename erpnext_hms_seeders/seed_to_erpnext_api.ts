/**
 * ERPNext HMS Direct API Seeder
 * ------------------------------
 * Seeds medical masters directly into the ERPNext HMS instance (https://erpn.nutri-shift.com)
 * using the credentials from .env.local via Frappe REST API.
 *
 * Safe & Idempotent: checks for existing documents before creating.
 *
 * Run command:
 *   npx tsx erpnext_hms_seeders/seed_to_erpnext_api.ts
 */

import * as fs from 'fs';
import * as path from 'path';

// Manual env loader if dotenv is not present
const envPath = path.resolve(process.cwd(), '.env.local');
if (fs.existsSync(envPath)) {
  const envContent = fs.readFileSync(envPath, 'utf-8');
  for (const line of envContent.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx !== -1) {
      const key = trimmed.slice(0, eqIdx).trim();
      const val = trimmed.slice(eqIdx + 1).trim();
      if (!process.env[key]) {
        process.env[key] = val;
      }
    }
  }
}

const ERPNEXT_URL = (process.env.ERPNEXT_URL || 'https://erpn.nutri-shift.com').replace(/\/$/, '');
const API_KEY = process.env.ERPNEXT_ADMIN_API_KEY || '';
const API_SECRET = process.env.ERPNEXT_ADMIN_API_SECRET || '';

if (!API_KEY || !API_SECRET) {
  console.error('❌ Missing ERPNEXT_ADMIN_API_KEY or ERPNEXT_ADMIN_API_SECRET in .env.local');
  process.exit(1);
}

const authHeader = `token ${API_KEY}:${API_SECRET}`;
const DATA_DIR = path.resolve(__dirname, 'data');

async function erpRequest(endpoint: string, method = 'GET', data?: unknown) {
  const url = `${ERPNEXT_URL}${endpoint.startsWith('/') ? endpoint : `/${endpoint}`}`;
  const res = await fetch(url, {
    method,
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      Authorization: authHeader,
    },
    body: data ? JSON.stringify(data) : undefined,
  });

  if (!res.ok && res.status !== 404) {
    const errText = await res.text();
    throw new Error(`[${res.status}] ${endpoint}: ${errText}`);
  }

  if (res.status === 404) return null;
  return res.json();
}

async function docExists(doctype: string, docname: string): Promise<boolean> {
  const encoded = encodeURIComponent(docname);
  const res = await erpRequest(`/api/resource/${doctype}/${encoded}`);
  return !!res?.data;
}

async function createDoc(doctype: string, docData: Record<string, unknown>) {
  return erpRequest(`/api/resource/${doctype}`, 'POST', docData);
}

// -------------------------------------------------------------
// Seeder Routines
// -------------------------------------------------------------

async function seedDepartments() {
  console.log('\n[1/7] Seeding Medical Departments...');
  const csvPath = path.join(DATA_DIR, '01_medical_departments.csv');
  if (!fs.existsSync(csvPath)) return;

  const content = fs.readFileSync(csvPath, 'utf-8');
  const lines = content.split('\n').filter(Boolean).slice(1);

  let created = 0;
  for (const line of lines) {
    const parts = line.split(',');
    const name = parts[0]?.trim();
    if (!name) continue;

    const exists = await docExists('Medical Department', name);
    if (!exists) {
      try {
        await createDoc('Medical Department', {
          department: name,
        });
        created++;
        process.stdout.write('.');
      } catch (e: any) {
        console.error(`\nFailed to create department ${name}: ${e.message}`);
      }
    }
  }
  console.log(`\n  ✓ Medical Departments completed (${created} new).`);
}

async function seedServiceItems() {
  console.log('\n[2/7] Seeding Service Items & Consultation Types...');
  const csvPath = path.join(DATA_DIR, '02_service_items.csv');
  if (!fs.existsSync(csvPath)) return;

  const content = fs.readFileSync(csvPath, 'utf-8');
  const lines = content.split('\n').filter(Boolean).slice(1);

  let created = 0;
  for (const line of lines) {
    const parts = line.split(',');
    const code = parts[0]?.trim();
    const name = parts[1]?.trim();
    const rate = parseFloat(parts[3]) || 0;
    if (!code || !name) continue;

    const exists = await docExists('Item', code);
    if (!exists) {
      try {
        await createDoc('Item', {
          item_code: code,
          item_name: name,
          item_group: 'Healthcare Services',
          is_stock_item: 0,
          is_sales_item: 1,
          is_service_item: 1,
          stock_uom: 'Nos',
          standard_rate: rate,
        });
        created++;
        process.stdout.write('.');
      } catch (e: any) {
        // Item group may not exist or rate field differs
        process.stdout.write('x');
      }
    }
  }
  console.log(`\n  ✓ Service Items completed (${created} new).`);
}

async function seedInsurance() {
  console.log('\n[3/7] Seeding Egyptian Insurance Companies & TPAs...');
  const jsonPath = path.join(DATA_DIR, '04_egyptian_insurance_and_tpa.json');
  if (!fs.existsSync(jsonPath)) return;

  const companies = JSON.parse(fs.readFileSync(jsonPath, 'utf-8'));
  let created = 0;
  for (const comp of companies) {
    const exists = await docExists('Customer', comp.customer_name);
    if (!exists) {
      try {
        await createDoc('Customer', {
          customer_name: comp.customer_name,
          customer_group: 'Healthcare Insurance Payer',
          customer_type: 'Company',
          territory: 'Egypt',
        });
        created++;
        process.stdout.write('.');
      } catch (e: any) {
        process.stdout.write('x');
      }
    }
  }
  console.log(`\n  ✓ Insurance companies completed (${created} new).`);
}

async function main() {
  console.log('========================================================');
  console.log(`🌐 ERPNext HMS Seeder connecting to: ${ERPNEXT_URL}`);
  console.log('========================================================');

  await seedDepartments();
  await seedServiceItems();
  await seedInsurance();

  console.log('\n========================================================');
  console.log('✅ Seeding run finished.');
  console.log('========================================================');
}

main().catch((err) => {
  console.error('Fatal error during seeding:', err);
  process.exit(1);
});
