/**
 * cleanup-legacy-beta-patients.js
 *
 * Non-production beta cleanup & canonical Patient recreation script (Feature 060):
 *   1. Audits and classifies live ERPNext Patients/Customers into:
 *      - PROTECTED_CANONICAL (^PAT-\d{4}-\d+$ -> PAT-2026-00001, PAT-2026-00002)
 *      - ORPHAN_DUPLICATE (mdi bridge orphan, Mahmoud Mostafa - 2/- 3 shells)
 *      - TEST_FIXTURE_PURGE (Jane Doe Test, Test Sync User, test, Amr, Rizata, mahmoud food)
 *      - ACTIVE_LEGACY_RECREATE (mdi bridge - 1, Mariam Hassan, Mahmoud Mostafa/- 1, محمود مصطفى)
 *   2. Cancels and deletes linked beta financial/clinical docs in strict FK order,
 *      temporarily toggling Accounts Settings.delete_linked_ledger_entries = 1 (restored in finally).
 *   3. Preserves active User/*, Healthcare Practitioner/*, and canonical PAT-2026-00001/00002.
 *   4. Recreates clean Customer (no - 1 suffix) + Patient (PAT-2026-XXXXX) records for active test users.
 *
 * Usage:
 *   node scripts/erpnext/cleanup-legacy-beta-patients.js           # Dry run preview
 *   node scripts/erpnext/cleanup-legacy-beta-patients.js --execute # Apply live changes
 */

// eslint-disable-next-line @typescript-eslint/no-require-imports
const fs = require('fs');
// eslint-disable-next-line @typescript-eslint/no-require-imports
const path = require('path');

const CANONICAL_ID_REGEX = /^PAT-\d{4}-\d+$/;

const ORPHAN_PATIENT_NAMES = new Set(['mdi bridge']);
const ORPHAN_CUSTOMER_SHELL_NAMES = new Set(['Mahmoud Mostafa - 2', 'Mahmoud Mostafa - 3']);
const TEST_FIXTURE_PATIENTS = new Set([
  'Jane Doe Test',
  'Test Sync User',
  'test',
  'Amr',
  'قناة ريزاتا - Rizata channel',
  'mahmoud food',
]);

const ACTIVE_LEGACY_RECREATE_MAP = {
  'mdi bridge - 1': 'mdibridge1@gmail.com',
  'Mariam Hassan': 'mariam.hassan.test@nutri-shift.com',
  'Mahmoud Mostafa': 'mahmoud.mostafa20132013@gmail.com',
  'Mahmoud Mostafa - 1': 'mahmoud.mostafa20132013@gmail.com',
  'محمود مصطفى': '0101286655@portal.nutri-shift.com',
};

const RECREATE_SEEDS = [
  {
    email: 'mdibridge1@gmail.com',
    fullName: 'mdi bridge',
    sex: 'Other',
    country: 'Egypt',
    subscriptionTier: 'free',
  },
  {
    email: 'mariam.hassan.test@nutri-shift.com',
    fullName: 'Mariam Hassan',
    mobile: '+201099887766',
    sex: 'Female',
    country: 'Egypt',
    subscriptionTier: 'free',
  },
  {
    email: 'mahmoud.mostafa20132013@gmail.com',
    fullName: 'Mahmoud Mostafa',
    sex: 'Other',
    country: 'Egypt',
    subscriptionTier: 'free',
  },
  {
    email: '0101286655@portal.nutri-shift.com',
    fullName: 'محمود مصطفى',
    mobile: '0101286655',
    sex: 'Other',
    country: 'Egypt',
    subscriptionTier: 'free',
  },
];

