/**
 * Idempotent ERPNext + Redis Seeder for NutriShift Clinic Profile & Branches.
 *
 * Usage:
 *   npx tsx scripts/seed-nutrishift-clinic.ts
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import Redis from 'ioredis';
import {
  ClinicDefaultsSchema,
  type ClinicBranch,
  type ClinicProfile,
} from '../src/modules/admin/clinic-settings.types';
import type { ManualPaymentSettings } from '../src/modules/appointments/domain/payment-proof.types';

const ERPNEXT_NOTE_TITLE = 'nutrishift_clinic_defaults';
const REDIS_CONFIG_KEY = 'clinic:defaults';
const REDIS_TTL_SECONDS = 3600;

function loadEnvLocal(): void {
  const envPath = path.resolve(process.cwd(), '.env.local');
  if (!fs.existsSync(envPath)) return;

  const envContent = fs.readFileSync(envPath, 'utf-8');
  for (const line of envContent.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    const rawVal = trimmed.slice(eqIdx + 1).trim();
    const val = rawVal.replace(/^["']|["']$/g, '');
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

const NUTRISHIFT_CLINIC_PROFILE_SEED: Partial<ClinicProfile> = {
  phone: '+201019915051',
  whatsapp: '+201024146412',
  addressStreet: 'الواسطى، بني سويف',
  city: 'الواسطى',
  state: 'بني سويف',
  country: 'مصر',
};

const NUTRISHIFT_MANUAL_PAYMENT_SETTINGS_SEED: ManualPaymentSettings = {
  enabled: true,
  channels: [
    {
      id: 'instapay_primary',
      type: 'instapay',
      nameAr: 'إنستاباي (InstaPay)',
      nameEn: 'InstaPay',
      accountIdentifier: 'cibgawad@instapay',
      accountHolderName: 'عيادات نوتري شفت التخصصية',
      paymentUrl: 'https://ipn.eg/S/cibgawad/instapay/2kWXjy',
      qrCodeUrl: '/images/payments/instapay-qr.jpg',
      instructionsAr:
        'قم بفتح رابط إنستاباي أو مسح رمز QR وتحويل الرسوم إلى عنوان الدفع أعلاه، ثم أدخل رقم المعاملة المرجعي لتأكيد حجزك فورياً.',
      instructionsEn:
        'Open the InstaPay link or scan the QR code to transfer to the payment address above, then enter your transaction reference number to confirm your booking immediately.',
      active: true,
      displayOrder: 1,
    },
  ],
};

const NUTRISHIFT_BRANCHES_SEED: ClinicBranch[] = [
  {
    id: 'br_wasta_bns',
    code: 'WST',
    nameAr: 'فرع الواسطى - بني سويف',
    nameEn: 'El-Wasta BNS Branch',
    isPrimary: true,
    isActive: true,
    phone: '+201019915051',
    whatsapp: '',
    addressStreet: 'الواسطى، بني سويف',
    city: 'الواسطى',
    state: 'بني سويف',
    googleMapsUrl: '',
    workingDays: [0, 1, 2, 3, 4],
    workingHoursStart: '09:00',
    workingHoursEnd: '21:00',
    costCenter: 'Physical Clinic Operations - Main - NS',
    examinationRooms: [
      {
        id: 'room_01',
        nameAr: 'عيادة الكشف 1 (التغذية الإكلينيكية)',
        nameEn: 'Consultation Suite 1',
        roomType: 'consultation',
        isActive: true,
      },
      {
        id: 'room_inbody',
        nameAr: 'غرفة فحص InBody والقياسات الحيوية',
        nameEn: 'InBody Body Composition Suite',
        roomType: 'inbody',
        isActive: true,
      },
    ],
  },
];

async function erpRequest<T>(
  baseUrl: string,
  authHeader: string,
  endpoint: string,
  method: 'GET' | 'POST' | 'PUT' = 'GET',
  body?: unknown
): Promise<T> {
  const url = `${baseUrl}${endpoint.startsWith('/') ? endpoint : `/${endpoint}`}`;
  const res = await fetch(url, {
    method,
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      Authorization: authHeader,
    },
    body: body ? JSON.stringify(body) : undefined,
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`ERPNext API [${res.status}] ${method} ${endpoint}: ${errText}`);
  }

  return (await res.json()) as T;
}

async function main(): Promise<void> {
  loadEnvLocal();

  const baseUrl = (process.env.ERPNEXT_URL || '').replace(/\/$/, '');
  const apiKey = process.env.ERPNEXT_ADMIN_API_KEY || '';
  const apiSecret = process.env.ERPNEXT_ADMIN_API_SECRET || '';

  if (!baseUrl || !apiKey || !apiSecret) {
    throw new Error('Missing ERPNEXT_URL, ERPNEXT_ADMIN_API_KEY, or ERPNEXT_ADMIN_API_SECRET');
  }

  const authHeader = `token ${apiKey}:${apiSecret}`;
  const filters = encodeURIComponent(JSON.stringify([['title', '=', ERPNEXT_NOTE_TITLE]]));
  const fields = encodeURIComponent(JSON.stringify(['name', 'title', 'content']));

  const listRes = await erpRequest<{
    data?: Array<{ name: string; title?: string; content?: string | null }>;
  }>(baseUrl, authHeader, `/api/resource/Note?filters=${filters}&fields=${fields}`);

  const existingNote = listRes.data?.[0];
  let currentData: Record<string, unknown> = {};
  if (existingNote?.content) {
    try {
      currentData = JSON.parse(existingNote.content) as Record<string, unknown>;
    } catch {
      currentData = {};
    }
  }

  const existingProfile =
    currentData.clinicProfile && typeof currentData.clinicProfile === 'object'
      ? (currentData.clinicProfile as Record<string, unknown>)
      : {};

  const mergedDefaults = ClinicDefaultsSchema.parse({
    ...currentData,
    clinicProfile: {
      ...existingProfile,
      ...NUTRISHIFT_CLINIC_PROFILE_SEED,
    },
    branches: NUTRISHIFT_BRANCHES_SEED,
    manualPaymentSettings: NUTRISHIFT_MANUAL_PAYMENT_SETTINGS_SEED,
  });

  const serialized = JSON.stringify(mergedDefaults, null, 2);

  if (existingNote?.name) {
    await erpRequest(
      baseUrl,
      authHeader,
      `/api/resource/Note/${encodeURIComponent(existingNote.name)}`,
      'PUT',
      { content: serialized }
    );
    console.log(`Updated ERPNext Note "${existingNote.name}" (${ERPNEXT_NOTE_TITLE}).`);
  } else {
    await erpRequest(baseUrl, authHeader, '/api/resource/Note', 'POST', {
      title: ERPNEXT_NOTE_TITLE,
      content: serialized,
      public: 0,
    });
    console.log(`Created ERPNext Note (${ERPNEXT_NOTE_TITLE}).`);
  }

  const redisUrl = process.env.REDIS_URL;
  if (redisUrl) {
    const client = new Redis(redisUrl, { maxRetriesPerRequest: 1, connectTimeout: 3000 });
    try {
      await client.set(REDIS_CONFIG_KEY, serialized, 'EX', REDIS_TTL_SECONDS);
      console.log(`Refreshed Redis key "${REDIS_CONFIG_KEY}".`);
    } finally {
      client.disconnect();
    }
  }

  console.log('Seeded ClinicProfile WhatsApp:', mergedDefaults.clinicProfile.whatsapp);
  console.log('Seeded Branches:', mergedDefaults.branches.map((b) => `${b.code} (${b.nameEn})`).join(', '));
  console.log(
    'Seeded Manual Payment Channels:',
    mergedDefaults.manualPaymentSettings.channels
      .map((c) => `${c.type}: ${c.accountIdentifier}${c.paymentUrl ? ` (${c.paymentUrl})` : ''}`)
      .join(', ')
  );
}

main().catch((err) => {
  console.error('[seed-nutrishift-clinic] Failed:', err);
  process.exit(1);
});
