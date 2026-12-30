'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useLocale } from '@/lib/i18n/LocaleContext';
import { buildWhatsAppUrl, resolveClinicWhatsapp } from '@/lib/whatsapp/url-builder';
import {
  renderPortalInboundTemplate,
  type SerializedPortalTemplatesMap,
} from '@/lib/templates/render-client';

export interface FooterProps {
  onTabChange?: (tabId: string) => void;
  currentLang?: string;
  clinicWhatsapp?: string;
  clinicPhone?: string;
  clinicEmail?: string;
  portalTemplates?: SerializedPortalTemplatesMap;
}

export function Footer({
  onTabChange,
  currentLang: propCurrentLang,
  clinicWhatsapp,
  clinicEmail,
  portalTemplates,
}: FooterProps) {
  const router = useRouter();
  const { locale, t } = useLocale();
  const currentLang = propCurrentLang || locale;
  const isEn = currentLang === 'en';
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [subscribed, setSubscribed] = useState(false);

  const activeWhatsapp = resolveClinicWhatsapp(clinicWhatsapp);
  const supportMessage =
    renderPortalInboundTemplate(portalTemplates, 'portal.support_wa', isEn ? 'en' : 'ar') ??
    t.contactTab.waContactMsg;
  const footerWaUrl = buildWhatsAppUrl(activeWhatsapp, supportMessage) || `https://wa.me/${activeWhatsapp}`;
  const displayEmail = clinicEmail || 'info@nutrishift.com';

  const handleTabClick = (tabId: string) => {
    if (onTabChange) {
      onTabChange(tabId);
    } else {
      router.push(`/#tab-${tabId}`);
    }
  };

  const handleNewsletterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (newsletterEmail) {
      setSubscribed(true);
    }
  };

  const currentYear = new Date().getFullYear();

  return (
    <footer id="gh-footer" className="gh-ns-footer">
      <div className="gh-ns-footer-inner">
        {/* Top Grid: Brand, Navigation, Direct Contact & Newsletter */}
        <div className="gh-ns-footer-grid">
          
          {/* Column 1: Brand Info & Mission */}
          <div className="gh-ns-footer-col brand-col">
            <button
              type="button"
              className="gh-ns-footer-brand"
              onClick={() => handleTabClick('hub')}
              style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', textAlign: 'inherit' }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- Static brand logo with client-side onError fallback */}
              <img
                src="/assets/images/logo_Nutri-General_smooth_lines.jpg"
                alt="Nutri-Shift"
                className="footer-logo"
                onError={(e) => {
                  (e.target as HTMLImageElement).src = 'https://placehold.co/100x100/1C3B2B/C59B48?text=NS';
                }}
              />
              <div className="footer-brand-text">
                <span className="footer-brand-title" data-ns-i18n="brand_title">نيوتري شيفت</span>
                <span className="footer-brand-tagline" data-ns-i18n="brand_tagline">{t.sidebar.brandTagline}</span>
              </div>
            </button>
            <p className="footer-bio" data-ns-i18n="footer_bio">
              {isEn
                ? 'Clinical Nutrition and Metabolic Rebalancing Clinic. Applying evidence-based medical protocols to treat obesity roots and insulin resistance.'
                : 'عيادة التغذية العلاجية وإعادة التوازن الأيضي والهرموني. نتبنى أحدث بروتوكولات الطب القائم على الدليل لعلاج جذور السمنة ومقاومة الإنسولين واعتلالات التمثيل الغذائي.'}
            </p>
            <div className="footer-trust-badge">
              <span className="trust-icon">🌿</span>
              <span className="trust-text" data-ns-i18n="footer_trust">
                {isEn ? 'Holistic Clinical Diagnosis • Continuous 1-on-1 Follow-up' : 'تشخيص سريري متكامل • متابعة فردية مستمرة'}
              </span>
            </div>
          </div>

          {/* Column 2: Portal Quick Navigation */}
          <div className="gh-ns-footer-col nav-col">
            <h4 className="footer-col-title" data-ns-i18n="footer_col_sections">
              {isEn ? 'Portal Sections' : 'أقسام البوابة'}
            </h4>
            <ul className="footer-nav-list">
              <li>
                <button type="button" onClick={() => handleTabClick('hub')} className="footer-link-btn">
                  <span className="nav-bullet">📊</span>
                  <span data-ns-i18n="nav_hub">{t.sidebar.hub}</span>
                </button>
              </li>
              <li>
                <button type="button" onClick={() => handleTabClick('profile')} className="footer-link-btn">
                  <span className="nav-bullet">📁</span>
                  <span data-ns-i18n="nav_profile">{t.sidebar.profile}</span>
                </button>
              </li>
              <li>
                <button type="button" onClick={() => handleTabClick('packages')} className="footer-link-btn">
                  <span className="nav-bullet">🩺</span>
                  <span data-ns-i18n="nav_packages">{t.sidebar.packages}</span>
                </button>
              </li>
              <li>
                <button type="button" onClick={() => handleTabClick('products')} className="footer-link-btn">
                  <span className="nav-bullet">📚</span>
                  <span data-ns-i18n="nav_products">{t.sidebar.products}</span>
                </button>
              </li>
              <li>
                <button type="button" onClick={() => handleTabClick('topics')} className="footer-link-btn">
                  <span className="nav-bullet">📖</span>
                  <span data-ns-i18n="nav_topics">{t.sidebar.topics}</span>
                </button>
              </li>
              <li>
                <button type="button" onClick={() => handleTabClick('contact')} className="footer-link-btn">
                  <span className="nav-bullet">🎧</span>
                  <span data-ns-i18n="nav_contact">{t.sidebar.contact}</span>
                </button>
              </li>
            </ul>
          </div>

          {/* Column 3: Clinical Support & Direct Channels */}
          <div className="gh-ns-footer-col contact-col">
            <h4 className="footer-col-title" data-ns-i18n="footer_col_contact">
              {t.contactTab.title}
            </h4>
            <ul className="footer-contact-list">
              <li>
                <a href={footerWaUrl} target="_blank" rel="noopener noreferrer" className="contact-link wa">
                  <span className="contact-icon">🟢</span>
                  <div className="contact-details">
                    <span className="contact-label" data-ns-i18n="footer_whatsapp">{t.contactTab.waTitle}</span>
                    <span className="contact-val" dir="ltr">{activeWhatsapp}</span>
                  </div>
                </a>
              </li>
              <li>
                <a href="https://t.me/nutrishift_bot" target="_blank" rel="noopener noreferrer" className="contact-link tg">
                  <span className="contact-icon">✈️</span>
                  <div className="contact-details">
                    <span className="contact-label" data-ns-i18n="footer_phone">{t.contactTab.tgTitle}</span>
                    <span className="contact-val" dir="ltr">@nutrishift_bot</span>
                  </div>
                </a>
              </li>
              <li>
                <a href={`mailto:${displayEmail}`} className="contact-link mail">
                  <span className="contact-icon">✉️</span>
                  <div className="contact-details">
                    <span className="contact-label" data-ns-i18n="footer_email">{t.contactTab.mailTitle}</span>
                    <span className="contact-val" dir="ltr">{displayEmail}</span>
                  </div>
                </a>
              </li>
              <li className="hours-item">
                <span className="contact-icon">🕒</span>
                <div className="contact-details">
                  <span className="contact-label">{t.contactTab.hoursTitle}</span>
                  <span className="contact-val" data-ns-i18n="footer_hours">{t.contactTab.hoursDesc}</span>
                </div>
              </li>
            </ul>
          </div>

          {/* Column 4: Newsletter Subscription */}
          <div className="gh-ns-footer-col newsletter-col">
            <h4 className="footer-col-title" data-ns-i18n="footer_col_newsletter">
              {isEn ? 'Clinical Newsletter' : 'النشرة الطبية للمراجعين'}
            </h4>
            <p className="newsletter-desc" data-ns-i18n="footer_newsletter_desc">
              {isEn
                ? 'Join our community for the latest clinical articles, calculated recipes, and portal updates.'
                : 'انضم لمجتمع مراجعينا لتصلك أحدث المقالات الإكلينيكية، ووصفات التغذية المحسوبة، وإشعارات تحديثات بوابتك.'}
            </p>
            <form onSubmit={handleNewsletterSubmit} className="gh-newsletter-form">
              <div className="gh-newsletter-input-group">
                <input
                  type="email"
                  placeholder={isEn ? 'Your email address...' : 'بريدك الإلكتروني...'}
                  data-ns-i18n="footer_email_placeholder"
                  required
                  value={newsletterEmail}
                  onChange={(e) => setNewsletterEmail(e.target.value)}
                  className="gh-newsletter-input"
                />
                <button type="submit" className="gh-newsletter-btn" data-ns-i18n="footer_btn_subscribe">
                  {isEn ? 'Subscribe' : 'اشتراك'}
                </button>
              </div>
              {subscribed && (
                <div className="gh-newsletter-msg success" data-ns-i18n="footer_newsletter_success" style={{ display: 'block' }}>
                  {isEn ? '✓ Thank you for subscribing! Check your email to confirm.' : '✓ شكراً لانضمامك! تفقد بريدك لتأكيد الاشتراك.'}
                </div>
              )}
            </form>
          </div>

        </div>

        {/* Medical Disclaimer Banner */}
        <div className="gh-ns-footer-disclaimer">
          <div className="disclaimer-badge" data-ns-i18n="disclaimer_badge">
            {isEn ? 'Medical Disclaimer' : 'تنويه طبي'}
          </div>
          <p className="disclaimer-text" data-ns-i18n="disclaimer_text">
            {isEn
              ? 'Medical Disclaimer: All contents and plans in NutriShift Portal are for clinical nutrition and guidance purposes, and do not replace consulting a medical specialist.'
              : 'تنويه طبي: جميع المحتويات والخطط في بوابة نيوتري شيفت مخصصة لأغراض التغذية العلاجية والتوجيه الصحي، ولا تغني عن استشارة الطبيب المختص أو الفحوصات المخبرية الدورية.'}
          </p>
        </div>

        {/* Bottom Legal & Copyright Bar */}
        <div className="gh-ns-footer-bottom">
          <div className="footer-copyright" data-ns-i18n="footer_all_rights">
            {isEn
              ? `© ${currentYear} NutriShift Clinic. All rights reserved.`
              : `© ${currentYear} نيوتري شيفت. جميع الحقوق محفوظة.`}
          </div>
          <nav className="footer-legal-links" aria-label="روابط قانونية">
            <a href="https://nutri-shift.com/privacy" target="_blank" rel="noopener noreferrer" data-ns-i18n="footer_privacy">
              {isEn ? 'Privacy Policy' : 'سياسة الخصوصية'}
            </a>
            <span className="separator">•</span>
            <a href="https://nutri-shift.com/terms" target="_blank" rel="noopener noreferrer" data-ns-i18n="footer_terms">
              {isEn ? 'Terms of Use' : 'شروط الاستخدام'}
            </a>
            <span className="separator">•</span>
            <a href="https://nutri-shift.com/rights" target="_blank" rel="noopener noreferrer" data-ns-i18n="footer_rights">
              {isEn ? 'Patient Rights' : 'حقوق المراجع'}
            </a>
          </nav>
        </div>

      </div>
    </footer>
  );
}
