import { ASSESSMENT_CONFIG } from '@/config/assessments';
import type { PatientCommunicationChannel } from '@/config/resources';
import { getPatientProfile } from '@/lib/erpnext/services';
import { cleanPhoneNumber } from '@/lib/phoneUtils';
import { providerAccountRepo } from '@/modules/communications/infrastructure/provider-account.repo';
import { telegramLinkRepo } from '@/modules/communications/infrastructure/telegram-link.repo';

export type ChannelUnavailableReason =
  | 'no_phone'
  | 'synthetic_email'
  | 'no_email'
  | 'telegram_unlinked'
  | 'no_provider';

export interface ChannelReadinessDTO {
  readonly channel: PatientCommunicationChannel;
  readonly ready: boolean;
  readonly destination: string | null;
  readonly unavailableReason: ChannelUnavailableReason | null;
}

export interface PatientContactProfile {
  readonly patientId: string;
  readonly mobile?: string | null;
  readonly email?: string | null;
}

export interface BuildChannelReadinessInput {
  readonly patient: PatientContactProfile | null;
  readonly patientId: string;
  readonly telegramChatId?: string | null;
  readonly telegramUsername?: string | null;
  readonly enabledChannels: ReadonlySet<string>;
}

export function isSyntheticPortalEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  return email.trim().toLowerCase().endsWith(ASSESSMENT_CONFIG.syntheticEmailDomain);
}

/**
 * Pure builder computing per-channel Communication Center readiness for a patient.
 */
export function buildPatientChannelReadiness(
  input: BuildChannelReadinessInput
): ChannelReadinessDTO[] {
  const cleanedPhone = cleanPhoneNumber(input.patient?.mobile ?? '');
  const hasValidPhone = Boolean(cleanedPhone && cleanedPhone.length >= 8);
  const rawEmail = (input.patient?.email ?? '').trim();
  const emailSynthetic = isSyntheticPortalEmail(rawEmail);
  const hasTelegram = Boolean(input.telegramChatId);

  return [
    {
      channel: 'whatsapp',
      ready: hasValidPhone,
      destination: hasValidPhone ? cleanedPhone : null,
      unavailableReason: !hasValidPhone
        ? 'no_phone'
        : input.enabledChannels.has('whatsapp')
          ? null
          : 'no_provider',
    },
    {
      channel: 'email',
      ready: Boolean(rawEmail && !emailSynthetic),
      destination: rawEmail && !emailSynthetic ? rawEmail : null,
      unavailableReason: !rawEmail ? 'no_email' : emailSynthetic ? 'synthetic_email' : null,
    },
    {
      channel: 'sms',
      ready: hasValidPhone,
      destination: hasValidPhone ? cleanedPhone : null,
      unavailableReason: !hasValidPhone ? 'no_phone' : null,
    },
    {
      channel: 'telegram',
      ready: hasTelegram,
      destination: input.telegramUsername
        ? `@${input.telegramUsername}`
        : (input.telegramChatId ?? null),
      unavailableReason: hasTelegram ? null : 'telegram_unlinked',
    },
    {
      channel: 'in_app',
      ready: true,
      destination: input.patientId,
      unavailableReason: null,
    },
  ];
}

/**
 * Pure server-side helper resolving verified ERPNext patient contact info + channel readiness.
 */
export async function resolvePatientChannelReadiness(params: {
  readonly tenantId: string;
  readonly patientId: string;
}): Promise<{
  readonly channels: readonly ChannelReadinessDTO[];
  readonly patient: Awaited<ReturnType<typeof getPatientProfile>>;
}> {
  const [patient, telegramLink, providerAccounts] = await Promise.all([
    getPatientProfile(params.patientId).catch(() => null),
    telegramLinkRepo.findByPatient(params.tenantId, params.patientId).catch(() => null),
    providerAccountRepo.listByTenant(params.tenantId).catch(() => []),
  ]);

  const enabledChannels = new Set(
    providerAccounts.filter((a) => a.isEnabled).map((a) => a.channel)
  );

  const channels = buildPatientChannelReadiness({
    patient: patient
      ? { patientId: patient.name, mobile: patient.mobile, email: patient.email }
      : null,
    patientId: params.patientId,
    telegramChatId: telegramLink?.chat_id ?? null,
    telegramUsername: telegramLink?.telegram_username ?? null,
    enabledChannels,
  });

  return { channels, patient };
}
