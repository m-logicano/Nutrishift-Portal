import { describe, it, expect } from 'vitest';
import { WebhookPayloadSchema } from '../webhook-payload.schema';

describe('WebhookPayloadSchema', () => {
  it('parses standard flat synthetic payload', () => {
    const flat = {
      submissionId: 'sub_123',
      formId: 'evu5SnvQzaus',
      formName: 'Intake',
      submittedAt: '2026-11-14T22:00:00Z',
      urlParameters: { code: 'PAT-001' },
      questions: [{ id: 'q1', name: 'Name', type: 'ShortAnswer', value: 'Test' }],
    };

    const parsed = WebhookPayloadSchema.parse(flat);
    expect(parsed.submissionId).toBe('sub_123');
    expect(parsed.formId).toBe('evu5SnvQzaus');
    expect(parsed.urlParameters.code).toBe('PAT-001');
    expect(parsed.questions).toHaveLength(1);
  });

  it('parses live nested Fillout webhook payload with array urlParameters', () => {
    const live = {
      formId: 'evu5SnvQzaus',
      formName: '1 -Primary assessment survey',
      submission: {
        submissionId: 'e1bcb1c8-a988-488a-a5d8-ab662b8949f3',
        submissionTime: '2026-11-14T22:32:23.426Z',
        urlParameters: [
          { id: 'name', name: 'name', value: 'محمود اورانج' },
          { id: 'phone', name: 'phone', value: '+201277831932' },
          { id: 'code', name: 'code', value: 'PAT-2026-00007' },
        ],
        questions: [
          { id: 'cak1eFkvnM6bHomhVbxaUF', name: 'الكود', type: 'ShortAnswer', value: 'PAT-2026-00007' },
        ],
      },
    };

    const parsed = WebhookPayloadSchema.parse(live);
    expect(parsed.submissionId).toBe('e1bcb1c8-a988-488a-a5d8-ab662b8949f3');
    expect(parsed.formId).toBe('evu5SnvQzaus');
    expect(parsed.submittedAt).toBe('2026-11-14T22:32:23.426Z');
    expect(parsed.urlParameters.name).toBe('محمود اورانج');
    expect(parsed.urlParameters.code).toBe('PAT-2026-00007');
    expect(parsed.urlParameters.phone).toBe('+201277831932');
    expect(parsed.questions).toHaveLength(1);
  });
});
