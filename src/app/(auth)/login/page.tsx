import Link from 'next/link';
import { Header } from '@/components/layout/Header';
import { PublicHomeAuthBox } from '@/components/portal/PublicHomeAuthBox';

export default function LoginPage() {
  return (
    <div className="min-h-screen" style={{ backgroundColor: 'var(--ns-sand-bg)' }}>
      {/* Header */}
      <Header user={null} />

      {/* Main Container */}
      <main className="gh-main gh-portal-main" id="portal-root" style={{ padding: '2rem 0' }}>
        <div id="portal-guest-gate" className="gh-portal-container">
          <div className="gh-portal-gate-card">
            <div className="gh-portal-gate-content">
              <span className="gh-portal-kicker">الوصول السريع والآمن</span>
              <h2 className="gh-portal-gate-title">تسجيل الدخول لبوابة المشتركين</h2>
              <p className="gh-portal-gate-desc">
                سجّل دخولك الآن للوصول إلى خطتك العلاجية، وتحديث قياساتك، والتواصل المباشر مع أطبائك، وتصفح مكتبة المعركة الإكلينيكية والأدلة الرقمية.
              </p>

              <div style={{ marginBottom: '1.5rem' }}>
                <PublicHomeAuthBox />
              </div>

              <div className="gh-portal-gate-links">
                <span>ليس لديك حساب بعد؟</span>
                <a
                  href="https://wa.me/201017409259?text=أريد%20الاشتراك%20في%20بوابة%20نيوتري%20شيفت"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="gh-portal-inline-link"
                >
                  فتح حساب جديد
                </a>
                <span className="gh-portal-dot">•</span>
                <Link href="/" className="gh-portal-demo-trigger">
                  ← العودة للصفحة الرئيسية
                </Link>
              </div>
            </div>

            <div className="gh-portal-gate-visual">
              <div className="gh-portal-quote-box">
                <div className="quote-icon">🌿</div>
                <h3 className="quote-title">التشخيص أولاً</h3>
                <p className="quote-text">نعالج الجذور الهرمونية والأيضية ولا نكتفي بالأعراض السطحية.</p>
                <div className="quote-author">— الفريق الطبي لنيوتري شيفت</div>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
