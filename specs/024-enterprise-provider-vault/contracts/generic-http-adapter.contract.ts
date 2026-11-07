/**
 * Contract: Generic HTTP REST SMS Adapter
 * 
 * Implements the universal long-tail adapter that allows connecting
 * any local or regional SMS gateway via UI-configured templates without code changes.
 * 
 * File: src/modules/communications/infrastructure/adapters/generic-http.adapter.ts
 */

import type { IChannelAdapter } from '@/modules/communications/domain/contracts/channel-adapter';

export interface GenericHttpConfig {
  endpointUrl: string;
  httpMethod: 'POST_JSON' | 'POST_FORM' | 'GET';
  headersJson?: string;
  bodyTemplate: string;
  successPattern?: string;
  messageIdPath?: string;
}

export interface IGenericHttpSmsAdapter extends IChannelAdapter<GenericHttpConfig> {
  channelType: 'sms';
  providerType: 'generic_http_sms';

  /**
   * Interpolates template tags like {{destination}}, {{body}}, {{senderIdentity}}
   * into URL strings, header values, or body JSON payloads.
   */
  interpolate(template: string, context: Record<string, unknown>): string;

  /**
   * Evaluates if the vendor's HTTP response matches the configured success criteria.
   * Throws descriptive error if vendor rejected the message.
   */
  evaluateSuccess(responseBody: unknown, statusCode: number, pattern?: string): boolean;

  /**
   * Extracts the external message identifier from vendor JSON (e.g., 'data.id' or 'messageId')
   */
  extractMessageId(responseBody: unknown, path?: string): string | null;
}
