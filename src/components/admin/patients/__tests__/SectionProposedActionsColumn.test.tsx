import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { SectionProposedActionsColumn } from '../SectionProposedActionsColumn';
import type { ProposedClinicalAction } from '@/modules/clinical-actions/domain/clinical-action.types';

describe('SectionProposedActionsColumn', () => {
  const sampleActions: ProposedClinicalAction[] = [
    {
      ruleId: 'rule-volumetric',
      ruleName: 'Volumetric Satiety Protocol',
      category: 'eating_behavior',
      actionType: 'dietary_protocol',
      titleAr: 'بروتوكول الشبع الحجمي',
      titleEn: 'Volumetric Satiety Protocol',
      descriptionAr: 'زيادة كثافة الأطعمة الحجمية قليلة السعرات لتعزيز امتلاء المعدة.',
      descriptionEn: 'Increase volume of low-calorie foods to promote fullness.',
      dietaryTags: ['volumetric', 'high-fiber'],
      severity: 'important',
      matchedCondition: 'EARLY_HUNGER',
      targetSection: 'eatingBehavior',
    },
    {
      ruleId: 'rule-allergy',
      ruleName: 'Allergen Exclusion',
      category: 'allergy',
      actionType: 'allergen_exclusion',
      titleAr: 'استبعاد تام لمسببات الحساسية',
      titleEn: 'Strict Allergen Exclusion',
      descriptionAr: 'استبعاد المكونات المسببة للحساسية فورا.',
      descriptionEn: 'Strictly eliminate identified allergens.',
      dietaryTags: ['allergen-free'],
      severity: 'critical',
      matchedCondition: 'ALLERGIES',
      targetSection: 'clinical',
    },
  ];

  it('renders active proposed action cards with title, description, badges, and dietary tags in Arabic default', () => {
    const html = renderToStaticMarkup(
      React.createElement(SectionProposedActionsColumn, {
        actions: sampleActions,
        locale: 'ar',
      })
    );

    expect(html).toContain('الإجراءات المقترحة');
    expect(html).toContain('2');
    expect(html).toContain('بروتوكول الشبع الحجمي');
    expect(html).toContain('زيادة كثافة الأطعمة الحجمية');
    expect(html).toContain('volumetric');
    expect(html).toContain('high-fiber');
    expect(html).toContain('EARLY_HUNGER');
    expect(html).toContain('هام');

    // Critical action
    expect(html).toContain('استبعاد تام لمسببات الحساسية');
    expect(html).toContain('حرج');
  });

  it('renders reassuring empty state when actions array is empty', () => {
    const html = renderToStaticMarkup(
      React.createElement(SectionProposedActionsColumn, {
        actions: [],
        locale: 'ar',
      })
    );

    expect(html).toContain('الإجراءات المقترحة');
    expect(html).toContain('0');
    expect(html).toContain('لا توجد إجراءات مطلوبة');
    expect(html).toContain('بيانات هذا القسم ضمن النطاق الطبيعي');
  });

  it('renders cleanly in English locale', () => {
    const html = renderToStaticMarkup(
      React.createElement(SectionProposedActionsColumn, {
        actions: [sampleActions[0]],
        locale: 'en',
      })
    );

    expect(html).toContain('Proposed Actions');
    expect(html).toContain('Volumetric Satiety Protocol');
    expect(html).toContain('Increase volume of low-calorie foods');
    expect(html).toContain('Important');
  });
});
