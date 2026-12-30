import { MESSAGE_TEMPLATES_CONFIG } from '@/config/message-templates';
import type { PatientCommunicationChannel } from '@/config/resources';
import { interpolateTemplateString } from '@/lib/templates/interpolate';
import type {
  MessageTemplateDTO,
  MetaHsmDispatchPayload,
  SmsSegmentInfo,
  TemplateChannelOverrideDTO,
  TemplateLocale,
} from './message-template.types';
import {
  convertEscapedTextToEmailHtml,
  escapeHtml,
  renderBrandedClinicalEmailShell,
  sanitizeEmailHtmlFragment,
  stripHtmlToPlainText,
} from './safe-html';
import { calculateSmsMetrics } from './template-validator';

export interface FormatterInput {
  readonly template: Pick<
    MessageTemplateDTO,
    | 'subjectAr'
    | 'subjectEn'
    | 'bodyAr'
    | 'bodyEn'
    | 'metaTemplateName'
    | 'metaLanguageMap'
    | 'metaVariableOrder'
  >;
  readonly override: TemplateChannelOverrideDTO | null;
  readonly locale: TemplateLocale;
  readonly variables: Readonly<Record<string, unknown>>;
  readonly redactedKeys: ReadonlySet<string>;
}

export interface FormatterOutput {
  readonly subject: string;
  readonly body: string;
  readonly auditBody: string;
  readonly plainTextBody: string;
  readonly htmlBody?: string;
  readonly metaHsm?: MetaHsmDispatchPayload | null;
  readonly smsMetrics?: SmsSegmentInfo;
}

export interface IChannelMessageFormatter {
  readonly channel: PatientCommunicationChannel;
  format(input: FormatterInput): FormatterOutput;
}

function pickLocalizedTexts(input: FormatterInput): {
  readonly rawSubject: string;
  readonly rawBody: string;
} {
  const isEn = input.locale === 'en';
  const overrideSubject = isEn ? input.override?.subjectEn : input.override?.subjectAr;
  const baseSubject = isEn ? input.template.subjectEn : input.template.subjectAr;
  const overrideBody = isEn ? input.override?.bodyEn : input.override?.bodyAr;
  const baseBody = isEn ? input.template.bodyEn : input.template.bodyAr;

  return {
    rawSubject: (overrideSubject?.trim() ? overrideSubject : baseSubject) ?? '',
    rawBody: overrideBody?.trim() ? overrideBody : baseBody,
  };
}

function buildMaskedVariables(
  variables: Readonly<Record<string, unknown>>,
  redactedKeys: ReadonlySet<string>
): Record<string, unknown> {
  if (redactedKeys.size === 0) return { ...variables };
  const masked: Record<string, unknown> = { ...variables };
  for (const key of redactedKeys) {
    if (masked[key] !== undefined && masked[key] !== null && String(masked[key]).length > 0) {
      masked[key] = MESSAGE_TEMPLATES_CONFIG.auditRedactionMask;
    }
  }
  return masked;
}

function resolveMetaHsm(input: FormatterInput): MetaHsmDispatchPayload | null {
  const templateName =
    input.override?.metaTemplateName?.trim() || input.template.metaTemplateName?.trim() || '';
  if (!templateName) return null;

  const isEn = input.locale === 'en';
  const languageCode =
    (isEn ? input.override?.metaLanguageEn : input.override?.metaLanguageAr)?.trim() ||
    (isEn ? input.template.metaLanguageMap?.en : input.template.metaLanguageMap?.ar)?.trim() ||
    input.locale;

  const order = input.override?.metaVariableOrder ?? input.template.metaVariableOrder ?? [];
  const positionalParameters = order.map((key) => {
    const val = input.variables[key];
    return val === undefined || val === null ? '' : String(val);
  });

  return {
    templateName,
    languageCode,
    positionalParameters,
  };
}

class WhatsAppChannelFormatter implements IChannelMessageFormatter {
  readonly channel = 'whatsapp' as const;

  format(input: FormatterInput): FormatterOutput {
    const { rawSubject, rawBody } = pickLocalizedTexts(input);
    const subject = rawSubject
      ? interpolateTemplateString(rawSubject, input.variables).trim()
      : '';
    const body = interpolateTemplateString(rawBody, input.variables).trim();
    const auditBody = interpolateTemplateString(
      rawBody,
      buildMaskedVariables(input.variables, input.redactedKeys)
    ).trim();

    return {
      subject,
      body,
      auditBody,
      plainTextBody: body,
      metaHsm: resolveMetaHsm(input),
    };
  }
}

