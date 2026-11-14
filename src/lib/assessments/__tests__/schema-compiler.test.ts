import { describe, it, expect } from 'vitest';
import { compileDynamicFormZodSchema } from '../schema-compiler';
import type { InternalFormSchemaDefinition } from '@/modules/assessments/domain/assessment.types';

describe('compileDynamicFormZodSchema', () => {
  const sampleSchema: InternalFormSchemaDefinition = {
    sections: [
      {
        id: 'sec_personal',
        titleAr: 'البيانات الشخصية',
        titleEn: 'Personal Information',
        fields: [
          {
            id: 'full_name',
            labelAr: 'الاسم الكامل',
            labelEn: 'Full Name',
            type: 'text',
            required: true,
          },
          {
            id: 'age',
            labelAr: 'العمر',
            labelEn: 'Age',
            type: 'number',
            required: true,
            min: 10,
            max: 120,
          },
          {
            id: 'gender',
            labelAr: 'الجنس',
            labelEn: 'Gender',
            type: 'select',
            required: true,
            options: [
              { labelAr: 'ذكر', labelEn: 'Male', value: 'male' },
              { labelAr: 'أنثى', labelEn: 'Female', value: 'female' },
            ],
          },
          {
            id: 'birth_date',
            labelAr: 'تاريخ الميلاد',
            labelEn: 'Date of Birth',
            type: 'date',
            required: false,
          },
        ],
      },
      {
        id: 'sec_habits',
        titleAr: 'العادات الغذائية',
        titleEn: 'Dietary Habits',
        fields: [
          {
            id: 'hunger_rating',
            labelAr: 'مستوى الجوع اليومي (1-10)',
            labelEn: 'Daily Hunger Rating (1-10)',
            type: 'scale',
            required: true,
            min: 1,
            max: 10,
          },
          {
            id: 'notes',
            labelAr: 'ملاحظات إضافية',
            labelEn: 'Additional Notes',
            type: 'textarea',
            required: false,
          },
        ],
      },
    ],
  };

  it('compiles a Zod schema that successfully parses valid inputs', () => {
    const zodSchema = compileDynamicFormZodSchema(sampleSchema);

    const validData = {
      full_name: 'أحمد محمود',
      age: 32,
      gender: 'male',
      birth_date: '1992-05-14',
      hunger_rating: 7,
      notes: 'لا توجد أدوية',
    };

    const parsed = zodSchema.safeParse(validData);
    expect(parsed.success).toBe(true);
  });

  it('rejects missing required fields', () => {
    const zodSchema = compileDynamicFormZodSchema(sampleSchema);

    const invalidData = {
      age: 25,
      gender: 'male',
      hunger_rating: 5,
    };

    const parsed = zodSchema.safeParse(invalidData);
    expect(parsed.success).toBe(false);
    if (!parsed.success) {
      const issue = parsed.error.issues.find((i) => i.path.includes('full_name'));
      expect(issue).toBeDefined();
    }
  });

  it('validates min and max range constraints on numbers and scales', () => {
    const zodSchema = compileDynamicFormZodSchema(sampleSchema);

    const outOfBoundsData = {
      full_name: 'سارة علي',
      age: 5, // < min 10
      gender: 'female',
      hunger_rating: 15, // > max 10
    };

    const parsed = zodSchema.safeParse(outOfBoundsData);
    expect(parsed.success).toBe(false);
    if (!parsed.success) {
      const ageIssue = parsed.error.issues.find((i) => i.path.includes('age'));
      const hungerIssue = parsed.error.issues.find((i) => i.path.includes('hunger_rating'));
      expect(ageIssue).toBeDefined();
      expect(hungerIssue).toBeDefined();
    }
  });

  it('allows optional fields to be omitted or empty', () => {
    const zodSchema = compileDynamicFormZodSchema(sampleSchema);

    const minimalValid = {
      full_name: 'محمد خالد',
      age: 40,
      gender: 'male',
      hunger_rating: 5,
    };

    const parsed = zodSchema.safeParse(minimalValid);
    expect(parsed.success).toBe(true);
  });
});
