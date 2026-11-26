import { describe, it, expect } from 'vitest';
import { sanitizeAndParseRecallJson } from '../sanitize-recall-json.service';

describe('SanitizeRecallJsonService', () => {
  it('parses valid JSON without modification', () => {
    const raw = JSON.stringify({ key: 'value', number: 42, array: [1, 2, 3] });
    const result = sanitizeAndParseRecallJson(raw);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data).toEqual({ key: 'value', number: 42, array: [1, 2, 3] });
      expect(result.repairsApplied).toHaveLength(0);
    }
  });

  it('strips non-printable control characters while preserving valid whitespace', () => {
    // Contains \x00, \x07, \x08, and \x1b, along with normal \n and \t
    const dirty = '{\n\t"message": "hello\x00world\x07\x08!"\n}';
    const result = sanitizeAndParseRecallJson(dirty);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data).toEqual({ message: 'helloworld!' });
      expect(result.repairsApplied).toContain('stripped_control_characters');
    }
  });

  it('repairs missing commas between JSON objects in arrays', () => {
    const missingCommas = `
      {
        "items": [
          { "name": "egg", "calories": 70 }
          { "name": "toast", "calories": 80 }
          { "name": "tea", "calories": 30 }
        ]
      }
    `;
    const result = sanitizeAndParseRecallJson(missingCommas);
    expect(result.ok).toBe(true);
    if (result.ok) {
      const items = (result.data as { items: Array<{ name: string; calories: number }> }).items;
      expect(items).toHaveLength(3);
      expect(items[1].name).toBe('toast');
      expect(result.repairsApplied).toContain('repaired_missing_commas');
    }
  });

  it('repairs missing commas between closing brace and property key', () => {
    const missingPropertyComma = `
      {
        "meal": { "calories": 500 }
        "notes": ["healthy"]
      }
    `;
    const result = sanitizeAndParseRecallJson(missingPropertyComma);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect((result.data as { notes: string[] }).notes).toEqual(['healthy']);
    }
  });

  it('fails loud with an error result when string is completely unparseable', () => {
    const fatal = '<<<THIS IS NOT JSON AT ALL>>>';
    const result = sanitizeAndParseRecallJson(fatal);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toBeDefined();
    }
  });
});