class EmailChannelFormatter implements IChannelMessageFormatter {
  readonly channel = 'email' as const;

  format(input: FormatterInput): FormatterOutput {
    const { rawSubject, rawBody } = pickLocalizedTexts(input);
    const subject = rawSubject
      ? interpolateTemplateString(rawSubject, input.variables).trim()
      : '';
    const maskedVars = buildMaskedVariables(input.variables, input.redactedKeys);
    const isRichHtml = input.override?.formatMode === 'rich_html';

    const renderInner = (vars: Readonly<Record<string, unknown>>): string => {
      const interpolated = interpolateTemplateString(rawBody, vars, {
        transformValue: (_key, value) => escapeHtml(value),
      }).trim();
      return isRichHtml
        ? sanitizeEmailHtmlFragment(interpolated)
        : convertEscapedTextToEmailHtml(interpolated);
    };

    const innerHtml = renderInner(input.variables);
    const auditInnerHtml = renderInner(maskedVars);
    const htmlBody = renderBrandedClinicalEmailShell({
      subject,
      innerHtml,
      locale: input.locale,
    });
    const plainTextBody = stripHtmlToPlainText(innerHtml);
    const auditBody = stripHtmlToPlainText(auditInnerHtml);

    return {
      subject,
      body: htmlBody,
      auditBody,
      plainTextBody,
      htmlBody,
    };
  }
}

class SmsChannelFormatter implements IChannelMessageFormatter {
  readonly channel = 'sms' as const;

  format(input: FormatterInput): FormatterOutput {
    const { rawSubject, rawBody } = pickLocalizedTexts(input);
    const subject = rawSubject
      ? stripHtmlToPlainText(interpolateTemplateString(rawSubject, input.variables))
      : '';
    const body = stripHtmlToPlainText(interpolateTemplateString(rawBody, input.variables));
    const auditBody = stripHtmlToPlainText(
      interpolateTemplateString(rawBody, buildMaskedVariables(input.variables, input.redactedKeys))
    );

    return {
      subject,
      body,
      auditBody,
      plainTextBody: body,
      smsMetrics: calculateSmsMetrics(body),
    };
  }
}

class TelegramChannelFormatter implements IChannelMessageFormatter {
  readonly channel = 'telegram' as const;

  format(input: FormatterInput): FormatterOutput {
    const { rawSubject, rawBody } = pickLocalizedTexts(input);
    const subject = rawSubject
      ? interpolateTemplateString(rawSubject, input.variables).trim()
      : '';
    const body = interpolateTemplateString(rawBody, input.variables).trim();
    const auditBody = interpolateTemplateString(
      rawBody,
      buildMaskedVariables(input.variables, input.redactedKeys)
    ).trim();

    return {
      subject,
      body,
      auditBody,
      plainTextBody: body,
    };
  }
}

class InAppChannelFormatter implements IChannelMessageFormatter {
  readonly channel = 'in_app' as const;

  format(input: FormatterInput): FormatterOutput {
    const { rawSubject, rawBody } = pickLocalizedTexts(input);
    const subject = rawSubject
      ? stripHtmlToPlainText(interpolateTemplateString(rawSubject, input.variables))
      : '';
    const body = stripHtmlToPlainText(interpolateTemplateString(rawBody, input.variables));
    const auditBody = stripHtmlToPlainText(
      interpolateTemplateString(rawBody, buildMaskedVariables(input.variables, input.redactedKeys))
    );

    return {
      subject,
      body,
      auditBody,
      plainTextBody: body,
    };
  }
}

class ChannelFormatterRegistry {
  private readonly formatters = new Map<PatientCommunicationChannel, IChannelMessageFormatter>();

  register(formatter: IChannelMessageFormatter): void {
    this.formatters.set(formatter.channel, formatter);
  }

  get(channel: PatientCommunicationChannel): IChannelMessageFormatter {
    const formatter = this.formatters.get(channel);
    if (!formatter) {
      throw new Error(`[ChannelFormatterRegistry] No formatter registered for channel "${channel}".`);
    }
    return formatter;
  }
}

export const channelFormatterRegistry = new ChannelFormatterRegistry();
channelFormatterRegistry.register(new WhatsAppChannelFormatter());
channelFormatterRegistry.register(new EmailChannelFormatter());
channelFormatterRegistry.register(new SmsChannelFormatter());
channelFormatterRegistry.register(new TelegramChannelFormatter());
channelFormatterRegistry.register(new InAppChannelFormatter());
