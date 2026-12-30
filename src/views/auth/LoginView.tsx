'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { signOut } from 'next-auth/react';
import { ShieldAlert } from 'lucide-react';
import { Header } from '@/components/layout/Header';
import { PublicHomeAuthBox } from '@/components/portal/PublicHomeAuthBox';
import { useLocale } from '@/lib/i18n/LocaleContext';
import { buildWhatsAppUrl, resolveClinicWhatsapp } from '@/lib/whatsapp/url-builder';
import {
  renderPortalInboundTemplate,
  type SerializedPortalTemplatesMap,
} from '@/lib/templates/render-client';

export interface LoginViewProps {
  clinicWhatsapp?: string;
  portalTemplates?: SerializedPortalTemplatesMap;
  reason?: string;
}

export function LoginView({ clinicWhatsapp, portalTemplates, reason }: LoginViewProps) {
  const { locale, config, t } = useLocale();
  const isEn = locale === 'en';
  const activeWhatsapp = resolveClinicWhatsapp(clinicWhatsapp);
  const isAccountDisabled = reason === 'account_disabled';

  useEffect(() => {
    if (isAccountDisabled) {
      void signOut({ redirect: false });
    }
  }, [isAccountDisabled]);

  return (
    <div className="min-h-screen" style={{ backgroundColor: 'var(--ns-sand-bg)' }}>
      {/* Header */}
      <Header user={null} clinicWhatsapp={clinicWhatsapp} portalTemplates={portalTemplates} />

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

              {isAccountDisabled && (
                <div
                  role="alert"
                  className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 flex items-start gap-2.5 text-xs text-rose-900"
                >
                  <ShieldAlert className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <div className="font-bold">
                      {isEn ? 'Your account has been deactivated' : 'تم تعطيل حسابك'}
                    </div>
                    <p className="text-rose-800 leading-relaxed">
                      {isEn
                        ? 'Your portal session has been ended. Please contact the clinic team if you believe this is a mistake or wish to reactivate your account.'
                        : 'تم إنهاء جلستك الحالية في البوابة. يرجى التواصل مع فريق العيادة لإعادة تفعيل حسابك أو للمساعدة.'}
                    </p>
                  </div>
                </div>
              )}

              <div style={{ marginBottom: '1.5rem' }}>
                <PublicHomeAuthBox />
              </div>

              <div className="gh-portal-gate-links">
                <span>{t.authGate.noAccount}</span>
                <a
                  href={
                    buildWhatsAppUrl(
                      activeWhatsapp,
                      renderPortalInboundTemplate(
                        portalTemplates,
                        'portal.support_wa',
                        isEn ? 'en' : 'ar'
                      ) ?? undefined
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
