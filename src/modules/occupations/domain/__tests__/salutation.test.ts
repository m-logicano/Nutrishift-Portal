import { describe, expect, it } from 'vitest';
import type { OccupationItem } from '../occupation.types';
import { formatPatientSalutation, resolvePatientPrefix } from '../salutation';

const SAMPLE_CATALOG: readonly OccupationItem[] = [
  {
    id: 'occ-1',
    labelAr: 'طبيب',
    labelEn: 'Physician',
    category: 'healthcare',
    prefixMaleAr: 'د.',
    prefixFemaleAr: 'د.',
    prefixMaleEn: 'Dr.',
    prefixFemaleEn: 'Dr.',
    sortOrder: 10,
    isSystemDefault: true,
  },
  {
    id: 'occ-2',
    labelAr: 'مهندس برمجيات',
    labelEn: 'Software Engineer',
    category: 'engineering_tech',
    prefixMaleAr: 'م.',
    prefixFemaleAr: 'م.',
    prefixMaleEn: 'Eng.',
    prefixFemaleEn: 'Eng.',
    sortOrder: 70,
    isSystemDefault: true,
  },
  {
    id: 'occ-3',
    labelAr: 'مستشار قانوني',
    labelEn: 'Legal Counsel',
    category: 'legal_public',
    prefixMaleAr: 'المستشار',
    prefixFemaleAr: 'المستشارة',
    prefixMaleEn: 'Counsel',
    prefixFemaleEn: 'Counsel',
    sortOrder: 290,
    isSystemDefault: true,
  },
  {
    id: 'occ-4',
    labelAr: 'وظيفة مخصصة بدون لقب',
    labelEn: 'Custom Unprefixed Job',
    category: 'other',
    prefixMaleAr: null,
    prefixFemaleAr: null,
    prefixMaleEn: null,
    prefixFemaleEn: null,
    sortOrder: 1000,
    isSystemDefault: false,
  },
];

describe('formatPatientSalutation & resolvePatientPrefix', () => {
  it('uses canonical registered occupation prefix in Arabic and English', () => {
    const arDoctor = formatPatientSalutation({
      patientName: 'أحمد حسن',
      occupation: 'طبيب',
      gender: 'Male',
      locale: 'ar',
      catalog: SAMPLE_CATALOG,
    });
    expect(arDoctor.displayName).toBe('د. أحمد حسن');
    expect(arDoctor.source).toBe('occupation_catalog');

    const enEngineer = formatPatientSalutation({
      patientName: 'Sara Ali',
      occupation: 'Software Engineer',
      gender: 'Female',
      locale: 'en',
      catalog: SAMPLE_CATALOG,
    });
    expect(enEngineer.displayName).toBe('Eng. Sara Ali');
    expect(enEngineer.source).toBe('occupation_catalog');
  });

  it('picks gender-specific Arabic prefix for registered occupation', () => {
    const male = resolvePatientPrefix({
      occupation: 'مستشار قانوني',
      gender: 'Male',
      locale: 'ar',
      catalog: SAMPLE_CATALOG,
    });
    const female = resolvePatientPrefix({
      occupation: 'مستشار قانوني',
      gender: 'Female',
      locale: 'ar',
      catalog: SAMPLE_CATALOG,
    });
    expect(male.prefix).toBe('المستشار');
    expect(female.prefix).toBe('المستشارة');
  });

  it('falls back to gender-aware أستاذ / أستاذة and Mr. / Ms. when no job is provided', () => {
    expect(
      formatPatientSalutation({
        patientName: 'محمود علي',
        occupation: null,
        gender: 'Male',
        locale: 'ar',
        catalog: SAMPLE_CATALOG,
      })
    ).toMatchObject({ displayName: 'أستاذ محمود علي', source: 'default_fallback' });

    expect(
      formatPatientSalutation({
        patientName: 'منى سمير',
        occupation: '',
        gender: 'Female',
        locale: 'ar',
        catalog: SAMPLE_CATALOG,
      })
    ).toMatchObject({ displayName: 'أستاذة منى سمير', source: 'default_fallback' });

    expect(
      formatPatientSalutation({
        patientName: 'Omar Khaled',
        occupation: undefined,
        gender: null,
        locale: 'en',
        catalog: SAMPLE_CATALOG,
      })
    ).toMatchObject({ displayName: 'Mr. Omar Khaled', source: 'default_fallback' });

    expect(
      formatPatientSalutation({
        patientName: 'Nadia Youssef',
        occupation: undefined,
        gender: 'Female',
        locale: 'en',
        catalog: SAMPLE_CATALOG,
      })
    ).toMatchObject({ displayName: 'Ms. Nadia Youssef', source: 'default_fallback' });
  });

  it('falls back respectfully when occupation is unregistered free text or has no configured prefix', () => {
    const freeText = formatPatientSalutation({
      patientName: 'كريم سعيد',
      occupation: 'رائد فضاء حر',
      gender: 'Male',
      locale: 'ar',
      catalog: SAMPLE_CATALOG,
    });
    expect(freeText.displayName).toBe('أستاذ كريم سعيد');
    expect(freeText.source).toBe('default_fallback');

    const unprefixed = formatPatientSalutation({
      patientName: 'ياسمين فؤاد',
      occupation: 'وظيفة مخصصة بدون لقب',
      gender: 'Female',
      locale: 'ar',
      catalog: SAMPLE_CATALOG,
    });
    expect(unprefixed.displayName).toBe('أستاذة ياسمين فؤاد');
    expect(unprefixed.source).toBe('default_fallback');
  });

  it('does not double-prefix names that already begin with an honorific', () => {
    expect(
      formatPatientSalutation({
        patientName: 'د. أحمد محمود',
        occupation: 'طبيب',
        gender: 'Male',
        locale: 'ar',
        catalog: SAMPLE_CATALOG,
      })
    ).toMatchObject({ displayName: 'د. أحمد محمود', source: 'existing_in_name' });

    expect(
      formatPatientSalutation({
        patientName: 'Dr. Mona Adel',
        occupation: 'Physician',
        gender: 'Female',
        locale: 'en',
        catalog: SAMPLE_CATALOG,
      })
    ).toMatchObject({ displayName: 'Dr. Mona Adel', source: 'existing_in_name' });
  });

  it('returns generic salutation when patient name is blank', () => {
    expect(
      formatPatientSalutation({ patientName: '   ', locale: 'ar', catalog: SAMPLE_CATALOG }).displayName
    ).toBe('حضرتك');
    expect(
      formatPatientSalutation({ patientName: '', locale: 'en', catalog: SAMPLE_CATALOG }).displayName
    ).toBe('there');
  });
});
