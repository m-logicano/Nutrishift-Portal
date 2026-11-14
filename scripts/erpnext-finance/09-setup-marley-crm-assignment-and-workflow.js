/**
 * 09-setup-marley-crm-assignment-and-workflow.js
 *
 * Configures ERPNext Server-Side Healthcare CRM Automation:
 * 1. Creates `custom_intake_hash` on Patient DocType (dedup guard)
 * 2. Updates / Creates Assignment Rule `Assign Dietitian` (Round Robin across active dietitians)
 * 3. Creates required Workflow States (`New`, `Intake Sent`, `Under Follow-up`, `Graduated`, `Paused`)
 * 4. Configures Workflow `Online Nutrition Patient Lifecycle` on Patient DocType
 * 5. Configures Notification `New Patient Assigned` (dispatches email on `_assign` change)
 *
 * Usage:
 *   node scripts/erpnext-finance/09-setup-marley-crm-assignment-and-workflow.js           # Dry Run (Preview)
 *   node scripts/erpnext-finance/09-setup-marley-crm-assignment-and-workflow.js --execute # Live Execution
 */

const fs = require('fs');
const path = require('path');

const envPath = path.resolve(__dirname, '../../.env.local');
const env = fs.existsSync(envPath) ? fs.readFileSync(envPath, 'utf8') : '';
const getVar = (name) => {
  const m = env.match(new RegExp('^' + name + '=(.*)$', 'm'));
  return m ? m[1].trim() : process.env[name] || null;
};

const ERPNEXT_URL = getVar('ERPNEXT_URL');
const API_KEY = getVar('ERPNEXT_ADMIN_API_KEY') || getVar('ERPNEXT_API_KEY');
const API_SECRET = getVar('ERPNEXT_ADMIN_API_SECRET') || getVar('ERPNEXT_API_SECRET');

