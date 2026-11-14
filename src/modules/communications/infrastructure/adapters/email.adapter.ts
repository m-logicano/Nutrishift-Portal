import nodemailer from 'nodemailer';
import { DEFAULT_NOTIFICATION_SUBJECT } from '@/config/communications';
import type {
  IChannelAdapter,
  ChannelDispatchPayload,
  ChannelDispatchResponse,
  ChannelHealthCheckResult,
} from '../../domain/contracts/channel-adapter';
import type { ResendConfig, SmtpConfig } from '../../domain/provider-account.types';
import { validateAttachment } from '@/lib/media/attachment-uploader';

export class ResendEmailAdapter implements IChannelAdapter<ResendConfig> {
  readonly channelType = 'email' as const;
  readonly providerType = 'resend';

  async dispatch(
    config: ResendConfig,
    payload: ChannelDispatchPayload
  ): Promise<ChannelDispatchResponse> {
    const from = `${config.fromName} <${config.fromEmail}>`;

    // Process and validate attachments if provided
    const attachments = (payload.attachments || []).map((att) => {
      const validated = validateAttachment(att, 'email');
      return {
        filename: validated.filename,
        content: validated.base64,
      };
    });

    const requestBody: Record<string, unknown> = {
      from,
      to: [payload.destination],
      subject: payload.subject || DEFAULT_NOTIFICATION_SUBJECT,
      html: payload.body,
      reply_to: config.replyTo || undefined,
    };

    if (attachments.length > 0) {
      requestBody.attachments = attachments;
    }

    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${config.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(requestBody),
    });

    if (!response.ok) {
      const errText = await response.text();
      throw new Error(`Resend Email API Error (HTTP ${response.status}): ${errText}`);
    }

    const json = (await response.json()) as { id?: string };

    return {
      success: true,
      providerMessageId: json.id || `resend-${Date.now()}`,
      dispatchedAt: new Date(),
      rawResponse: json,
    };
  }

  async checkHealth(config: ResendConfig): Promise<ChannelHealthCheckResult> {
    const start = Date.now();
    try {
      const res = await fetch('https://api.resend.com/api-keys', {
        headers: { Authorization: `Bearer ${config.apiKey}` },
      });
      const latencyMs = Date.now() - start;
      return {
        isHealthy: res.ok,
        latencyMs,
        message: res.ok ? 'Resend API Key valid' : `HTTP ${res.status}`,
      };
    } catch (err) {
      return {
        isHealthy: false,
        latencyMs: Date.now() - start,
        message: (err as Error).message,
      };
    }
  }
}

export class CustomSmtpAdapter implements IChannelAdapter<SmtpConfig> {
  readonly channelType = 'email' as const;
  readonly providerType = 'smtp';

  async dispatch(
    config: SmtpConfig,
    payload: ChannelDispatchPayload
  ): Promise<ChannelDispatchResponse> {
    const attachments = (payload.attachments || []).map((att) => {
      const validated = validateAttachment(att, 'email');
      return {
        filename: validated.filename,
        content: Buffer.from(validated.base64, 'base64'),
        contentType: validated.mimeType,
      };
    });

    const transporter = nodemailer.createTransport({
      host: config.host,
      port: config.port,
      secure: config.secure,
      auth: {
        user: config.auth.user,
        pass: config.auth.pass,
      },
    });

    const from = `${config.fromName} <${config.fromEmail}>`;
    const mailOptions = {
      from,
      to: payload.destination,
      subject: payload.subject || DEFAULT_NOTIFICATION_SUBJECT,
      html: payload.body,
      attachments: attachments.length > 0 ? attachments : undefined,
    };

    const info = await transporter.sendMail(mailOptions);

    return {
      success: true,
      providerMessageId: info.messageId || `smtp-${Date.now()}`,
      dispatchedAt: new Date(),
      rawResponse: info,
    };
  }

  async checkHealth(config: SmtpConfig): Promise<ChannelHealthCheckResult> {
    const start = Date.now();
    try {
      const transporter = nodemailer.createTransport({
        host: config.host,
        port: config.port,
        secure: config.secure,
        auth: {
          user: config.auth.user,
          pass: config.auth.pass,
        },
      });

      await transporter.verify();
      const latencyMs = Date.now() - start;
      return {
        isHealthy: true,
        latencyMs,
        message: 'SMTP connection verified',
      };
    } catch (err) {
      return {
        isHealthy: false,
        latencyMs: Date.now() - start,
        message: (err as Error).message,
      };
    }
  }
}

export const resendEmailAdapter = new ResendEmailAdapter();
export const customSmtpAdapter = new CustomSmtpAdapter();
