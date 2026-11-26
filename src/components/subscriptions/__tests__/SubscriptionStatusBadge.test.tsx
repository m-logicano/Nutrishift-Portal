import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, it, expect } from 'vitest';
import { SubscriptionStatusBadge } from '../SubscriptionStatusBadge';

describe('SubscriptionStatusBadge component', () => {
  it('renders VIP tier with gold badge styling in Arabic', () => {
    const html = renderToStaticMarkup(
      <SubscriptionStatusBadge tier="vip" locale="ar" />
    );

    expect(html).toContain('VIP ذهبي');
    expect(html).toContain('bg-amber-50/90');
  });

  it('renders Intensive tier with purple badge styling in English', () => {
    const html = renderToStaticMarkup(
      <SubscriptionStatusBadge tier="intensive" locale="en" />
    );

    expect(html).toContain('Intensive');
    expect(html).toContain('bg-purple-50');
  });

  it('renders Starter tier with emerald badge styling', () => {
    const html = renderToStaticMarkup(
      <SubscriptionStatusBadge tier="starter" locale="ar" />
    );

    expect(html).toContain('ستارتر');
    expect(html).toContain('bg-emerald-50');
  });

  it('renders basic Free tier by default', () => {
    const html = renderToStaticMarkup(
      <SubscriptionStatusBadge tier="free" locale="ar" />
    );

    expect(html).toContain('مجاني');
    expect(html).toContain('bg-slate-100');
  });

  it('renders pulsing warning indicator when subscription is expiring soon (<= 7 days)', () => {
    const html = renderToStaticMarkup(
      <SubscriptionStatusBadge
        tier="vip"
        status="expiring_soon"
        daysRemaining={4}
        isExpiringSoon={true}
        showWarningDot={true}
        locale="ar"
      />
    );

    expect(html).toContain('animate-ping');
    expect(html).toContain('bg-amber-500');
  });

  it('renders expired indicator when status is expired', () => {
    const html = renderToStaticMarkup(
      <SubscriptionStatusBadge
        tier="vip"
        status="expired"
        daysRemaining={-2}
        showWarningDot={true}
        locale="ar"
      />
    );

    expect(html).toContain('bg-rose-500');
  });
});
