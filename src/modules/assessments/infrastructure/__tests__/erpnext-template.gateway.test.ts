import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ErpNextAssessmentTemplateGateway } from '../erpnext-template.gateway';
import { erpnext } from '@/lib/erpnext/client';

vi.mock('@/lib/erpnext/client', () => ({
  erpnext: {
    get: vi.fn(),
  },
}));

describe('ErpNextAssessmentTemplateGateway', () => {
  let gateway: ErpNextAssessmentTemplateGateway;

  beforeEach(() => {
    vi.clearAllMocks();
    gateway = new ErpNextAssessmentTemplateGateway();
  });

  it('lists assessment templates from ERPNext', async () => {
    vi.mocked(erpnext.get).mockResolvedValueOnce({
      data: [
        { name: 'TPL-001', template_name: 'Initial Nutrition Assessment' },
        { name: 'TPL-002', template_name: 'Follow-up Assessment' },
      ],
    } as unknown as { data: Array<{ name: string; template_name?: string; description?: string }> });

    const templates = await gateway.listTemplates();
    expect(templates).toHaveLength(2);
    expect(templates[0].templateName).toBe('Initial Nutrition Assessment');
    expect(erpnext.get).toHaveBeenCalledWith(
      expect.stringContaining('/api/resource/Patient Assessment Template'),
      expect.anything()
    );
  });

  it('converts patient_assessment_sheet child rows into an InternalFormSchemaDefinition grouped by parameter_group', async () => {
    vi.mocked(erpnext.get).mockResolvedValueOnce({
      data: {
        name: 'TPL-001',
        template_name: 'Initial Nutrition Assessment',
        patient_assessment_sheet: [
          {
            parameter: 'Body Weight',
            parameter_group: 'Vitals',
            minimum_value: 30,
            maximum_value: 250,
            mandatory: 1,
          },
          {
            parameter: 'Height',
            parameter_group: 'Vitals',
            minimum_value: 100,
            maximum_value: 220,
            mandatory: 1,
          },
          {
            parameter: 'Hunger Scale',
            parameter_group: 'Habits',
            minimum_value: 1,
            maximum_value: 10,
            mandatory: 0,
          },
        ],
      },
    } as unknown as {
      data: {
        name: string;
        template_name: string;
        patient_assessment_sheet: Array<{
          parameter: string;
          parameter_group: string;
          minimum_value: number;
          maximum_value: number;
          mandatory: number;
        }>;
      };
    });

    const schema = await gateway.getTemplateSchema('TPL-001');

    expect(schema.sections).toHaveLength(2);
    expect(schema.sections[0].titleEn).toBe('Vitals');
    expect(schema.sections[0].fields).toHaveLength(2);
    expect(schema.sections[0].fields[0].erpnextParameter).toBe('Body Weight');
    expect(schema.sections[0].fields[0].type).toBe('number');
    expect(schema.sections[0].fields[0].required).toBe(true);

    expect(schema.sections[1].titleEn).toBe('Habits');
    expect(schema.sections[1].fields[0].type).toBe('scale');
    expect(schema.sections[1].fields[0].min).toBe(1);
    expect(schema.sections[1].fields[0].max).toBe(10);
  });
});
