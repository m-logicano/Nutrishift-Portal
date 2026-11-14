/**
 * 06-setup-appointment-duration-support.js
 *
 * Non-destructive idempotent provisioner and verifier for accurate appointment
 * duration persistence on ERPNext:
 * 1. Custom Fields on 'Patient Appointment':
 *    - custom_duration_minutes (Int, insert_after: duration)
 *    - custom_catalog_item_id (Data, insert_after: billing_item)
 *    - custom_price_snapshot (Long Text, insert_after: custom_catalog_item_id)
 * 2. Standard Healthcare 'Appointment Type' duration variants:
 *    - Uses base 'Nutrition Consultation' for its native default_duration (30m)
 *    - Provisions 'Nutrition Consultation - {N}m' presets [5, 10, 15, 20, 25, 40, 45, 60, 90]
 *
 * Never mutates core DocType fields or installs Property Setters on core duration.
 *
 * Usage:
 *   node scripts/erpnext-finance/06-setup-appointment-duration-support.js           # Dry Run
 *   node scripts/erpnext-finance/06-setup-appointment-duration-support.js --verify  # Strict Read-Only Check
 *   node scripts/erpnext-finance/06-setup-appointment-duration-support.js --execute # Execute Live + Verify
 */

const fs = require('fs');
const path = require('path');

function loadEnvValue(key) {
  if (process.env[key]) {
    return process.env[key].trim();
  }
  const envPath = path.resolve(__dirname, '../../.env.local');
  if (!fs.existsSync(envPath)) {
    return null;
  }
  const envContent = fs.readFileSync(envPath, 'utf8');
  const match = envContent.match(new RegExp(`^${key}=(.*)$`, 'm'));
  return match ? match[1].trim() : null;
}

const ERPNEXT_URL = loadEnvValue('ERPNEXT_URL');
const API_KEY = loadEnvValue('ERPNEXT_ADMIN_API_KEY');
const API_SECRET = loadEnvValue('ERPNEXT_ADMIN_API_SECRET');

const BASE_APPOINTMENT_TYPE = 'Nutrition Consultation';
const DURATION_SEPARATOR = ' - ';
const DURATION_SUFFIX = 'm';
const PRESEEDED_DURATIONS = [5, 10, 15, 20, 25, 30, 40, 45, 60, 90];

const DURATION_CUSTOM_FIELDS = [
  {
    dt: 'Patient Appointment',
    fieldname: 'custom_duration_minutes',
    label: 'Resolved Duration (Minutes)',
    fieldtype: 'Int',
    insert_after: 'duration',
  },
  {
    dt: 'Patient Appointment',
    fieldname: 'custom_catalog_item_id',
    label: 'Catalog Service Code',
    fieldtype: 'Data',
    insert_after: 'billing_item',
  },
  {
    dt: 'Patient Appointment',
    fieldname: 'custom_price_snapshot',
    label: 'Multi-Service Price & Duration Snapshot',
    fieldtype: 'Long Text',
    insert_after: 'custom_catalog_item_id',
  },
];

const isExecute = process.argv.includes('--execute');
const isVerify = process.argv.includes('--verify');

function assertCredentials() {
  if (!ERPNEXT_URL || !API_KEY || !API_SECRET) {
    throw new Error(
      'Missing ERPNEXT_URL, ERPNEXT_ADMIN_API_KEY, or ERPNEXT_ADMIN_API_SECRET in environment or .env.local'
    );
  }
}

async function api(endpoint, method = 'GET', body = null) {
  const res = await fetch(`${ERPNEXT_URL}${endpoint}`, {
    method,
    headers: {
      Authorization: `token ${API_KEY}:${API_SECRET}`,
      'Content-Type': 'application/json',
    },
    body: body ? JSON.stringify(body) : undefined,
  });

  if (!res.ok) {
    const errorText = await res.text();
    return { ok: false, status: res.status, error: errorText };
  }

  return { ok: true, status: res.status, data: await res.json() };
}

function buildDurationTypeName(baseType, durationMinutes) {
  return `${baseType}${DURATION_SEPARATOR}${durationMinutes}${DURATION_SUFFIX}`;
}

