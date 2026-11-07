import type {
  IChannelAdapter,
  ChannelDispatchPayload,
  ChannelDispatchResponse,
  ChannelHealthCheckResult,
} from '../../domain/contracts/channel-adapter';
import type { GenericHttpConfig } from '../../domain/provider-account.types';

export class GenericHttpSmsAdapter implements IChannelAdapter<GenericHttpConfig> {
  readonly channelType = 'sms' as const;
  readonly providerType = 'generic_http_sms' as const;

  /**
   * Interpolates template tags like {{destination}}, {{body}}, {{senderIdentity}}
   */
  interpolate(template: string, context: Record<string, unknown>): string {
    return template.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_, key) => {
      const val = context[key];
      return val !== undefined && val !== null ? String(val) : '';
    });
  }

  /**
   * Evaluates if the response indicates success based on HTTP status and optional pattern match
   */
  evaluateSuccess(responseBody: unknown, statusCode: number, pattern?: string | null): boolean {
    if (statusCode < 200 || statusCode >= 300) {
      return false;
    }

    if (!pattern || !pattern.trim()) {
      return true;
    }

    const cleanPattern = pattern.trim();
    const bodyStr = typeof responseBody === 'object' ? JSON.stringify(responseBody) : String(responseBody);

    // Support key=value match (e.g. status=1, code=200)
    if (cleanPattern.includes('=')) {
      const [key, expectedVal] = cleanPattern.split('=').map((s) => s.trim());
      if (responseBody && typeof responseBody === 'object' && key in (responseBody as Record<string, unknown>)) {
        const actualVal = String((responseBody as Record<string, unknown>)[key]);
        return actualVal === expectedVal;
      }
    }

    return bodyStr.includes(cleanPattern);
  }

  /**
   * Extracts external message identifier using dot-notation path
   */
  extractMessageId(responseBody: unknown, path?: string | null): string | null {
    if (!path || !path.trim() || !responseBody || typeof responseBody !== 'object') {
      return null;
    }

    const parts = path.trim().split('.');
    let current: unknown = responseBody;

    for (const part of parts) {
      if (current && typeof current === 'object' && part in (current as Record<string, unknown>)) {
        current = (current as Record<string, unknown>)[part];
      } else {
        return null;
      }
    }

    return current !== undefined && current !== null ? String(current) : null;
  }

  async dispatch(
    config: GenericHttpConfig,
    payload: ChannelDispatchPayload
  ): Promise<ChannelDispatchResponse> {
    const context: Record<string, unknown> = {
      destination: payload.destination,
      body: payload.body,
      senderIdentity: payload.senderIdentity,
      ...(payload.metadata || {}),
    };

    // Build headers
    const headers: Record<string, string> = {
      Accept: 'application/json, text/plain, */*',
    };

    if (config.headersJson && config.headersJson.trim()) {
      try {
        const interpolatedHeaders = this.interpolate(config.headersJson, context);
        const parsedHeaders = JSON.parse(interpolatedHeaders) as Record<string, string>;
        Object.assign(headers, parsedHeaders);
      } catch (err) {
        throw new Error(
          `Generic HTTP SMS Config Error: Invalid headersJson JSON: ${(err as Error).message}`
        );
      }
    }

    const interpolatedBody = this.interpolate(config.bodyTemplate, context);
    let url = config.endpointUrl;
    let fetchBody: string | undefined;

    if (config.httpMethod === 'POST_JSON') {
      headers['Content-Type'] = headers['Content-Type'] || 'application/json';
      fetchBody = interpolatedBody;
    } else if (config.httpMethod === 'POST_FORM') {
      headers['Content-Type'] = headers['Content-Type'] || 'application/x-www-form-urlencoded';
      try {
        // Try parsing interpolated body as JSON to form-urlencode it
        const parsed = JSON.parse(interpolatedBody) as Record<string, string>;
        const params = new URLSearchParams();
        for (const [k, v] of Object.entries(parsed)) {
          params.append(k, String(v));
        }
        fetchBody = params.toString();
      } catch {
        fetchBody = interpolatedBody;
      }
    } else if (config.httpMethod === 'GET') {
      const separator = url.includes('?') ? '&' : '?';
      url = `${url}${separator}${interpolatedBody}`;
    }

    const signal = AbortSignal.timeout(10000); // Strict 10-second SLA timeout

    let res: Response;
    try {
      res = await fetch(url, {
        method: config.httpMethod === 'GET' ? 'GET' : 'POST',
        headers,
        body: fetchBody,
        signal,
      });
    } catch (err) {
      throw new Error(
        `Generic HTTP SMS Gateway Request Failed (${config.endpointUrl}): ${(err as Error).message}`
      );
    }

    const responseText = await res.text();
    let parsedBody: unknown = responseText;
    try {
      parsedBody = JSON.parse(responseText);
    } catch {
      // Body is plain text
    }

    const isSuccess = this.evaluateSuccess(parsedBody, res.status, config.successPattern);

    if (!isSuccess) {
      throw new Error(
        `Generic HTTP SMS Gateway Error [Status ${res.status}]: ${responseText.slice(0, 300)}`
      );
    }

    const messageId = this.extractMessageId(parsedBody, config.messageIdPath);

    return {
      success: true,
      providerMessageId: messageId || `generic-${Date.now()}`,
      dispatchedAt: new Date(),
    };
  }

  async checkHealth(config: GenericHttpConfig): Promise<ChannelHealthCheckResult> {
    const start = Date.now();
    try {
      new URL(config.endpointUrl);
      return {
        isHealthy: true,
        latencyMs: Date.now() - start,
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

export const genericHttpSmsAdapter = new GenericHttpSmsAdapter();
