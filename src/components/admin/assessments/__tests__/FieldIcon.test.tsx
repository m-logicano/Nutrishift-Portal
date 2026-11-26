import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, it, expect } from 'vitest';
import {
  FieldIcon,
  extractFieldIconsFromSchema,
  getDefaultFieldIcons,
} from '../FieldIcon';
import type { InternalFormSchemaDefinition } from '@/modules/assessments/domain/assessment.types';

describe('FieldIcon & Schema Icon Extraction', () => {
  it('renders a registered Lucide icon by name', () => {
    const html = renderToStaticMarkup(<FieldIcon name="Pill" />);
    expect(html).toContain('lucide-pill');
  });

  it('renders null when name is null or undefined or empty', () => {
    expect(renderToStaticMarkup(<FieldIcon name={null} />)).toBe('');
    expect(renderToStaticMarkup(<FieldIcon name={undefined} />)).toBe('');
    expect(renderToStaticMarkup(<FieldIcon name="" />)).toBe('');
  });

  it('renders null when icon is not registered in FIELD_ICON_REGISTRY', () => {
    expect(renderToStaticMarkup(<FieldIcon name="NonExistentIconXYZ" />)).toBe('');
  });

  it('extracts field icons correctly from internal form schema', () => {
    const mockSchema: InternalFormSchemaDefinition = {
      sections: [
        {
          id: 's1',
          titleAr: 'القسم الأول',
          titleEn: 'Section 1',
          fields: [
            { id: 'f1', labelAr: 'حقل 1', labelEn: 'Field 1', type: 'text', required: true, icon: 'User' },
            { id: 'f2', labelAr: 'حقل 2', labelEn: 'Field 2', type: 'number', required: false, icon: 'Scale' },
            { id: 'f3', labelAr: 'حقل 3', labelEn: 'Field 3', type: 'text', required: false },
          ],
        },
      ],
    };

    const icons = extractFieldIconsFromSchema(mockSchema);
    expect(icons).toEqual({
      f1: 'User',
      f2: 'Scale',
    });
  });

  it('provides default field icons from seeded platform catalog', () => {
    const defaults = getDefaultFieldIcons();
    expect(defaults.medicationsList).toBe('Pill');
    expect(defaults.currentWeightKg).toBe('Scale');
    expect(defaults.fullName).toBe('User');
    expect(defaults.phone).toBe('Phone');
  });
});