if (!ERPNEXT_URL || !API_KEY || !API_SECRET) {
  console.error('[FATAL] Missing ERPNext credentials in .env.local / process.env');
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

async function ensureCustomField() {
  console.log('\n--- 1. Ensuring custom_intake_hash Custom Field on Patient ---');
  const fieldname = 'custom_intake_hash';
  const customFieldDocName = `Patient-${fieldname}`;

  const check = await api(`/api/resource/Custom%20Field/${encodeURIComponent(customFieldDocName)}`);

  const payload = {
    dt: 'Patient',
    fieldname,
    label: 'Intake Dedup Hash',
    fieldtype: 'Data',
    unique: 1,
    hidden: 1,
    insert_after: 'mobile',
  };

  if (check.ok) {
    console.log(`[INFO] Custom Field '${customFieldDocName}' already exists.`);
  } else {
    console.log(`[ACTION] Need to CREATE Custom Field '${customFieldDocName}'.`);
    if (isExecute) {
      const createRes = await api('/api/resource/Custom%20Field', 'POST', payload);
      if (createRes.ok) {
        console.log(`[SUCCESS] Created Custom Field '${customFieldDocName}'.`);
      } else {
        console.error(`[ERROR] Failed to create Custom Field: ${createRes.error}`);
      }
    }
  }
}

async function ensureAssignmentRule() {
  console.log('\n--- 2. Configuring Assignment Rule (Assign Dietitian) ---');
  const ruleName = 'Assign Dietitian';
  const check = await api(`/api/resource/Assignment%20Rule/${encodeURIComponent(ruleName)}`);

  const desiredRule = {
    name: ruleName,
    document_type: 'Patient',
    rule: 'Round Robin',
    assign_condition: "doc.status == 'Active'",
    description: 'Auto-assign new active Patients to clinical nutrition dietitians using round-robin.',
    users: [
      { user: 'dr.nada.ahmed@nutri-shift.com' },
      { user: '0101286655@portal.nutri-shift.com' },
    ],
  };

  if (check.ok) {
    console.log(`[INFO] Assignment Rule '${ruleName}' found. Updating doctors to active dietitians...`);
    if (isExecute) {
      const updateRes = await api(
        `/api/resource/Assignment%20Rule/${encodeURIComponent(ruleName)}`,
        'PUT',
        {
          users: desiredRule.users,
          rule: desiredRule.rule,
          assign_condition: desiredRule.assign_condition,
          description: desiredRule.description,
        }
      );
      if (updateRes.ok) {
        console.log(`[SUCCESS] Updated Assignment Rule '${ruleName}'.`);
      } else {
        console.error(`[ERROR] Failed to update Assignment Rule: ${updateRes.error}`);
      }
    }
  } else {
    console.log(`[ACTION] Assignment Rule '${ruleName}' not found. Creating new...`);
    if (isExecute) {
      const createRes = await api('/api/resource/Assignment%20Rule', 'POST', desiredRule);
      if (createRes.ok) {
        console.log(`[SUCCESS] Created Assignment Rule '${ruleName}'.`);
      } else {
        console.error(`[ERROR] Failed to create Assignment Rule: ${createRes.error}`);
      }
    }
  }
}

async function ensureWorkflowStates() {
  console.log('\n--- 3. Ensuring Workflow States for Patient Lifecycle ---');
  const states = ['New', 'Intake Sent', 'Under Follow-up', 'Graduated', 'Paused'];

  for (const st of states) {
    const check = await api(`/api/resource/Workflow%20State/${encodeURIComponent(st)}`);
    if (check.ok) {
      console.log(`[INFO] Workflow State '${st}' exists.`);
    } else {
      console.log(`[ACTION] Need to CREATE Workflow State '${st}'.`);
      if (isExecute) {
        const createRes = await api('/api/resource/Workflow%20State', 'POST', {
          workflow_state_name: st,
        });
        if (createRes.ok) {
          console.log(`[SUCCESS] Created Workflow State '${st}'.`);
        } else {
          console.error(`[ERROR] Failed to create Workflow State '${st}': ${createRes.error}`);
        }
      }
    }
  }
}

async function ensureWorkflowActions() {
  console.log('\n--- 3b. Ensuring Workflow Actions for Patient Lifecycle ---');
  const actions = ['Start Intake', 'Begin Follow-up', 'Graduate', 'Pause', 'Resume'];

  for (const act of actions) {
    const check = await api(`/api/resource/Workflow%20Action%20Master/${encodeURIComponent(act)}`);
    if (check.ok) {
      console.log(`[INFO] Workflow Action '${act}' exists.`);
    } else {
      console.log(`[ACTION] Need to CREATE Workflow Action '${act}'.`);
      if (isExecute) {
        const createRes = await api('/api/resource/Workflow%20Action%20Master', 'POST', {
          workflow_action_name: act,
        });
        if (createRes.ok) {
          console.log(`[SUCCESS] Created Workflow Action '${act}'.`);
        } else {
          console.error(`[ERROR] Failed to create Workflow Action '${act}': ${createRes.error}`);
        }
      }
    }
  }
}

async function ensureWorkflow() {
  console.log('\n--- 4. Configuring Patient Lifecycle Workflow ---');
  const workflowName = 'Online Nutrition Patient Lifecycle';
  const check = await api(`/api/resource/Workflow/${encodeURIComponent(workflowName)}`);

  const workflowDefinition = {
    workflow_name: workflowName,
    document_type: 'Patient',
    is_active: 1,
    send_email_alert: 1,
    workflow_state_field: 'workflow_state',
    states: [
      { state: 'New', doc_status: 0, allow_edit: 'Physician' },
      { state: 'Intake Sent', doc_status: 0, allow_edit: 'Physician' },
      { state: 'Under Follow-up', doc_status: 0, allow_edit: 'Physician' },
      { state: 'Graduated', doc_status: 0, allow_edit: 'Physician' },
      { state: 'Paused', doc_status: 0, allow_edit: 'Physician' },
    ],
    transitions: [
      {
        state: 'New',
        action: 'Start Intake',
        next_state: 'Intake Sent',
        allowed: 'Physician',
      },
      {
        state: 'Intake Sent',
        action: 'Begin Follow-up',
        next_state: 'Under Follow-up',
        allowed: 'Physician',
      },
      {
        state: 'Under Follow-up',
        action: 'Graduate',
        next_state: 'Graduated',
        allowed: 'Physician',
      },
      {
        state: 'Under Follow-up',
        action: 'Pause',
        next_state: 'Paused',
        allowed: 'Physician',
      },
      {
        state: 'Paused',
        action: 'Resume',
        next_state: 'Under Follow-up',
        allowed: 'Physician',
      },
    ],
  };

  if (check.ok) {
    console.log(`[INFO] Workflow '${workflowName}' exists. Updating states and transitions...`);
    if (isExecute) {
      const updateRes = await api(
        `/api/resource/Workflow/${encodeURIComponent(workflowName)}`,
        'PUT',
        workflowDefinition
      );
      if (updateRes.ok) {
        console.log(`[SUCCESS] Updated Workflow '${workflowName}'.`);
      } else {
        console.error(`[ERROR] Failed to update Workflow: ${updateRes.error}`);
      }
    }
  } else {
    console.log(`[ACTION] Workflow '${workflowName}' not found. Creating new...`);
    if (isExecute) {
      const createRes = await api('/api/resource/Workflow', 'POST', workflowDefinition);
      if (createRes.ok) {
        console.log(`[SUCCESS] Created Workflow '${workflowName}'.`);
      } else {
        console.error(`[ERROR] Failed to create Workflow: ${createRes.error}`);
      }
    }
  }
}

async function ensureNotification() {
  console.log('\n--- 5. Configuring Doctor Assignment Email Notification ---');
  const notificationName = 'New Patient Assigned';
  const check = await api(`/api/resource/Notification/${encodeURIComponent(notificationName)}`);

  const notificationPayload = {
    name: notificationName,
    subject: '🏥 New Patient Assigned: {{ doc.patient_name }}',
    document_type: 'Patient',
    event: 'New',
    channel: 'Email',
    send_to_all_assignees: 1,
    message: [
      'A new patient <b>{{ doc.patient_name }}</b> ({{ doc.mobile }}) has been assigned to you for online nutrition follow-up.',
      '',
      'Subscription Tier: {{ doc.custom_subscription_tier or "Standard" }}',
      '',
      '<a href="https://erpn.nutri-shift.com/app/patient/{{ doc.name }}">Open Patient File →</a>',
    ].join('\n'),
    enabled: 1,
  };

  if (check.ok) {
    console.log(`[INFO] Notification '${notificationName}' exists. Updating...`);
    if (isExecute) {
      const updateRes = await api(
        `/api/resource/Notification/${encodeURIComponent(notificationName)}`,
        'PUT',
        notificationPayload
      );
      if (updateRes.ok) {
        console.log(`[SUCCESS] Updated Notification '${notificationName}'.`);
      } else {
        console.error(`[ERROR] Failed to update Notification: ${updateRes.error}`);
      }
    }
  } else {
    console.log(`[ACTION] Notification '${notificationName}' not found. Creating new...`);
    if (isExecute) {
      const createRes = await api('/api/resource/Notification', 'POST', notificationPayload);
      if (createRes.ok) {
        console.log(`[SUCCESS] Created Notification '${notificationName}'.`);
      } else {
        console.error(`[ERROR] Failed to create Notification: ${createRes.error}`);
      }
    }
  }
}

async function main() {
  console.log('================================================================');
  console.log(`09-setup-marley-crm-assignment-and-workflow.js (Mode: ${isExecute ? 'LIVE EXECUTION' : 'DRY RUN'})`);
  console.log(`Target ERPNext Instance: ${ERPNEXT_URL}`);
  console.log('================================================================');

  await ensureCustomField();
  await ensureAssignmentRule();
  await ensureWorkflowStates();
  await ensureWorkflowActions();
  await ensureWorkflow();
  await ensureNotification();

  console.log('\n[DONE] Finished processing ERPNext CRM & Workflow setup.');
}

main().catch((err) => {
  console.error('[FATAL]', err);
  process.exit(1);
});