async function fetchPatientAppointmentCustomFields() {
  const filters = JSON.stringify([['dt', '=', 'Patient Appointment']]);
  const fields = JSON.stringify(['name', 'fieldname', 'fieldtype', 'label', 'insert_after']);
  const res = await api(
    `/api/resource/Custom Field?filters=${encodeURIComponent(filters)}&fields=${encodeURIComponent(fields)}&limit_page_length=100`
  );
  if (!res.ok) {
    throw new Error(`Failed to fetch Custom Fields (${res.status}): ${res.error}`);
  }
  const byName = new Map();
  for (const row of res.data.data || []) {
    byName.set(row.fieldname, row);
  }
  return byName;
}

async function fetchAppointmentTypesMap() {
  const fields = JSON.stringify(['name', 'appointment_type', 'default_duration', 'allow_booking_for']);
  const res = await api(
    `/api/resource/Appointment Type?fields=${encodeURIComponent(fields)}&limit_page_length=200`
  );
  if (!res.ok) {
    throw new Error(`Failed to fetch Appointment Types (${res.status}): ${res.error}`);
  }
  const byName = new Map();
  for (const row of res.data.data || []) {
    byName.set(row.name, row);
  }
  return byName;
}

async function syncCustomFields(existingMap) {
  for (const spec of DURATION_CUSTOM_FIELDS) {
    const existing = existingMap.get(spec.fieldname);
    if (!existing) {
      console.log(`  [NEEDS CREATION] Custom Field ${spec.fieldname} (${spec.fieldtype}) after ${spec.insert_after}`);
      if (isExecute && !isVerify) {
        const created = await api('/api/resource/Custom Field', 'POST', {
          doctype: 'Custom Field',
          ...spec,
        });
        if (!created.ok) {
          throw new Error(`Failed to create Custom Field '${spec.fieldname}': ${created.error}`);
        }
        console.log(`    -> Created Custom Field: ${spec.fieldname}`);
      }
      continue;
    }

    if (existing.fieldtype !== spec.fieldtype) {
      throw new Error(
        `Custom Field '${spec.fieldname}' fieldtype mismatch: expected '${spec.fieldtype}', found '${existing.fieldtype}'`
      );
    }
    console.log(`  [OK] Custom Field ${spec.fieldname} (${existing.fieldtype})`);
  }
}

async function syncAppointmentTypes(existingTypes) {
  let baseType = existingTypes.get(BASE_APPOINTMENT_TYPE);
  if (!baseType) {
    console.log(`  [NEEDS CREATION] Base Appointment Type "${BASE_APPOINTMENT_TYPE}" (default_duration: 30)`);
    if (isExecute && !isVerify) {
      const created = await api('/api/resource/Appointment Type', 'POST', {
        doctype: 'Appointment Type',
        appointment_type: BASE_APPOINTMENT_TYPE,
        allow_booking_for: 'Practitioner',
        default_duration: 30,
      });
      if (!created.ok) {
        throw new Error(`Failed to create base Appointment Type '${BASE_APPOINTMENT_TYPE}': ${created.error}`);
      }
      baseType = created.data.data;
      console.log(`    -> Created base Appointment Type: ${BASE_APPOINTMENT_TYPE}`);
    }
  } else {
    console.log(
      `  [OK] Base Appointment Type "${BASE_APPOINTMENT_TYPE}" (default_duration: ${baseType.default_duration}, allow_booking_for: ${baseType.allow_booking_for})`
    );
  }

  const baseDuration = baseType ? Number(baseType.default_duration) : 30;
  const allowBookingFor = (baseType && baseType.allow_booking_for) || 'Practitioner';

  for (const minutes of PRESEEDED_DURATIONS) {
    if (minutes === baseDuration) {
      console.log(`  [OK] ${minutes}m covered by base Appointment Type "${BASE_APPOINTMENT_TYPE}"`);
      continue;
    }

    const scopedName = buildDurationTypeName(BASE_APPOINTMENT_TYPE, minutes);
    const existing = existingTypes.get(scopedName);
    if (!existing) {
      console.log(`  [NEEDS CREATION] Appointment Type "${scopedName}" (${minutes}m)`);
      if (isExecute && !isVerify) {
        const created = await api('/api/resource/Appointment Type', 'POST', {
          doctype: 'Appointment Type',
          appointment_type: scopedName,
          allow_booking_for: allowBookingFor,
          default_duration: minutes,
        });
        if (!created.ok) {
          throw new Error(`Failed to create Appointment Type '${scopedName}': ${created.error}`);
        }
        console.log(`    -> Created Appointment Type: ${scopedName} (${minutes}m)`);
      }
      continue;
    }

    if (Number(existing.default_duration) !== minutes) {
      throw new Error(
        `Appointment Type '${scopedName}' has drifted default_duration=${existing.default_duration}; expected ${minutes}`
      );
    }
    console.log(`  [OK] Appointment Type "${scopedName}" (${existing.default_duration}m)`);
  }
}

