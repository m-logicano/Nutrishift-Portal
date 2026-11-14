import { describe, it, expect } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { ServiceBadge } from '@/components/ui/service-badge';

describe('ServiceBadge Component Tests (US2 - T008, T009)', () => {
  it('renders emerald badge with dot for new_visit in Arabic', () => {
    const html = renderToStaticMarkup(
      <ServiceBadge serviceCode="new_visit" locale="ar" showDot={true} />
    );
    expect(html).toContain('كشف تغذية');
    expect(html).toContain('bg-emerald-50');
    expect(html).toContain('text-emerald-800');
    expect(html).toContain('border-emerald-300');
    expect(html).toContain('bg-emerald-500'); // dot
  });

  it('renders sky badge with dot for 1st_revisit in English', () => {
    const html = renderToStaticMarkup(
      <ServiceBadge serviceCode="1st_revisit" locale="en" showDot={true} />
    );
    expect(html).toContain('Nutrition Follow-up 1');
    expect(html).toContain('bg-sky-50');
    expect(html).toContain('text-sky-800');
    expect(html).toContain('bg-sky-500');
  });

  it('renders indigo badge for 2nd_revisit', () => {
    const html = renderToStaticMarkup(
      <ServiceBadge serviceCode="2nd_revisit" locale="ar" showDot={true} />
    );
    expect(html).toContain('متابعة تغذية ثانية');
    expect(html).toContain('bg-indigo-50');
    expect(html).toContain('text-indigo-800');
    expect(html).toContain('bg-indigo-500');
  });

  it('renders purple badge for package session with icon', () => {
    const html = renderToStaticMarkup(
      <ServiceBadge serviceCode="prod_VGuLP2wWqCwfU4" locale="ar" showIcon={true} />
    );
    expect(html).toContain('باقة VIP للمتابعة الشاملة');
    expect(html).toContain('bg-purple-50');
    expect(html).toContain('text-purple-800');
    expect(html).toContain('<svg'); // icon rendered
  });

  it('renders clean fallback for unmapped custom service code', () => {
    const html = renderToStaticMarkup(
      <ServiceBadge serviceCode="custom_laser_session" locale="en" />
    );
    expect(html).toContain('Custom Laser Session');
    expect(html).toContain('bg-zinc-100');
  });
});
