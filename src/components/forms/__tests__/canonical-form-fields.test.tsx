import { describe, it, expect, vi } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  PhoneNumberField,
  LocationCascadeFields,
  GenderSelectorField,
  normalizeLocationSearch,
} from '../index';

describe('Canonical Reusable Form Field Components', () => {
  describe('PhoneNumberField', () => {
    it('renders Egyptian carrier badge and inline validation error', () => {
      const html = renderToStaticMarkup(
        <PhoneNumberField
          id="test-mobile"
          value="201012345678"
          countryCode="eg"
          onChange={vi.fn()}
          error="رقم الهاتف غير صحيح"
          required
          locale="ar"
        />
      );

      expect(html).toContain('id="test-mobile"');
      expect(html).toContain('فودافون (Vodafone)');
      expect(html).toContain('role="alert"');
      expect(html).toContain('رقم الهاتف غير صحيح');
    });
  });

  describe('LocationCascadeFields', () => {
    it('renders curated Egyptian governorates and searchable city combobox when governorate is selected', () => {
      const html = renderToStaticMarkup(
        <LocationCascadeFields
          idPrefix="patient"
          countryCode="EG"
          governorate="القاهرة"
          city="مدينة نصر"
          onChange={vi.fn()}
          locale="ar"
        />
      );

      expect(html).toContain('id="patient-country"');
      expect(html).toContain('id="patient-governorate"');
      expect(html).toContain('القاهرة');
      expect(html).toContain('الجيزة');
      expect(html).toContain('الإسكندرية');
      expect(html).toContain('id="patient-city"');
      expect(html).toContain('role="combobox"');
    });

    it('renders curated Saudi regions when SA is selected', () => {
      const html = renderToStaticMarkup(
        <LocationCascadeFields
          idPrefix="sa-loc"
          countryCode="SA"
          governorate=""
          city=""
          onChange={vi.fn()}
          locale="ar"
        />
      );

      expect(html).toContain('منطقة الرياض');
      expect(html).toContain('منطقة مكة المكرمة');
    });

    it('normalizes Arabic alef, ta marbuta, and ya variants for city search', () => {
      expect(normalizeLocationSearch('الإسكندرية')).toBe('الاسكندريه');
      expect(normalizeLocationSearch('المعادى')).toBe('المعادي');
    });
  });

  describe('GenderSelectorField', () => {
    it('renders accessible radio group with checked state', () => {
      const html = renderToStaticMarkup(
        <GenderSelectorField
          id="patient-gender"
          value="Female"
          onChange={vi.fn()}
          locale="ar"
        />
      );

      expect(html).toContain('role="radiogroup"');
      expect(html).toContain('aria-checked="true"');
      expect(html).toContain('أنثى');
      expect(html).toContain('ذكر');
    });
  });
});
