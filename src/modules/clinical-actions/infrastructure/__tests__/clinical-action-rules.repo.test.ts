import { describe, it, expect, vi, beforeEach } from 'vitest';
import { MariaDbClinicalActionRulesRepository } from '../clinical-action-rules.repo';
import * as poolModule from '@/server/db/pool';

vi.mock('@/server/db/pool', () => ({
  getMariaDbPool: vi.fn(),
  assertMariaDbOrTest: vi.fn(),
  executeQuery: vi.fn(),
  isVitestRuntime: vi.fn().mockReturnValue(true),
}));

describe('MariaDbClinicalActionRulesRepository', () => {
  let repo: MariaDbClinicalActionRulesRepository;

  beforeEach(() => {
    vi.clearAllMocks();
    repo = new MariaDbClinicalActionRulesRepository();
  });

  it('lists rules ordered by priority', async () => {
    const mockRows = [
      {
        id: 'rule-early-hunger-volumetric',
        rule_name: 'Early Hunger Volumetric',
        category: 'eating_behavior',
        target_condition_code: 'EARLY_HUNGER',
        condition_logic_json: JSON.stringify([{ field: 'eatingBehavior.earlyHunger', operator: 'eq', value: 'yes' }]),
        action_type: 'dietary_protocol',
        action_title_ar: 'بروتوكول الشبع الحجمي',
        action_title_en: 'Volumetric Protocol',
        action_description_ar: 'وصف البروتوكول',
        action_description_en: 'Protocol description',
        dietary_tags_json: JSON.stringify(['volumetric', 'high-fiber']),
        severity: 'important',
        priority: 10,
        is_active: 1,
        updated_by: 'system',
        created_at: '2026-11-18 12:00:00',
        updated_at: '2026-11-18 12:00:00',
      },
    ];

    vi.mocked(poolModule.getMariaDbPool).mockReturnValueOnce(
      {} as unknown as ReturnType<typeof poolModule.getMariaDbPool>
    );
    vi.mocked(poolModule.executeQuery).mockResolvedValueOnce(mockRows as never);

    const rules = await repo.listAll();
    expect(rules).toHaveLength(1);
    expect(rules[0].id).toBe('rule-early-hunger-volumetric');
    expect(rules[0].conditionLogic[0].field).toBe('eatingBehavior.earlyHunger');
    expect(rules[0].dietaryTags).toContain('volumetric');
    expect(rules[0].isActive).toBe(true);
  });

  it('upserts a new clinical action rule', async () => {
    vi.mocked(poolModule.getMariaDbPool).mockReturnValue(
      {} as unknown as ReturnType<typeof poolModule.getMariaDbPool>
    );
    vi.mocked(poolModule.executeQuery)
      .mockResolvedValueOnce({ affectedRows: 1 } as never) // insert query
      .mockResolvedValueOnce([
        {
          id: 'rule-ibs-10',
          rule_name: 'IBS Low FODMAP',
          category: 'medical_condition',
          target_condition_code: 'IBS',
          condition_logic_json: JSON.stringify([{ field: 'clinicalConditionTags', operator: 'contains', value: 'IBS' }]),
          action_type: 'dietary_protocol',
          action_title_ar: 'فودماب',
          action_title_en: 'Low FODMAP',
          action_description_ar: 'وصف',
          action_description_en: 'Desc',
          dietary_tags_json: JSON.stringify(['low-fodmap']),
          severity: 'important',
          priority: 30,
          is_active: 1,
          updated_by: 'admin',
          created_at: '2026-11-18 12:00:00',
          updated_at: '2026-11-18 12:00:00',
        },
      ] as never); // findById query

    const created = await repo.upsert(
      {
        id: 'rule-ibs-10',
        ruleName: 'IBS Low FODMAP',
        category: 'medical_condition',
        targetConditionCode: 'IBS',
        conditionLogic: [{ field: 'clinicalConditionTags', operator: 'contains', value: 'IBS' }],
        actionType: 'dietary_protocol',
        actionTitleAr: 'فودماب',
        actionTitleEn: 'Low FODMAP',
        actionDescriptionAr: 'وصف تفصيلي للبروتوكول',
        actionDescriptionEn: 'Detailed description',
        dietaryTags: ['low-fodmap'],
        severity: 'important',
        priority: 30,
        isActive: true,
      },
      'admin'
    );

    expect(created.id).toBe('rule-ibs-10');
    expect(created.targetConditionCode).toBe('IBS');
  });

  it('deletes a rule by ID', async () => {
    vi.mocked(poolModule.getMariaDbPool).mockReturnValue(
      {} as unknown as ReturnType<typeof poolModule.getMariaDbPool>
    );
    vi.mocked(poolModule.executeQuery).mockResolvedValueOnce({ affectedRows: 1 } as never);

    const deleted = await repo.delete('rule-ibs-10');
    expect(deleted).toBe(true);
  });
});
