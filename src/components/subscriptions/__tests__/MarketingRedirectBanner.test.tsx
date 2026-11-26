import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, it, expect } from 'vitest';
import { MarketingRedirectBanner } from '../MarketingRedirectBanner';
import { SUBSCRIPTION_CONFIG } from '@/config/subscriptions';

describe('MarketingRedirectBanner', () => {
  it('renders correctly in Arabic with high-contrast white title, nutri-shift.com URL, and UTM parameters', () => {
    const html = renderToStaticMarkup(<MarketingRedirectBanner locale="ar" />);

    expect(html).toContain('اكتشف برامج وباقات نوتري شفت المتكاملة');
    expect(html).toContain('!text-white');
    expect(html).toContain('color:#FFFFFF');
    expect(html).toContain('استعراض الباقات والأسعار على موقعنا');
    expect(html).toContain(SUBSCRIPTION_CONFIG.businessWebsiteUrl);
    expect(html).toContain('https://nutri-shift.com/packages');
    expect(html).toContain('utm_source=nutrishift_portal');
    expect(html).toContain('target="_blank"');
    expect(html).toContain('rel="noopener noreferrer"');
  });

  it('renders correctly in English', () => {
    const html = renderToStaticMarkup(<MarketingRedirectBanner locale="en" />);

    expect(html).toContain('Explore NutriShift Comprehensive Care Packages');
    expect(html).toContain('View Packages &amp; Pricing on Website');
  });
});
