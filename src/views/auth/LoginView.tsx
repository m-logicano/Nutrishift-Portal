'use client';

import Link from 'next/link';
import { Header } from '@/components/layout/Header';
import { PublicHomeAuthBox } from '@/components/portal/PublicHomeAuthBox';
import { useLocale } from '@/lib/i18n/LocaleContext';
import { buildWhatsAppUrl, resolveClinicWhatsapp } from '@/lib/whatsapp/url-builder';

export interface LoginViewProps {
  clinicWhatsapp?: string;
}

export function LoginView({ clinicWhatsapp }: LoginViewProps) {
  const { locale, config, t } = useLocale();
  const isEn = locale === 'en';
  const activeWhatsapp = resolveClinicWhatsapp(clinicWhatsapp);

  return (
    <div className="min-h-screen" style={{ backgroundColor: 'var(--ns-sand-bg)' }}>
      {/* Header */}
      <Header user={null} clinicWhatsapp={clinicWhatsapp} />

      {/* Main Container */}
      <main className="gh-main gh-portal-main" id="portal-root" dir={config.dir} style={{ padding: '2rem 0' }}>
        <div id="portal-guest-gate" className="gh-portal-container">
          <div className="gh-portal-gate-card">
            <div className="gh-portal-gate-content">
              <span className="gh-portal-kicker">{t.authGate.badge}</span>
              <h2 className="gh-portal-gate-title">{t.authGate.title}</h2>
              <p className="gh-portal-gate-desc">
                {t.authGate.desc}
              </p>

              <div style={{ marginBottom: '1.5rem' }}>
                <PublicHomeAuthBox />
              </div>

              <div className="gh-portal-gate-links">
                <span>{t.authGate.noAccount}</span>
                <a
                  href={
                    buildWhatsAppUrl(
                      activeWhatsapp,
                      isEn
                        ? 'Hello, I want to subscribe to the NutriShift portal.'
                        : 'أريد الاشتراك في بوابة نيوتري شيفت'
                    ) || `https://wa.me/${activeWhatsapp}`
                  }
                  target="_blank"
                  rel="noopener noreferrer"
                  className="gh-portal-inline-link"
                >
                  {t.authGate.createAccountBtn}
                </a>
                <span className="gh-portal-dot">•</span>
                <Link href="/" className="gh-portal-demo-trigger">
                  {isEn ? '← Return to Portal' : '← العودة للبوابة'}
                </Link>
              </div>
            </div>

            <div className="gh-portal-gate-visual">
              <div className="gh-portal-quote-box">
                <div className="quote-icon">🌿</div>
                <h3 className="quote-title">{t.authGate.featuresDiagnosis}</h3>
                <p className="quote-text">{t.authGate.featuresDiagnosisDesc}</p>
                <div className="quote-author">
                  {t.authGate.quoteAuthor}
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
