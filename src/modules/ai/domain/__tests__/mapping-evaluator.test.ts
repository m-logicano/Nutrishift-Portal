import { describe, expect, it } from 'vitest';
import {
  compileTemplateObject,
  getByDotPath,
  normalizeJsonSchemaForProtocol,
  setByDotPath,
  validateAiEndpointUrl,
} from '../mapping-evaluator';

describe('mapping-evaluator', () => {
  it('blocks prototype pollution segments in getByDotPath, setByDotPath, and compileTemplateObject', () => {
    const target: Record<string, unknown> = {};
    expect(() => setByDotPath(target, '__proto__.polluted', true)).toThrow(/forbidden/i);
    expect(() => getByDotPath({ a: 1 }, 'constructor.prototype')).toThrow(/forbidden/i);
    expect(() => compileTemplateObject({ __proto__: { x: 1 } }, {})).toThrow();
    expect(() =>
      compileTemplateObject(JSON.parse('{"constructor":"safe","__proto__":1}'), {})
    ).toThrow(/Forbidden key/);
  });

  it('preserves structured objects/arrays on exact "{{var}}" matches and handles Arabic multiline strings safely', () => {
    const context = {
      model: 'gpt-4o',
      temperature: 0.2,
      credentials: { apiKey: 'secret-token' },
      messages: [{ role: 'user', content: 'مرحبا\n"تحليل" صورة دم' }],
    };

    const compiled = compileTemplateObject(
      {
        model: '{{model}}',
        temperature: '{{temperature}}',
        messages: '{{messages}}',
        header: 'Bearer {{credentials.apiKey}}',
      },
      context
    ) as Record<string, unknown>;

    expect(compiled.model).toBe('gpt-4o');
    expect(compiled.temperature).toBe(0.2);
    expect(Array.isArray(compiled.messages)).toBe(true);
    expect((compiled.messages as Array<{ content: string }>)[0].content).toBe('مرحبا\n"تحليل" صورة دم');
    expect(compiled.header).toBe('Bearer secret-token');
  });

  it('normalizes nested object JSON Schemas for OpenAI strict mode', () => {
    const normalized = normalizeJsonSchemaForProtocol(
      {
        $schema: 'https://json-schema.org/draft/2020-12/schema',
        type: 'object',
        properties: {
          weightKg: { type: 'number' },
          notes: { type: 'string' },
          metrics: {
            type: 'object',
            properties: { score: { type: 'integer' } },
            required: ['score'],
          },
        },
        required: ['weightKg'],
      },
      { strictMode: true }
    );

    expect(normalized.$schema).toBeUndefined();
    expect(normalized.additionalProperties).toBe(false);
    expect(normalized.required).toEqual(['weightKg', 'notes', 'metrics']);
    const props = normalized.properties as Record<string, Record<string, unknown>>;
    expect(props.notes.type).toEqual(['string', 'null']);
    expect(props.metrics.additionalProperties).toBe(false);
  });

  it('blocks private/loopback/cloud-metadata IPs unless explicitly allowed', () => {
    expect(() => validateAiEndpointUrl('http://169.254.169.254/latest/meta-data')).toThrow(/SSRF/i);
    expect(() => validateAiEndpointUrl('http://127.0.0.1:11434/api/chat')).toThrow(/SSRF/i);
    expect(() => validateAiEndpointUrl('http://10.0.0.5:8000/v1')).toThrow(/SSRF/i);
    expect(() => validateAiEndpointUrl('http://[::ffff:127.0.0.1]:8080')).toThrow(/SSRF/i);
    expect(() =>
      validateAiEndpointUrl('http://api.openai.com/v1', { nodeEnv: 'production' })
    ).toThrow(/Plain HTTP/i);

    expect(() =>
      validateAiEndpointUrl('http://127.0.0.1:11434/api/chat', { allowPrivateEndpoints: true })
    ).not.toThrow();
    expect(validateAiEndpointUrl('https://api.openai.com/v1').hostname).toBe('api.openai.com');
  });
});
