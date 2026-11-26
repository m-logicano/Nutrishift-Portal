import { describe, it, expect } from 'vitest';
import { extractFieldIconsFromSchema, getDefaultFieldIcons } from '../field-icons';
import type { InternalFormSchemaDefinition } from '../assessment.types';

describe('field-icons', () => {
  it('extracts field icons properly from a schema definition', () => {
    const mockSchema: InternalFormSchemaDefinition = {
      sections: [
        {
          id: 'sec_1',
          titleAr: 'البيانات الشخصية',
          titleEn: 'Personal Info',
          fields: [
            { id: 'f_name', type: 'text', labelAr: 'الاسم', labelEn: 'Name', required: true, icon: 'User' },
            { id: 'f_phone', type: 'text', labelAr: 'الهاتف', labelEn: 'Phone', required: true, icon: 'Phone' },
            { id: 'f_notes', type: 'text', labelAr: 'ملاحظات', labelEn: 'Notes', required: false },
          ],
        },
      ],
    };

    const icons = extractFieldIconsFromSchema(mockSchema);
    expect(icons).toEqual({
      f_name: 'User',
      f_phone: 'Phone',
    });
  });

  it('handles null or empty schemas gracefully', () => {
    expect(extractFieldIconsFromSchema(null)).toEqual({});
    expect(extractFieldIconsFromSchema(undefined)).toEqual({});
  });

  it('returns default field icons populated from seeded catalog without throwing', () => {
    const defaultIcons = getDefaultFieldIcons();
    expect(typeof defaultIcons).toBe('object');
    expect(Object.keys(defaultIcons).length).toBeGreaterThan(0);
  });
});
