import { describe, it, expect } from 'vitest';
import { buildPersonalizedAssessmentUrl } from '../build-url';

describe('buildPersonalizedAssessmentUrl', () => {
  it('builds standard Fillout URL with default parameters', () => {
    const url = buildPersonalizedAssessmentUrl({
      appointmentId: 'APT-100',
      patientId: 'PAT-200',
      patientName: 'سارة أحمد',
      patientPhone: '01012345678',
      formId: 'evu5SnvQzaus',
    });

    expect(url).toContain('https://forms.fillout.com/t/evu5SnvQzaus?');
    expect(url).toContain('code=PAT-200');
    expect(url).toContain('appointment=APT-100');
    expect(url).toContain('phone=01012345678');
  });

  it('builds Google Forms prefilled URL using entry.<id> mappings with & separator', () => {
    const googleFormBase = 'https://docs.google.com/forms/d/e/1FAIpQLSc_Example/viewform?usp=pp_url';
    const url = buildPersonalizedAssessmentUrl({
      appointmentId: 'APT-555',
      patientId: 'PAT-777',
      patientName: 'أحمد محمود',
      patientPhone: '01234567890',
      baseFormUrl: googleFormBase,
      urlParamsMapping: {
        codeKey: 'entry.111222',
        appointmentKey: 'entry.333444',
        phoneKey: 'entry.555666',
        nameKey: 'entry.777888',
      },
    });

    expect(url.startsWith(googleFormBase)).toBe(true);
    expect(url).toContain('&entry.111222=PAT-777');
    expect(url).toContain('&entry.333444=APT-555');
    expect(url).toContain('&entry.555666=01234567890');
    expect(url).not.toContain('/evu5SnvQzaus'); // should not append default form ID to full URL
  });

  it('handles custom external URL without query string using ? separator', () => {
    const url = buildPersonalizedAssessmentUrl({
      appointmentId: 'APT-999',
      patientId: 'PAT-888',
      patientName: 'Ali',
      baseFormUrl: 'https://forms.nutrishift.com/custom-form',
    });

    expect(url).toContain('https://forms.nutrishift.com/custom-form?');
    expect(url).toContain('code=PAT-888');
    expect(url).toContain('appointment=APT-999');
  });

  it('builds live 72-Hour Food Recall Google Form prefilled URL matching seed catalog config', () => {
    const liveGoogleFormBase =
      'https://docs.google.com/forms/d/e/1FAIpQLSdtLkQHqwsoDzsrWTx7SzO-R3wCzPOPcVvlJfdZF7kUAfY9MA/viewform';
    const url = buildPersonalizedAssessmentUrl({
      appointmentId: 'APT-2026-999',
      patientId: 'NS-10492',
      patientName: 'محمود الشريف',
      patientPhone: '01012345678',
      formId: 'nutrishift-food-recall-72h',
      baseFormUrl: liveGoogleFormBase,
      urlParamsMapping: {
        nameKey: 'entry.1c90b87f',
        phoneKey: 'entry.33728e0c',
        codeKey: 'entry.25e2f1d5',
        appointmentKey: 'entry.133b97fc',
      },
    });

    expect(url.startsWith(liveGoogleFormBase)).toBe(true);
    expect(url).toContain('entry.25e2f1d5=NS-10492');
    expect(url).toContain('entry.33728e0c=01012345678');
    expect(url).toContain('entry.133b97fc=APT-2026-999');
    expect(url).toContain('entry.1c90b87f=%D9%85%D8%AD%D9%85%D9%88%D8%AF+%D8%A7%D9%84%D8%B4%D8%B1%D9%8A%D9%81');
  });

  it('automatically resolves Google Form URL and prefill keys for nutrishift-food-recall-72h from catalog', () => {
    const url = buildPersonalizedAssessmentUrl({
      appointmentId: 'HLC-APP-2026-00072',
      patientId: 'PAT-2026-00001',
      patientName: 'سملى سيد',
      patientPhone: '+201012866559',
      formId: 'nutrishift-food-recall-72h',
    });

    expect(url).toContain('https://docs.google.com/forms/d/e/1FAIpQLSdtLkQHqwsoDzsrWTx7SzO-R3wCzPOPcVvlJfdZF7kUAfY9MA/viewform');
    expect(url).toContain('entry.635630037=PAT-2026-00001');
    expect(url).toContain('appointment=HLC-APP-2026-00072');
    expect(url).toContain('entry.863145484=%2B201012866559');
    expect(url).not.toContain('forms.fillout.com');
  });

  it('automatically resolves symptoms Fillout URL from catalog (aevNFNY2Gcus)', () => {
    const url = buildPersonalizedAssessmentUrl({
      appointmentId: 'HLC-APP-2026-00072',
      patientId: 'PAT-2026-00001',
      patientName: 'سملى سيد',
      patientPhone: '+201012866559',
      formId: 'aevNFNY2Gcus',
    });

    expect(url).toContain('https://forms.fillout.com/t/aevNFNY2Gcus');
    expect(url).toContain('code=PAT-2026-00001');
    expect(url).toContain('appointment=HLC-APP-2026-00072');
  });

  it('resolves legacy 3-symptoms-complain-form alias to aevNFNY2Gcus', () => {
    const url = buildPersonalizedAssessmentUrl({
      appointmentId: 'HLC-APP-2026-00072',
      patientId: 'PAT-2026-00001',
      patientName: 'سملى سيد',
      patientPhone: '+201012866559',
      formId: '3-symptoms-complain-form',
    });

    expect(url).toContain('https://forms.fillout.com/t/aevNFNY2Gcus');
    expect(url).toContain('code=PAT-2026-00001');
    expect(url).toContain('appointment=HLC-APP-2026-00072');
  });

  it('appends configured vitals and non-synthetic email from formSchema bindings', () => {
    const url = buildPersonalizedAssessmentUrl({
      appointmentId: 'APT-500',
      patientId: 'PAT-500',
      patientName: 'هدى علي',
      patientPhone: '01012345678',
      patientEmail: 'hoda@example.com',
      vitals: {
        weightKg: 78.5,
        heightCm: 165,
        age: 31,
        gender: 'Female',
      },
      formId: 'evu5SnvQzaus',
    });

    const parsed = new URL(url);
    expect(parsed.searchParams.get('weight')).toBe('78.5');
    expect(parsed.searchParams.get('height')).toBe('165');
    expect(parsed.searchParams.get('age')).toBe('31');
    expect(parsed.searchParams.get('gender')).toBe('Female');
    expect(parsed.searchParams.get('email')).toBe('hoda@example.com');
  });

  it('reads custom vital/entry keys dynamically from provided formSchema without hardcoded keys', () => {
    const url = buildPersonalizedAssessmentUrl({
      appointmentId: 'APT-600',
      patientId: 'PAT-600',
      patientName: 'زياد طارق',
      vitals: { bpSystolic: 120, rbs: 105 },
      baseFormUrl: 'https://docs.google.com/forms/d/e/custom/viewform',
      formSchema: {
        sections: [
          {
            id: 'vitals',
            titleAr: 'الحيوية',
            titleEn: 'Vitals',
            fields: [
              { id: 'sys', labelAr: 'الضغط', labelEn: 'BP', type: 'number', required: false, prefillSource: 'bpSystolic', urlParamKey: 'entry.9001' },
            ],
          },
        ],
        prefillBindings: [{ source: 'rbs', urlParamKey: 'entry.9002' }],
      },
    });

    const parsed = new URL(url);
    expect(parsed.searchParams.get('entry.9001')).toBe('120');
    expect(parsed.searchParams.get('entry.9002')).toBe('105');
  });

  it('maps real email entry ID on nutrishift-food-recall-72h and omits synthetic email and unmapped vitals', () => {
    const withRealEmail = buildPersonalizedAssessmentUrl({
      appointmentId: 'APT-501',
      patientId: 'PAT-501',
      patientName: 'أحمد حسن',
      patientPhone: '01011112222',
      patientEmail: 'ahmed@example.com',
      vitals: { weightKg: 90, heightCm: 180 },
      formId: 'nutrishift-food-recall-72h',
    });

    const parsed = new URL(withRealEmail);
    expect(parsed.searchParams.get('entry.923817827')).toBe('ahmed@example.com');
    expect(parsed.searchParams.has('weight')).toBe(false);
    expect(parsed.searchParams.has('height')).toBe(false);

    const withSyntheticEmail = buildPersonalizedAssessmentUrl({
      appointmentId: 'APT-502',
      patientId: 'PAT-502',
      patientName: 'أحمد حسن',
      patientPhone: '01011112222',
      patientEmail: '201011112222@portal.nutri-shift.com',
      formId: 'nutrishift-food-recall-72h',
    });

    const parsedSynth = new URL(withSyntheticEmail);
    expect(parsedSynth.searchParams.has('entry.923817827')).toBe(false);
  });

  it('appends ?modality= and declaratively omits omitUrlKeys for physical-clinic', () => {
    const clinicUrl = buildPersonalizedAssessmentUrl({
      appointmentId: 'APT-700',
      patientId: 'PAT-700',
      patientName: 'هدى محمود',
      patientPhone: '01099988877',
      patientEmail: 'hoda@example.com',
      modality: 'physical-clinic',
      vitals: {
        weightKg: 78.5,
        heightCm: 165,
        bmi: 28.8,
        age: 31,
        gender: 'Female',
      },
      formId: 'evu5SnvQzaus',
    });

    const parsedClinic = new URL(clinicUrl);
    expect(parsedClinic.searchParams.get('modality')).toBe('physical-clinic');
    expect(parsedClinic.searchParams.has('weight')).toBe(false);
    expect(parsedClinic.searchParams.has('height')).toBe(false);
    expect(parsedClinic.searchParams.has('bmi')).toBe(false);
    expect(parsedClinic.searchParams.get('age')).toBe('31');
    expect(parsedClinic.searchParams.get('gender')).toBe('Female');

    const onlineUrl = buildPersonalizedAssessmentUrl({
      appointmentId: 'APT-701',
      patientId: 'PAT-701',
      patientName: 'هدى محمود',
      modality: 'online-care',
      vitals: { weightKg: 78.5, heightCm: 165 },
      formId: 'evu5SnvQzaus',
    });
    const parsedOnline = new URL(onlineUrl);
    expect(parsedOnline.searchParams.get('modality')).toBe('online-care');
    expect(parsedOnline.searchParams.get('weight')).toBe('78.5');
    expect(parsedOnline.searchParams.get('height')).toBe('165');
  });

  it('fails loud with explicit error when unknown formId and no baseFormUrl are provided', () => {
    expect(() =>
      buildPersonalizedAssessmentUrl({
        appointmentId: 'APT-1',
        patientId: 'PAT-1',
        patientName: 'Test',
        formId: 'unknown-form-id',
      })
    ).toThrowError(/Cannot build assessment URL: unknown formId "unknown-form-id"/);
  });
});
