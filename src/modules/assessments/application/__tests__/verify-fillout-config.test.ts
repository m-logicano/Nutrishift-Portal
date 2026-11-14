import { describe, it, expect } from 'vitest';
import { evu5SnvQzausConfig } from '@/config/forms/evu5SnvQzaus.config';
import {
  auditFilloutConfigAgainstQuestions,
  extractQuestionsFromFilloutJson,
  isLikelyPlaceholderWidgetId,
} from '@/modules/assessments/application/verify-fillout-config';

describe('verify-fillout-config audit engine (T041)', () => {
  it('identifies placeholder widget IDs vs real Fillout alphanumeric IDs', () => {
    expect(isLikelyPlaceholderWidgetId('fam_chronic_widget')).toBe(true);
    expect(isLikelyPlaceholderWidgetId('q_gender')).toBe(true);
    expect(isLikelyPlaceholderWidgetId('cak1eFkvnM6bHomhVbxaUF')).toBe(false);
    expect(isLikelyPlaceholderWidgetId('kv37')).toBe(false);
  });

  it('extracts questions from Fillout webhook submission payloads and detects matched, missing placeholders, and unmapped questions', () => {
    const samplePayload = {
      submission: {
        submissionId: 'sub-001',
        questions: [
          { id: 'cak1eFkvnM6bHomhVbxaUF', name: 'Patient Code', type: 'ShortAnswer', value: 'PAT-1' },
          { id: 'juFLKPhHPwitQcn4PWtEFm', name: 'Weight', type: 'NumberInput', value: 90 },
          { id: 'kv37', name: 'Height', type: 'NumberInput', value: 175 },
          { id: 'tzChBdkQAHvvBbxzYmKqaZ', name: 'Email (Omitted)', type: 'EmailInput', value: 'a@b.com' },
          { id: 'NEWREALQ999', name: 'Dietary Goal Unmapped', type: 'LongAnswer', value: 'Lose 10kg' },
        ],
      },
    };

    const questions = extractQuestionsFromFilloutJson(samplePayload);
    const report = auditFilloutConfigAgainstQuestions(evu5SnvQzausConfig, questions, 'sample_payload');

    expect(report.formId).toBe('evu5SnvQzaus');
    expect(report.totalQuestionsInspected).toBe(5);
    expect(report.matchedWidgets.some((w) => w.widgetId === 'juFLKPhHPwitQcn4PWtEFm')).toBe(true);
    expect(report.missingConfiguredWidgets.some((m) => m.configuredWidgetId === 'q_gender' && m.isLikelyPlaceholder)).toBe(true);
    expect(report.unmappedFormQuestions.map((u) => u.widgetId)).toEqual(['NEWREALQ999']);
    expect(report.hasBlockingPlaceholders).toBe(true);
  });
});
