/**
 * 08-setup-item-catalog-custom-fields.js
 *
 * Ensures all required catalog classification fields on ERPNext 'Item'
 * doctype exist and have the exact required options:
 * - custom_service_type (Select: consultation, follow_up, inbody_scan, package_session, auxiliary, online_nutrition_program)
 * - custom_duration_minutes (Int)
 *
 * Also backfills existing clinical services and subscription packages with
 * authoritative service types and durations.
 *
 * Usage:
 *   node scripts/erpnext-finance/08-setup-item-catalog-custom-fields.js           # Dry Run (Preview)
 *   node scripts/erpnext-finance/08-setup-item-catalog-custom-fields.js --execute # Live Execution
 */

const fs = require('fs');
const path = require('path');

const envPath = path.resolve(__dirname, '../../.env.local');
const env = fs.readFileSync(envPath, 'utf8');
const getVar = (name) => {
  const m = env.match(new RegExp('^' + name + '=(.*)$', 'm'));
  return m ? m[1].trim() : null;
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

async function api(endpoint, method = 'GET', body = null, retries = 3) {
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      const res = await fetch(`${ERPNEXT_URL}${endpoint}`, {
        method,
        headers,
        body: body ? JSON.stringify(body) : undefined,
        signal: AbortSignal.timeout(30000),
      });

      if (!res.ok) {
        const errorText = await res.text();
        return { ok: false, status: res.status, error: errorText };
      }
      return { ok: true, status: res.status, data: await res.json() };
    } catch (err) {
      if (attempt === retries) {
        throw err;
      }
      console.warn(`[WARN] Request to ${endpoint} failed (attempt ${attempt}/${retries}): ${err.message}. Retrying in 2s...`);
      await new Promise((resolve) => setTimeout(resolve, 2000));
    }
  }
}

const CUSTOM_FIELDS = [
  {
    dt: 'Item',
    fieldname: 'custom_service_type',
    label: 'Service Type',
    fieldtype: 'Select',
    options: 'consultation\nfollow_up\ninbody_scan\npackage_session\nauxiliary\nonline_nutrition_program',
    insert_after: 'item_name',
    in_list_view: 1,
    in_standard_filter: 1,
  },
  {
    dt: 'Item',
    fieldname: 'custom_duration_minutes',
    label: 'Duration (Minutes)',
    fieldtype: 'Int',
    insert_after: 'custom_service_type',
  },
];

const ITEMS_TO_BACKFILL = {
  'SRV-NUTRITION-PLAN': { custom_service_type: 'package_session', custom_duration_minutes: 30 },
  new_visit: { custom_service_type: 'consultation', custom_duration_minutes: 30 },
  vip_visit: { custom_service_type: 'consultation', custom_duration_minutes: 45 },
  free_visit: { custom_service_type: 'consultation', custom_duration_minutes: 30 },
  '1st_revisit': { custom_service_type: 'follow_up', custom_duration_minutes: 20 },
  '2nd_revisit': { custom_service_type: 'follow_up', custom_duration_minutes: 20 },
  'SRV-COUNSELING': { custom_service_type: 'consultation', custom_duration_minutes: 45 },
  'SRV-NUTRI-PLAN-VIP': { custom_service_type: 'package_session', custom_duration_minutes: 45 },
  'SRV-NUTRI-PLAN-INT': { custom_service_type: 'package_session', custom_duration_minutes: 30 },
  'SRV-NUTRI-PLAN-COMP': { custom_service_type: 'package_session', custom_duration_minutes: 30 },
  'SRV-NUTRI-PLAN-BASIC': { custom_service_type: 'package_session', custom_duration_minutes: 30 },
  prod_VGuLP2wWqCwfU4: { custom_service_type: 'package_session', custom_duration_minutes: 45 },
  prod_VGuLKzWMT9TVVE: { custom_service_type: 'package_session', custom_duration_minutes: 30 },
  prod_VGuLgsySQx2YWO: { custom_service_type: 'package_session', custom_duration_minutes: 30 },
  prod_VGuLgXBRxzwktA: { custom_service_type: 'package_session', custom_duration_minutes: 30 },
};

async function syncCustomFields() {
  console.log('--- 1. Provisioning Custom Fields on DocType "Item" ---');
  for (const field of CUSTOM_FIELDS) {
    const customFieldName = `Item-${field.fieldname}`;
    const check = await api(`/api/resource/Custom Field/${customFieldName}`);

    if (check.ok) {
      console.log(`[EXISTS] ${customFieldName}`);
      if (isExecute && field.options && check.data.data.options !== field.options) {
        console.log(`  Updating options for ${customFieldName}...`);
        const updateRes = await api(`/api/resource/Custom Field/${customFieldName}`, 'PUT', {
          options: field.options,
        });
        if (!updateRes.ok) {
          console.error(`  [FAILED] Update ${customFieldName}:`, updateRes.error);
        } else {
          console.log(`  [UPDATED] ${customFieldName} options.`);
        }
      }
    } else {
      if (isExecute) {
        console.log(`[CREATING] ${customFieldName}...`);
        const createRes = await api('/api/resource/Custom Field', 'POST', field);
        if (!createRes.ok) {
          console.error(`[FAILED] Create ${customFieldName}:`, createRes.error);
        } else {
          console.log(`[CREATED] ${customFieldName} successfully.`);
        }
      } else {
        console.log(`[DRY RUN - WOULD CREATE] ${customFieldName}`);
      }
    }
  }
}

async function backfillItems() {
  console.log('\n--- 2. Backfilling Items with Authoritative Service Types ---');
  for (const [itemCode, attrs] of Object.entries(ITEMS_TO_BACKFILL)) {
    const check = await api(`/api/resource/Item/${encodeURIComponent(itemCode)}`);
    if (!check.ok) {
      console.log(`[SKIP] Item '${itemCode}' not found in ERPNext.`);
      continue;
    }

    const currentDoc = check.data.data;
    const needsUpdate =
      currentDoc.custom_service_type !== attrs.custom_service_type ||
      currentDoc.custom_duration_minutes !== attrs.custom_duration_minutes;

    if (!needsUpdate) {
      console.log(`[UP-TO-DATE] ${itemCode} (type: ${attrs.custom_service_type}, duration: ${attrs.custom_duration_minutes}m)`);
      continue;
    }

    if (isExecute) {
      console.log(`[UPDATING] ${itemCode} -> service_type=${attrs.custom_service_type}, duration=${attrs.custom_duration_minutes}m`);
      const updateRes = await api(`/api/resource/Item/${encodeURIComponent(itemCode)}`, 'PUT', attrs);
      if (!updateRes.ok) {
        console.error(`  [FAILED] Update ${itemCode}:`, updateRes.error);
      } else {
        console.log(`  [UPDATED] ${itemCode} successfully.`);
      }
    } else {
      console.log(`[DRY RUN - WOULD UPDATE] ${itemCode} -> service_type=${attrs.custom_service_type}, duration=${attrs.custom_duration_minutes}m`);
    }
  }
}

async function run() {
  console.log('================================================================');
  console.log('  ERPNext Item Catalog Custom Fields Provisioning & Backfill');
  console.log(`  Target: ${ERPNEXT_URL}`);
  console.log(`  Mode:   ${isExecute ? 'LIVE EXECUTION' : 'DRY RUN (Preview Only)'}`);
  console.log('================================================================\n');

  await syncCustomFields();
  await backfillItems();

  console.log('\n[DONE] Item catalog customization finished.');
}

run().catch((err) => {
  console.error('[ERROR] Unhandled error in catalog customization:', err);
  process.exit(1);
});
