import { describe, it, expect } from 'vitest';
import {
  resolveServiceCategory,
  resolveServicePresentation,
} from '@/modules/catalog/domain/service-presentation';

describe('Service Presentation Resolver & Color Coding', () => {
  describe('Canonical Category Resolution', () => {
    it('resolves new_visit and aliases to consultation', () => {
      expect(resolveServiceCategory('new_visit').category).toBe('consultation');
      expect(resolveServiceCategory('nutrition_consultation').category).toBe('consultation');
      expect(resolveServiceCategory('كشف تغذية').category).toBe('consultation');
      expect(resolveServiceCategory('كشف جديد').category).toBe('consultation');
    });

    it('resolves 1st_revisit and aliases to follow_up_1', () => {
      expect(resolveServiceCategory('1st_revisit').category).toBe('follow_up_1');
      expect(resolveServiceCategory('nutrition_followup_1').category).toBe('follow_up_1');
      expect(resolveServiceCategory('متابعة تغذية أولى').category).toBe('follow_up_1');
      expect(resolveServiceCategory('اعادة كشف ( اول مرة )').category).toBe('follow_up_1');
    });

    it('resolves 2nd_revisit and aliases to follow_up_2', () => {
      expect(resolveServiceCategory('2nd_revisit').category).toBe('follow_up_2');
      expect(resolveServiceCategory('nutrition_followup_2').category).toBe('follow_up_2');
      expect(resolveServiceCategory('متابعة تغذية ثانية').category).toBe('follow_up_2');
      expect(resolveServiceCategory('اعادة كشف ( ثاني مرة )').category).toBe('follow_up_2');
    });

    it('resolves diagnostic scans to inbody_scan', () => {
      expect(resolveServiceCategory('inbody_scan').category).toBe('inbody_scan');
      expect(resolveServiceCategory('SRV-INBODY-770').category).toBe('inbody_scan');
      expect(resolveServiceCategory('ecg').category).toBe('inbody_scan');
    });

    it('resolves packages to package category', () => {
      expect(resolveServiceCategory('prod_VGuLP2wWqCwfU4').category).toBe('package');
      expect(resolveServiceCategory('SRV-NUTRI-PLAN-VIP').category).toBe('package');
      expect(resolveServiceCategory('pkg-basic').category).toBe('package');
    });

    it('resolves telehealth to online category', () => {
      expect(resolveServiceCategory('online_nutrition_program').category).toBe('online');
      expect(resolveServiceCategory('telehealth').category).toBe('online');
    });
  });

  describe('Bilingual Localization & Display Name Resolution', () => {
    it('resolves new_visit to Arabic and English localized names', () => {
      const ar = resolveServicePresentation('new_visit', null, 'ar');
      expect(ar.name).toBe('كشف تغذية');
      expect(ar.category).toBe('consultation');
      expect(ar.badgeClass).toContain('emerald');
      expect(ar.dotClass).toContain('bg-emerald-500');

      const en = resolveServicePresentation('new_visit', null, 'en');
      expect(en.name).toBe('Nutrition Consultation');
      expect(en.category).toBe('consultation');
      expect(en.badgeClass).toContain('emerald');
    });

    it('resolves 1st_revisit to Arabic and English localized names with sky palette', () => {
      const ar = resolveServicePresentation('1st_revisit', null, 'ar');
      expect(ar.name).toBe('متابعة تغذية أولى');
      expect(ar.category).toBe('follow_up_1');
      expect(ar.badgeClass).toContain('sky');
      expect(ar.dotClass).toContain('bg-sky-500');

      const en = resolveServicePresentation('1st_revisit', null, 'en');
      expect(en.name).toBe('Nutrition Follow-up 1');
      expect(en.category).toBe('follow_up_1');
    });

    it('resolves 2nd_revisit to Arabic and English localized names with indigo palette', () => {
      const ar = resolveServicePresentation('2nd_revisit', null, 'ar');
      expect(ar.name).toBe('متابعة تغذية ثانية');
      expect(ar.category).toBe('follow_up_2');
      expect(ar.badgeClass).toContain('indigo');
      expect(ar.dotClass).toContain('bg-indigo-500');

      const en = resolveServicePresentation('2nd_revisit', null, 'en');
      expect(en.name).toBe('Nutrition Follow-up 2');
      expect(en.category).toBe('follow_up_2');
    });

    it('resolves packages to their official names with purple palette', () => {
      const res = resolveServicePresentation('prod_VGuLP2wWqCwfU4', null, 'ar');
      expect(res.name).toBe('باقة VIP للمتابعة الشاملة');
      expect(res.category).toBe('package');
      expect(res.badgeClass).toContain('purple');
      expect(res.dotClass).toContain('bg-purple-500');
    });

    it('falls back to fallback appointment type if billing item is absent or empty', () => {
      const res = resolveServicePresentation(null, '1st_revisit', 'ar');
      expect(res.name).toBe('متابعة تغذية أولى');
      expect(res.category).toBe('follow_up_1');
    });

    it('formats unmapped custom service codes cleanly instead of raw snake_case', () => {
      const res = resolveServicePresentation('custom_special_test', null, 'en');
      expect(res.name).toBe('Custom Special Test');
      expect(res.category).toBe('general');
      expect(res.badgeClass).toContain('zinc');
    });
  });
});