async function verifyProvisionedState() {
  const customFields = await fetchPatientAppointmentCustomFields();
  const appointmentTypes = await fetchAppointmentTypesMap();
  const failures = [];

  for (const spec of DURATION_CUSTOM_FIELDS) {
    const existing = customFields.get(spec.fieldname);
    if (!existing) {
      failures.push(`Missing Custom Field 'Patient Appointment.${spec.fieldname}'`);
    } else if (existing.fieldtype !== spec.fieldtype) {
      failures.push(
        `Fieldtype mismatch on '${spec.fieldname}': expected '${spec.fieldtype}', got '${existing.fieldtype}'`
      );
    }
  }

  const baseType = appointmentTypes.get(BASE_APPOINTMENT_TYPE);
  if (!baseType || !Number.isInteger(Number(baseType.default_duration)) || Number(baseType.default_duration) <= 0) {
    failures.push(`Missing or invalid base Appointment Type '${BASE_APPOINTMENT_TYPE}'`);
  } else {
    const baseDuration = Number(baseType.default_duration);
    for (const minutes of PRESEEDED_DURATIONS) {
      if (minutes === baseDuration) {
        continue;
      }
      const scopedName = buildDurationTypeName(BASE_APPOINTMENT_TYPE, minutes);
      const existing = appointmentTypes.get(scopedName);
      if (!existing) {
        failures.push(`Missing Appointment Type '${scopedName}' (${minutes}m)`);
      } else if (Number(existing.default_duration) !== minutes) {
        failures.push(
          `Drifted Appointment Type '${scopedName}': expected ${minutes}m, got ${existing.default_duration}m`
        );
      }
    }
  }

  return failures;
}

async function main() {
  assertCredentials();
  const modeLabel = isVerify ? 'VERIFY (READ-ONLY)' : isExecute ? 'EXECUTE LIVE' : 'DRY RUN - PREVIEW';
  console.log('================================================================');
  console.log(' Appointment Duration Support Provisioner');
  console.log(` Mode: ${modeLabel}`);
  console.log(` ERPNext: ${ERPNEXT_URL}`);
  console.log('================================================================\n');

  if (!isVerify) {
    console.log('Checking Patient Appointment Custom Fields...');
    const customFields = await fetchPatientAppointmentCustomFields();
    await syncCustomFields(customFields);

    console.log('\nChecking Appointment Type Duration Variants...');
    const appointmentTypes = await fetchAppointmentTypesMap();
    await syncAppointmentTypes(appointmentTypes);
  }

  if (isVerify || isExecute) {
    console.log('\nRunning strict post-check verification...');
    const failures = await verifyProvisionedState();
    if (failures.length > 0) {
      console.error('\n[FAIL] Verification detected schema/master-data gaps:');
      for (const issue of failures) {
        console.error(`  - ${issue}`);
      }
      process.exit(1);
    }
    console.log('[OK] All Custom Fields and Appointment Type duration variants verified.');
  }

  console.log('\n================================================================');
  if (isVerify) {
    console.log(' [VERIFIED] ERPNext duration persistence support is healthy.');
  } else if (isExecute) {
    console.log(' [SUCCESS] ERPNext duration persistence support provisioned.');
  } else {
    console.log(' [SUMMARY] Dry run complete. No changes made.');
    console.log(' To apply live: node scripts/erpnext-finance/06-setup-appointment-duration-support.js --execute');
    console.log(' To verify:     node scripts/erpnext-finance/06-setup-appointment-duration-support.js --verify');
  }
  console.log('================================================================\n');
}

main().catch((err) => {
  console.error('\n[FATAL]', err instanceof Error ? err.message : String(err));
  process.exit(1);
});
