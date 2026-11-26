import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import './globals.css';
import { LocaleProvider } from '@/lib/i18n/LocaleContext';
import type { SupportedLocale } from '@/lib/i18n/types';

export const metadata: Metadata = {
  title: 'نيوتري شيفت | بوابة المشتركين المعتمدة',
  description: 'بوابة المتابعة الطبية والإكلينيكية لعملاء نيوتري شيفت - NutriShift Patient Portal',
  icons: {
    icon: '/favicon.ico',
  },
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const cookieStore = await cookies();
  const rawLocale = cookieStore.get('NEXT_LOCALE')?.value || cookieStore.get('NS_LOCALE')?.value;
  const supported: SupportedLocale[] = ['sa', 'eg', 'ae', 'ar', 'en'];
  const initialLocale: SupportedLocale =
    rawLocale && supported.includes(rawLocale.toLowerCase() as SupportedLocale)
      ? (rawLocale.toLowerCase() as SupportedLocale)
      : 'eg';
  const isEn = initialLocale === 'en';

  return (
    <html lang={isEn ? 'en' : 'ar'} dir={isEn ? 'ltr' : 'rtl'} className={`has-dark-text nutridigi-${isEn ? 'en' : 'ar'}`} suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font -- Root App Router layout loads Arabic/Latin Google Fonts globally */}
        <link
          href="https://fonts.googleapis.com/css2?family=Alexandria:wght@300;400;500;600;700;800;900&family=Cairo:wght@400;500;600;700;800;900&family=Zain:wght@300;400;700;800;900&family=Plus+Jakarta+Sans:wght@500;600;700;800&display=swap"
          rel="stylesheet"
        />
        <script
          id="pre-hydration-script"
          dangerouslySetInnerHTML={{
            __html: `
              // 1. Guard for window.isAuto to prevent ReferenceError
              window.isAuto = false;

              // 2. Immediate language & admin pre-hydration to avoid layout shift (FOUC)
              (function() {
                try {
                  var isAdm = window.location.pathname.indexOf('/admin') === 0;
                  var html = document.documentElement;
                  if (isAdm) {
                    html.classList.add('is-admin');
                  }

                  var supp = ['sa', 'eg', 'ae', 'ar', 'en'];
                  var loc = null;
                  var search = window.location.search;
                  if (search) {
                    var qMatch = search.match(/[?&](?:locale|country)=([^&#]+)/i);
                    if (qMatch && supp.indexOf(qMatch[1].toLowerCase()) !== -1) {
                      loc = qMatch[1].toLowerCase();
                    }
                  }
                  if (!loc) {
                    var m = document.cookie.match(/(?:^|\\s*)(?:NEXT_LOCALE|NS_LOCALE)=([^;]+)/);
                    if (m && supp.indexOf(m[1].toLowerCase()) !== -1) loc = m[1].toLowerCase();
                  }
                  if (!loc) {
                    var saved = localStorage.getItem('ghost_site_lang');
                    if (saved && supp.indexOf(saved.toLowerCase()) !== -1) loc = saved.toLowerCase();
                  }
                  if (!loc) loc = 'ar';
                  var isEn = (loc === 'en');
                  html.setAttribute('lang', isEn ? 'en' : 'ar');
                  html.setAttribute('dir', isEn ? 'ltr' : 'rtl');
                  html.classList.remove('nutridigi-ar', 'nutridigi-en');
                  html.classList.add('nutridigi-' + (isEn ? 'en' : 'ar'));
                } catch(e) {}
              })();
            `,
          }}
        />
      </head>
      <body className="has-sans-title has-sans-body" suppressHydrationWarning>
        <LocaleProvider initialLocale={initialLocale}>
          {children}
        </LocaleProvider>
      </body>
    </html>
  );
}
