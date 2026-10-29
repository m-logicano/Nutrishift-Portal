'use client';

import React, { useState } from 'react';

interface FooterProps {
  onTabChange: (tabId: string) => void;
  currentLang?: string;
}

export function Footer({ onTabChange, currentLang = 'sa' }: FooterProps) {
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [subscribed, setSubscribed] = useState(false);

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
              onClick={() => onTabChange('hub')}
              style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', textAlign: 'inherit' }}
            >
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
                <span className="footer-brand-tagline" data-ns-i18n="brand_tagline">بوابة المشتركين</span>
              </div>
            </button>
            <p className="footer-bio" data-ns-i18n="footer_bio">
              عيادة التغذية العلاجية وإعادة التوازن الأيضي والهرموني. نتبنى أحدث بروتوكولات الطب القائم على الدليل لعلاج جذور السمنة ومقاومة الإنسولين واعتلالات التمثيل الغذائي.
            </p>
            <div className="footer-trust-badge">
              <span className="trust-icon">🌿</span>
              <span className="trust-text" data-ns-i18n="footer_trust">تشخيص سريري متكامل • متابعة فردية مستمرة</span>
            </div>
          </div>

          {/* Column 2: Portal Quick Navigation */}
          <div className="gh-ns-footer-col nav-col">
            <h4 className="footer-col-title" data-ns-i18n="footer_col_sections">أقسام البوابة</h4>
            <ul className="footer-nav-list">
              <li>
                <button type="button" onClick={() => onTabChange('hub')} className="footer-link-btn">
                  <span className="nav-bullet">📊</span>
                  <span data-ns-i18n="nav_hub">لوحة التحكم</span>
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onTabChange('profile')} className="footer-link-btn">
                  <span className="nav-bullet">📁</span>
                  <span data-ns-i18n="nav_profile">ملفي الطبي</span>
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onTabChange('packages')} className="footer-link-btn">
                  <span className="nav-bullet">🩺</span>
                  <span data-ns-i18n="nav_packages">الاشتراكات</span>
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onTabChange('products')} className="footer-link-btn">
                  <span className="nav-bullet">📚</span>
                  <span data-ns-i18n="nav_products">المتجر</span>
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onTabChange('topics')} className="footer-link-btn">
                  <span className="nav-bullet">📖</span>
                  <span data-ns-i18n="nav_topics">الموضوعات الطبية</span>
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onTabChange('contact')} className="footer-link-btn">
                  <span className="nav-bullet">🎧</span>
                  <span data-ns-i18n="nav_contact">تواصل معنا</span>
                </button>
              </li>
            </ul>
          </div>

          {/* Column 3: Clinical Support & Direct Channels */}
          <div className="gh-ns-footer-col contact-col">
            <h4 className="footer-col-title" data-ns-i18n="footer_col_contact">التواصل والدعم الإكلينيكي</h4>
            <ul className="footer-contact-list">
              <li>
                <a href="https://wa.me/nutrishift" target="_blank" rel="noopener noreferrer" className="contact-link wa">
                  <span className="contact-icon">🟢</span>
                  <div className="contact-details">
                    <span className="contact-label" data-ns-i18n="footer_whatsapp">واتساب العيادات المباشر</span>
                    <span className="contact-val" dir="ltr">@nutrishift</span>
                  </div>
                </a>
              </li>
              <li>
                <a href="https://t.me/nutrishift_bot" target="_blank" rel="noopener noreferrer" className="contact-link tg">
                  <span className="contact-icon">✈️</span>
                  <div className="contact-details">
                    <span className="contact-label" data-ns-i18n="footer_phone">تيليجرام العيادات والمتابعة</span>
                    <span className="contact-val" dir="ltr">@nutrishift_bot</span>
                  </div>
                </a>
              </li>
              <li>
                <a href="mailto:support@nutri-shift.com" className="contact-link mail">
                  <span className="contact-icon">✉️</span>
                  <div className="contact-details">
                    <span className="contact-label" data-ns-i18n="footer_email">البريد الإلكتروني للعيادات</span>
                    <span className="contact-val" dir="ltr">support@nutri-shift.com</span>
                  </div>
                </a>
              </li>
              <li className="hours-item">
                <span className="contact-icon">🕒</span>
                <div className="contact-details">
                  <span className="contact-label">مواعيد الرد الإكلينيكي</span>
                  <span className="contact-val" data-ns-i18n="footer_hours">يومياً: 10:00 ص - 10:00 م</span>
                </div>
              </li>
            </ul>
          </div>

          {/* Column 4: Newsletter Subscription */}
          <div className="gh-ns-footer-col newsletter-col">
            <h4 className="footer-col-title" data-ns-i18n="footer_col_newsletter">النشرة الطبية للمراجعين</h4>
            <p className="newsletter-desc" data-ns-i18n="footer_newsletter_desc">
              انضم لمجتمع مراجعينا لتصلك أحدث المقالات الإكلينيكية، ووصفات التغذية المحسوبة، وإشعارات تحديثات بوابتك.
            </p>
            <form onSubmit={handleNewsletterSubmit} className="gh-newsletter-form">
              <div className="gh-newsletter-input-group">
                <input
                  type="email"
                  placeholder="بريدك الإلكتروني..."
                  data-ns-i18n="footer_email_placeholder"
                  required
                  value={newsletterEmail}
                  onChange={(e) => setNewsletterEmail(e.target.value)}
                  className="gh-newsletter-input"
                />
                <button type="submit" className="gh-newsletter-btn" data-ns-i18n="footer_btn_subscribe">
                  اشتراك
                </button>
              </div>
              {subscribed && (
                <div className="gh-newsletter-msg success" data-ns-i18n="footer_newsletter_success" style={{ display: 'block' }}>
                  ✓ شكراً لانضمامك! تفقد بريدك لتأكيد الاشتراك.
                </div>
              )}
            </form>
          </div>

        </div>

        {/* Medical Disclaimer Banner */}
        <div className="gh-ns-footer-disclaimer">
          <div className="disclaimer-badge" data-ns-i18n="disclaimer_badge">تنويه طبي</div>
          <p className="disclaimer-text" data-ns-i18n="disclaimer_text">
            تنويه طبي: جميع المحتويات والخطط في بوابة نيوتري شيفت مخصصة لأغراض التغذية العلاجية والتوجيه الصحي، ولا تغني عن استشارة الطبيب المختص أو الفحوصات المخبرية الدورية.
          </p>
        </div>

        {/* Bottom Legal & Copyright Bar */}
        <div className="gh-ns-footer-bottom">
          <div className="footer-copyright" data-ns-i18n="footer_all_rights">
            © {currentYear} نيوتري شيفت. جميع الحقوق محفوظة {currentLang === 'sa' ? '- المملكة العربية السعودية.' : currentLang === 'eg' ? '- جمهورية مصر العربية.' : currentLang === 'ae' ? '- دولة الإمارات العربية المتحدة.' : '- دولياً.'}
          </div>
          <nav className="footer-legal-links" aria-label="روابط قانونية">
            <a href="https://nutri-shift.com/privacy" target="_blank" rel="noopener noreferrer" data-ns-i18n="footer_privacy">سياسة الخصوصية</a>
            <span className="separator">•</span>
            <a href="https://nutri-shift.com/terms" target="_blank" rel="noopener noreferrer" data-ns-i18n="footer_terms">شروط الاستخدام</a>
            <span className="separator">•</span>
            <a href="https://nutri-shift.com/rights" target="_blank" rel="noopener noreferrer" data-ns-i18n="footer_rights">حقوق المراجع</a>
          </nav>
        </div>

      </div>
    </footer>
  );
}
