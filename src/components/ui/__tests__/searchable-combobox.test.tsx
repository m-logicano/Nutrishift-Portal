import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, it, expect, vi } from 'vitest';

vi.mock('server-only', () => ({}));
vi.mock('@/lib/i18n/LocaleContext', () => ({
  useSafeLocale: () => ({ t: {}, locale: 'ar' }),
}));
vi.mock('@/actions/admin', () => ({
  collectAppointmentPaymentAction: vi.fn(),
}));

import {
  SearchableCombobox,
  filterComboboxOptions,
  hasExactComboboxMatch,
  normalizeComboboxSearch,
} from '@/components/ui/searchable-combobox';
import {
  getInsurancePayorOptions,
  getInsurancePlanOptions,
  findInsurancePayor,
} from '@/lib/insurance/system-insurances';
import { getFormFieldsCopy } from '@/copy/forms';
import { FinancialPaymentControl } from '@/components/admin/FinancialPaymentControl';
import { calculateAppointmentFinancials } from '@/modules/billing/financial-calculator';

const arInsuranceCopy = getFormFieldsCopy('ar').insurance;

describe('SearchableCombobox & Insurance Options', () => {
  it('normalizes Arabic letters, diacritics, and casing for search matching', () => {
    expect(normalizeComboboxSearch('أكسا للتأمين (AXA)')).toBe('اكسا للتامين (axa)');
    expect(normalizeComboboxSearch('مِصر للرعاية الصحية')).toBe('مصر للرعايه الصحيه');
    expect(normalizeComboboxSearch('الهيئة العامة')).toBe('الهيئه العامه');
    expect(normalizeComboboxSearch('مصطفى')).toBe('مصطفي');
  });

  it('filters canonical insurance payors by Arabic normalized text, English name, code, and type', () => {
    const options = getInsurancePayorOptions(
      arInsuranceCopy.typeBadges,
      arInsuranceCopy.plansCount
    );

    expect(filterComboboxOptions(options, '')).toHaveLength(options.length);
    expect(filterComboboxOptions(options, 'اكسا').some((o) => o.value.includes('AXA'))).toBe(true);
    expect(filterComboboxOptions(options, 'globemed').some((o) => o.value.includes('GlobeMed'))).toBe(true);
    expect(filterComboboxOptions(options, 'INS-BUPA').some((o) => o.value.includes('Bupa'))).toBe(true);
    expect(filterComboboxOptions(options, 'نقابة').length).toBeGreaterThanOrEqual(4);
    expect(filterComboboxOptions(options, 'NON_EXISTENT_XYZ')).toHaveLength(0);
  });

  it('returns connected plans strictly for the selected canonical payor', () => {
    const axa = findInsurancePayor('أكسا للتأمين (AXA)');
    expect(axa).toBeDefined();

    const plans = getInsurancePlanOptions(axa!.name);
    expect(plans.length).toBe(axa!.plans.length);
    expect(plans[0].value).toBe(axa!.plans[0].name);
    expect(getInsurancePlanOptions('Unregistered Random Company')).toEqual([]);
  });

  it('renders SearchableCombobox trigger with selected label, combobox role, and clear button', () => {
    const options = getInsurancePayorOptions(
      arInsuranceCopy.typeBadges,
      arInsuranceCopy.plansCount
    );
    const selected = options[0].value;

    const html = renderToStaticMarkup(
      <SearchableCombobox
        options={options}
        value={selected}
        onValueChange={() => undefined}
        placeholder={arInsuranceCopy.companyPlaceholder}
        clearLabel={arInsuranceCopy.clearLabel}
      />
    );

    expect(html).toContain('role="combobox"');
    expect(html).toContain('aria-haspopup="listbox"');
    expect(html).toContain(selected);
    expect(html).toContain(arInsuranceCopy.clearLabel);
  });

  it('renders canonical comboboxes (no datalist) in FinancialPaymentControl insurance mode', () => {
    const creationHtml = renderToStaticMarkup(
      <FinancialPaymentControl
        mode="creation"
        serviceFeeGross={500}
        initialSnapshot={{
          paymentStatus: 'Insurance',
          paymentMode: 'Insurance',
          insuranceCompany: 'أكسا للتأمين (AXA)',
          insurancePlan: 'Class A (Gold - ذهبية)',
        }}
      />
    );

    expect(creationHtml).not.toContain('<datalist');
    expect(creationHtml).toContain('role="combobox"');
    expect(creationHtml).toContain('أكسا للتأمين (AXA)');
    expect(creationHtml).toContain('Class A (Gold - ذهبية)');

    const collectionHtml = renderToStaticMarkup(
      <FinancialPaymentControl
        mode="collection"
        serviceFeeGross={500}
        appointmentId="APT-1"
        patientId="PAT-1"
        initialSnapshot={{
          paymentStatus: 'Insurance',
          paymentMode: 'Insurance',
          insuranceCompany: 'أكسا للتأمين (AXA)',
          insurancePlan: 'Class A (Gold - ذهبية)',
        }}
      />
    );

    expect(collectionHtml).not.toContain('<datalist');
    expect(collectionHtml).toContain('role="combobox"');
    expect(collectionHtml).toContain('أكسا للتأمين (AXA)');
    expect(collectionHtml).toContain('Class A (Gold - ذهبية)');
  });

  it('preserves insurancePlan in calculateAppointmentFinancials snapshot', () => {
    const snapshot = calculateAppointmentFinancials({
      serviceFeeGross: 500,
      discountType: 'none',
      discountValue: 0,
      paidAmount: 100,
      paymentMode: 'Insurance',
      insuranceCompany: 'أكسا للتأمين (AXA)',
      insurancePlan: 'Class A (Gold - ذهبية)',
      insurancePolicyNo: 'AXA-99201',
      copayAmount: 100,
    });

    expect(snapshot.paymentStatus).toBe('Insurance');
    expect(snapshot.insuranceCompany).toBe('أكسا للتأمين (AXA)');
    expect(snapshot.insurancePlan).toBe('Class A (Gold - ذهبية)');
    expect(snapshot.insurancePolicyNo).toBe('AXA-99201');
  });

  it('checks exact normalized matches across value, label, and bilingual keywords and renders displayValueFallback', () => {
    const options = [
      {
        value: 'مهندس برمجيات',
        label: 'مهندس برمجيات',
        keywords: ['مهندس برمجيات', 'Software Engineer'],
      },
    ];

    expect(normalizeComboboxSearch('أخصـائي تغذية')).toBe('اخصائي تغذيه');
    expect(hasExactComboboxMatch(options, 'software engineer')).toBe(true);
    expect(hasExactComboboxMatch(options, 'مهندس برمجيّات')).toBe(true);
    expect(hasExactComboboxMatch(options, 'مهندس ذكاء اصطناعي')).toBe(false);

    const html = renderToStaticMarkup(
      <SearchableCombobox
        options={[]}
        value="طبيب باطنة"
        displayValueFallback="طبيب باطنة"
        onValueChange={() => undefined}
        onCreateOption={() => undefined}
      />
    );

    expect(html).toContain('role="combobox"');
    expect(html).toContain('طبيب باطنة');
  });
});
