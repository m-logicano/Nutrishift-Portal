import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { PrimaryGoalSelectorField } from '../PrimaryGoalSelectorField';
import { PATIENT_GOALS_COPY } from '@/copy/patient-goals';

describe('PrimaryGoalSelectorField', () => {
  it('renders all 6 localized Arabic options', () => {
    const html = renderToStaticMarkup(
      <PrimaryGoalSelectorField value="weight_loss" onChange={vi.fn()} locale="ar" />
    );
    expect(html).toContain(PATIENT_GOALS_COPY.ar.options.weight_loss.label);
    expect(html).toContain(PATIENT_GOALS_COPY.ar.options.weight_gain.label);
    expect(html).toContain(PATIENT_GOALS_COPY.ar.options.maintenance.label);
    expect(html).toContain(PATIENT_GOALS_COPY.ar.options.chronic_disease_nutrition.label);
    expect(html).toContain(PATIENT_GOALS_COPY.ar.options.healthy_lifestyle.label);
    expect(html).toContain(PATIENT_GOALS_COPY.ar.options.other.label);
    expect(html).toContain('aria-checked="true"');
  });

  it('renders all 6 localized English options in select variant', () => {
    const html = renderToStaticMarkup(
      <PrimaryGoalSelectorField
        value="chronic_disease_nutrition"
        onChange={vi.fn()}
        locale="en"
        variant="select"
      />
    );
    expect(html).toContain(PATIENT_GOALS_COPY.en.options.weight_loss.label);
    expect(html).toContain(PATIENT_GOALS_COPY.en.options.weight_gain.label);
    expect(html).toContain(PATIENT_GOALS_COPY.en.options.maintenance.label);
    expect(html).toContain(PATIENT_GOALS_COPY.en.options.chronic_disease_nutrition.label);
    expect(html).toContain(PATIENT_GOALS_COPY.en.options.healthy_lifestyle.label);
    expect(html).toContain(PATIENT_GOALS_COPY.en.options.other.label);
  });
});