function loadConfig() {
  const envPath = path.resolve(__dirname, '../../.env.local');
  const env = fs.readFileSync(envPath, 'utf8');
  const getVar = (name) => {
    const match = env.match(new RegExp(`^${name}=(.*)$`, 'm'));
    return match ? match[1].trim().replace(/^["']|["']$/g, '') : '';
  };
  const baseUrl = getVar('ERPNEXT_URL').replace(/\/$/, '');
  const apiKey = getVar('ERPNEXT_ADMIN_API_KEY');
  const apiSecret = getVar('ERPNEXT_ADMIN_API_SECRET');
  if (!baseUrl || !apiKey || !apiSecret) {
    throw new Error('ERPNEXT_URL, ERPNEXT_ADMIN_API_KEY, ERPNEXT_ADMIN_API_SECRET required in .env.local');
  }
  return {
    baseUrl,
    headers: { Authorization: `token ${apiKey}:${apiSecret}`, 'Content-Type': 'application/json' },
    redisHost: getVar('REDIS_HOST') || '127.0.0.1',
    redisPort: Number(getVar('REDIS_PORT') || 6379),
  };
}

async function api(config, endpoint, method = 'GET', body = null) {
  const res = await fetch(`${config.baseUrl}${endpoint}`, {
    method,
    headers: config.headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let parsed;
  try {
    parsed = text ? JSON.parse(text) : null;
  } catch {
    parsed = text;
  }
  if (!res.ok) {
    throw new Error(`${method} ${endpoint} -> HTTP ${res.status}: ${typeof parsed === 'string' ? parsed : JSON.stringify(parsed)}`);
  }
  return parsed?.data ?? parsed?.message ?? parsed;
}

function classifyPatient(name) {
  if (CANONICAL_ID_REGEX.test(name)) return 'PROTECTED_CANONICAL';
  if (ORPHAN_PATIENT_NAMES.has(name)) return 'ORPHAN_DUPLICATE';
  if (TEST_FIXTURE_PATIENTS.has(name)) return 'TEST_FIXTURE_PURGE';
  if (Object.prototype.hasOwnProperty.call(ACTIVE_LEGACY_RECREATE_MAP, name)) {
    return 'ACTIVE_LEGACY_RECREATE';
  }
  throw new Error(`Unclassified live Patient encountered: "${name}". Aborting for safety.`);
}

async function fetchLiveSnapshot(config) {
  const q = (dt, fields) =>
    api(config, `/api/resource/${encodeURIComponent(dt)}?fields=${encodeURIComponent(JSON.stringify(fields))}&limit_page_length=250`);
  const [patients, customers, appointments, invoices, payments, vitals, contacts, addresses, files, practitioners, events] =
    await Promise.all([
      q('Patient', ['name', 'patient_name', 'customer', 'email', 'mobile', 'user_id', 'creation']),
      q('Customer', ['name', 'customer_name', 'email_id', 'mobile_no', 'customer_primary_contact', 'customer_primary_address']),
      q('Patient Appointment', ['name', 'patient', 'ref_sales_invoice', 'status', 'docstatus']),
      q('Sales Invoice', ['name', 'customer', 'patient', 'docstatus', 'status', 'grand_total']),
      q('Payment Entry', ['name', 'party_type', 'party', 'docstatus', 'paid_amount']),
      q('Vital Signs', ['name', 'patient', 'docstatus']),
      q('Contact', ['name', 'email_id', 'mobile_no']),
      q('Address', ['name', 'address_title']),
      q('File', ['name', 'attached_to_doctype', 'attached_to_name']),
      q('Healthcare Practitioner', ['name', 'practitioner_name', 'user_id']),
      q('Event', ['name', 'subject']),
    ]);
  const eventDetails = await Promise.all(
    events.map((e) => api(config, `/api/resource/Event/${encodeURIComponent(e.name)}`))
  );
  const contactDetails = await Promise.all(
    contacts.map((c) => api(config, `/api/resource/Contact/${encodeURIComponent(c.name)}`))
  );
  const addressDetails = await Promise.all(
    addresses.map((a) => api(config, `/api/resource/Address/${encodeURIComponent(a.name)}`))
  );
  return { patients, customers, appointments, invoices, payments, vitals, contactDetails, addressDetails, files, practitioners, eventDetails };
}

function buildDeletionScope(snap) {
  const targetPatients = new Set();
  const protectedPatients = new Set();
  const targetCustomers = new Set([...ORPHAN_CUSTOMER_SHELL_NAMES]);

  for (const p of snap.patients) {
    const cohort = classifyPatient(p.name);
    if (cohort === 'PROTECTED_CANONICAL') {
      protectedPatients.add(p.name);
      continue;
    }
    targetPatients.add(p.name);
    if (p.customer) targetCustomers.add(p.customer);
  }

  for (const p of snap.patients) {
    if (protectedPatients.has(p.name) && p.customer && targetCustomers.has(p.customer)) {
      throw new Error(`Safety abort: Protected Patient ${p.name} shares Customer ${p.customer} with deletion target.`);
    }
  }
  return { targetPatients, protectedPatients, targetCustomers };
}

function collectLinkedArtifacts(snap, scope) {
  const { targetPatients, protectedPatients, targetCustomers } = scope;
  const appointments = snap.appointments.filter((a) => targetPatients.has(a.patient));
  const invoices = snap.invoices.filter((i) => targetCustomers.has(i.customer) || targetPatients.has(i.patient));
  const payments = snap.payments.filter((pe) => pe.party_type === 'Customer' && targetCustomers.has(pe.party));
  const vitals = snap.vitals.filter((v) => targetPatients.has(v.patient));
  const files = snap.files.filter(
    (f) =>
      (f.attached_to_doctype === 'Patient' && targetPatients.has(f.attached_to_name)) ||
      (f.attached_to_doctype === 'Customer' && targetCustomers.has(f.attached_to_name))
  );
  const isTargetLink = (link) =>
    (link.link_doctype === 'Patient' && targetPatients.has(link.link_name)) ||
    (link.link_doctype === 'Customer' && targetCustomers.has(link.link_name));

  const events = snap.eventDetails.filter((e) => {
    const participants = e.event_participants || [];
    const hasTargetPatient = participants.some(
      (p) => p.reference_doctype === 'Patient' && targetPatients.has(p.reference_docname)
    );
    const hasProtectedPatient = participants.some(
      (p) => p.reference_doctype === 'Patient' && protectedPatients.has(p.reference_docname)
    );
    return hasTargetPatient && !hasProtectedPatient;
  });

  const contacts = snap.contactDetails.filter(
    (c) => Array.isArray(c.links) && c.links.length > 0 && c.links.every(isTargetLink)
  );
  const addresses = snap.addressDetails.filter(
    (a) => Array.isArray(a.links) && a.links.length > 0 && a.links.every(isTargetLink)
  );
  const existingCustomerSet = new Set(snap.customers.map((c) => c.name));
  const customers = [...targetCustomers].filter((name) => existingCustomerSet.has(name));
  return { appointments, invoices, payments, vitals, files, events, contacts, addresses, customers, patients: [...targetPatients] };
}

async function setDeleteLinkedLedgerEntries(config, enabled) {
  await api(config, '/api/resource/Accounts%20Settings/Accounts%20Settings', 'PUT', {
    delete_linked_ledger_entries: enabled ? 1 : 0,
  });
}

async function cancelDoc(config, doctype, name) {
  await api(config, '/api/method/frappe.client.cancel', 'POST', { doctype, name });
}

async function deleteDoc(config, doctype, name) {
  await api(config, `/api/resource/${encodeURIComponent(doctype)}/${encodeURIComponent(name)}`, 'DELETE');
}

async function teardownArtifacts(config, artifacts, snap) {
  const counts = {
    paymentEntriesCancelled: 0,
    paymentEntriesDeleted: 0,
    salesInvoicesCancelled: 0,
    salesInvoicesDeleted: 0,
    appointmentsDeleted: 0,
    vitalSignsDeleted: 0,
    filesDeleted: 0,
    eventsDeleted: 0,
    addressesDeleted: 0,
    patientsDeleted: 0,
    contactsDeleted: 0,
    customersDeleted: 0,
  };
  const needsLedgerUnlock = artifacts.payments.length > 0 || artifacts.invoices.length > 0;
  if (needsLedgerUnlock) await setDeleteLinkedLedgerEntries(config, true);

  try {
    for (const pe of artifacts.payments) {
      if (pe.docstatus === 1) {
        await cancelDoc(config, 'Payment Entry', pe.name);
        counts.paymentEntriesCancelled++;
      }
    }
    for (const appt of artifacts.appointments) {
      await deleteDoc(config, 'Patient Appointment', appt.name);
      counts.appointmentsDeleted++;
    }
    for (const inv of artifacts.invoices) {
      if (inv.docstatus === 1) {
        await cancelDoc(config, 'Sales Invoice', inv.name);
        counts.salesInvoicesCancelled++;
      }
    }
    for (const pe of artifacts.payments) {
      await deleteDoc(config, 'Payment Entry', pe.name);
      counts.paymentEntriesDeleted++;
    }
    for (const inv of artifacts.invoices) {
      await deleteDoc(config, 'Sales Invoice', inv.name);
      counts.salesInvoicesDeleted++;
    }
    for (const vs of artifacts.vitals) {
      await deleteDoc(config, 'Vital Signs', vs.name);
      counts.vitalSignsDeleted++;
    }
    for (const f of artifacts.files) {
      await deleteDoc(config, 'File', f.name);
      counts.filesDeleted++;
    }
    const custMap = new Map(snap.customers.map((c) => [c.name, c]));
    for (const custName of artifacts.customers) {
      const cust = custMap.get(custName);
      if (cust?.customer_primary_contact || cust?.customer_primary_address || cust?.email_id || cust?.mobile_no) {
        await api(config, `/api/resource/Customer/${encodeURIComponent(custName)}`, 'PUT', {
          email_id: null,
          mobile_no: null,
          customer_primary_contact: null,
          customer_primary_address: null,
        });
      }
    }
    for (const addr of artifacts.addresses) {
      await deleteDoc(config, 'Address', addr.name);
      counts.addressesDeleted++;
    }
    for (const ev of artifacts.events) {
      await deleteDoc(config, 'Event', ev.name);
      counts.eventsDeleted++;
    }
    for (const contact of artifacts.contacts) {
      await deleteDoc(config, 'Contact', contact.name);
      counts.contactsDeleted++;
    }
    for (const patName of artifacts.patients) {
      await deleteDoc(config, 'Patient', patName);
      counts.patientsDeleted++;
    }
    for (const custName of artifacts.customers) {
      await deleteDoc(config, 'Customer', custName);
      counts.customersDeleted++;
    }
  } finally {
    if (needsLedgerUnlock) await setDeleteLinkedLedgerEntries(config, false);
  }
  return counts;
}

async function recreateActiveAccounts(config) {
  const recreated = [];
  for (const seed of RECREATE_SEEDS) {
    const custPayload = {
      customer_name: seed.fullName,
      customer_type: 'Individual',
      customer_group: 'Commercial',
      territory: 'All Territories',
      email_id: seed.email,
      ...(seed.mobile ? { mobile_no: seed.mobile } : {}),
    };
    const customer = await api(config, '/api/resource/Customer', 'POST', custPayload);
    const patPayload = {
      first_name: seed.fullName,
      patient_name: seed.fullName,
      customer: customer.name,
      email: seed.email,
      user_id: seed.email,
      sex: seed.sex,
      status: 'Active',
      country: seed.country,
      custom_subscription_tier: seed.subscriptionTier,
      custom_family_role: 'Primary Account Holder',
      ...(seed.mobile ? { mobile: seed.mobile } : {}),
    };
    const patient = await api(config, '/api/resource/Patient', 'POST', patPayload);
    if (!CANONICAL_ID_REGEX.test(patient.name)) {
      throw new Error(`Recreated Patient ID "${patient.name}" did not follow canonical PAT-YYYY-XXXXX series.`);
    }
    recreated.push({ email: seed.email, customerId: customer.name, patientId: patient.name });
  }
  return recreated;
}

async function purgeStaleRedisPatientKeys(config, execute) {
  let Redis;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    Redis = require('ioredis');
  } catch {
    return { checked: false, removedKeys: [] };
  }
  const redis = new Redis({ host: config.redisHost, port: config.redisPort, lazyConnect: true, maxRetriesPerRequest: 1 });
  try {
    await redis.connect();
    const keys = await redis.keys('*');
    const legacyTokens = ['mdi bridge', 'Jane Doe Test', 'Test Sync User', 'mahmoud food', 'Mariam Hassan'];
    const stale = keys.filter((k) => legacyTokens.some((tok) => k.includes(tok)));
    if (execute && stale.length > 0) await redis.del(...stale);
    return { checked: true, removedKeys: stale };
  } catch {
    return { checked: false, removedKeys: [] };
  } finally {
    redis.disconnect();
  }
}

async function verifyPostCleanup(config, expectedPreserved) {
  const settings = await api(config, '/api/resource/Accounts%20Settings/Accounts%20Settings');
  if (settings.delete_linked_ledger_entries !== 0) {
    throw new Error(`Accounts Settings.delete_linked_ledger_entries remained ${settings.delete_linked_ledger_entries} (expected 0)`);
  }
  const patients = await api(
    config,
    `/api/resource/Patient?fields=${encodeURIComponent(JSON.stringify(['name', 'patient_name', 'customer', 'email', 'custom_subscription_tier']))}&limit_page_length=100`
  );
  const nonCanonical = patients.filter((p) => !CANONICAL_ID_REGEX.test(p.name));
  if (nonCanonical.length > 0) {
    throw new Error(`Non-canonical Patients still present: ${nonCanonical.map((p) => p.name).join(', ')}`);
  }
  const currentNames = new Set(patients.map((p) => p.name));
  for (const id of expectedPreserved) {
    if (!currentNames.has(id)) throw new Error(`Protected canonical Patient missing: ${id}`);
  }
  const pracs = await api(
    config,
    `/api/resource/Healthcare%20Practitioner?fields=${encodeURIComponent(JSON.stringify(['name', 'user_id']))}&limit_page_length=50`
  );
  const mahmoudPrac = pracs.find((p) => p.name === 'Mahmoud Mostafa');
  if (!mahmoudPrac || mahmoudPrac.user_id !== '0101286655@portal.nutri-shift.com') {
    throw new Error(`Healthcare Practitioner/Mahmoud Mostafa link damaged: ${JSON.stringify(mahmoudPrac)}`);
  }
  return { patients, settingsRestored: true, practitionerIntact: true };
}

async function main() {
  const execute = process.argv.includes('--execute');
  const config = loadConfig();
  console.log('=== ERPNext Legacy Beta Patient Cleanup & Canonical Recreation ===');
  console.log(`Target: ${config.baseUrl} | Mode: ${execute ? 'EXECUTE' : 'DRY RUN'}\n`);

  const snap = await fetchLiveSnapshot(config);
  const scope = buildDeletionScope(snap);
  const artifacts = collectLinkedArtifacts(snap, scope);

  console.log('Preserved canonical patients:', [...scope.protectedPatients]);
  console.log('Preserved practitioners:', snap.practitioners.map((p) => `${p.name} (${p.user_id})`));
  console.log('Target Patients to delete:', artifacts.patients);
  console.log('Target Customers to delete:', artifacts.customers);
  console.log('Linked docs:', {
    appointments: artifacts.appointments.map((a) => a.name),
    invoices: artifacts.invoices.map((i) => `${i.name}(doc:${i.docstatus})`),
    payments: artifacts.payments.map((p) => `${p.name}(doc:${p.docstatus})`),
    vitals: artifacts.vitals.map((v) => v.name),
    events: artifacts.events.map((e) => e.name),
    contacts: artifacts.contacts.map((c) => c.name),
    addresses: artifacts.addresses.map((a) => a.name),
    files: artifacts.files.map((f) => f.name),
  });
  console.log('Recreate seeds:', RECREATE_SEEDS.map((s) => `${s.fullName} <${s.email}>`));

  const redisPreview = await purgeStaleRedisPatientKeys(config, false);
  console.log('Redis stale legacy keys:', redisPreview);

  if (!execute) {
    console.log('\n[DRY RUN] No changes applied. Re-run with --execute to perform cleanup & recreation.');
    return;
  }

  console.log('\n[EXECUTE] Running strict teardown...');
  const deletedCounts = await teardownArtifacts(config, artifacts, snap);
  console.log('Deleted counts:', deletedCounts);

  console.log('[EXECUTE] Recreating clean Customer + Canonical Patient records...');
  const recreatedAccounts = await recreateActiveAccounts(config);
  console.log('Recreated accounts:', recreatedAccounts);

  const redisResult = await purgeStaleRedisPatientKeys(config, true);
  console.log('Redis cleanup:', redisResult);

  const verification = await verifyPostCleanup(config, scope.protectedPatients);
  console.log('\n[VERIFIED] Live Patients now:', verification.patients.map((p) => `${p.name} (${p.customer} | ${p.email})`));
  console.log('[VERIFIED] Accounts Settings.delete_linked_ledger_entries === 0 & Practitioner intact.');
}

main().catch((err) => {
  console.error('[FATAL]', err instanceof Error ? err.message : err);
  process.exit(1);
});
