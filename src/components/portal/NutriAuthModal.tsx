'use client';

import React, { useState, useEffect } from 'react';
import { signIn } from 'next-auth/react';

interface NutriAuthModalProps {
  isOpen: boolean;
  initialTab?: 'signin' | 'signup';
  onClose: () => void;
}

export function NutriAuthModal({
  isOpen,
  initialTab = 'signin',
  onClose,
}: NutriAuthModalProps) {
  const [activeTab, setActiveTab] = useState<'signin' | 'signup' | 'forgot'>(initialTab);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Sign In Form State
  const [signInEmail, setSignInEmail] = useState('');
  const [signInPassword, setSignInPassword] = useState('');

  // Sign Up Form State
  const [signUpName, setSignUpName] = useState('');
  const [signUpEmail, setSignUpEmail] = useState('');
  const [signUpPassword, setSignUpPassword] = useState('');
  const [signUpPhone, setSignUpPhone] = useState('');
  const [signUpCountry, setSignUpCountry] = useState('مصر');

  // Forgot Password State
  const [forgotEmail, setForgotEmail] = useState('');

  // Pre-load Google Identity Services script
  useEffect(() => {
    if (typeof window !== 'undefined' && !document.getElementById('google-gsi-client')) {
      const script = document.createElement('script');
      script.id = 'google-gsi-client';
      script.src = 'https://accounts.google.com/gsi/client';
      script.async = true;
      script.defer = true;
      document.head.appendChild(script);
    }
  }, []);

  if (!isOpen) return null;

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    setLoading(true);

    try {
      const res = await signIn('credentials', {
        email: signInEmail.trim(),
        password: signInPassword,
        redirect: false,
      });

      if (res?.error) {
        setErrorMsg('البريد الإلكتروني أو كلمة المرور غير صحيحة. يرجى التأكد والمحاولة مجدداً.');
      } else {
        setSuccessMsg('✓ تم تسجيل الدخول بنجاح! جاري تحويلك...');
        setTimeout(() => {
          window.location.reload();
        }, 600);
      }
    } catch {
      setErrorMsg('حدث خطأ أثناء تسجيل الدخول. يرجى المحاولة لاحقاً.');
    } finally {
      setLoading(false);
    }
  };

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    setLoading(true);

    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: signUpName.trim(),
          email: signUpEmail.trim(),
          password: signUpPassword,
          phone: signUpPhone.trim(),
          country: signUpCountry,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'تعذر إنشاء الحساب. تأكد من البيانات المدخلة.');
      } else {
        setSuccessMsg('✓ تم إنشاء الحساب بنجاح! جاري تسجيل الدخول...');
        await signIn('credentials', {
          email: signUpEmail.trim(),
          password: signUpPassword,
          redirect: false,
        });
        setTimeout(() => {
          window.location.reload();
        }, 700);
      }
    } catch {
      setErrorMsg('حدث خطأ في الاتصال بالسيرفر. يرجى المحاولة مرة أخرى.');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setErrorMsg(null);
    setSuccessMsg(null);

    const clientId =
      process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ||
      '158202073572-24n7s5aop2631u7jh2eas3qmqsv80s15.apps.googleusercontent.com';

    const gWindow = typeof window !== 'undefined' ? (window as unknown as {
      google?: {
        accounts?: {
          oauth2?: {
            initTokenClient: (config: {
              client_id: string;
              scope: string;
              callback: (tokenResponse: { access_token?: string; error?: string }) => void;
            }) => { requestAccessToken: (opts?: { prompt?: string }) => void };
          };
          id?: {
            initialize: (config: { client_id: string; callback: (res: { credential?: string }) => void }) => void;
            prompt: () => void;
          };
        };
      };
    }) : {};

    // 1. Try Google Identity Services OAuth2 popup
    if (gWindow.google?.accounts?.oauth2) {
      setLoading(true);
      try {
        const tokenClient = gWindow.google.accounts.oauth2.initTokenClient({
          client_id: clientId,
          scope: 'openid email profile',
          callback: async (tokenResponse) => {
            if (tokenResponse?.access_token) {
              setSuccessMsg('✓ تم التحقق من Google! جاري إعداد ملفك الطبي والدخول...');
              const res = await signIn('google-token', {
                token: tokenResponse.access_token,
                redirect: false,
              });
              if (res?.error) {
                setErrorMsg('تعذر استكمال تسجيل الدخول. يرجى المحاولة لاحقاً.');
                setLoading(false);
              } else {
                setSuccessMsg('✓ تم تسجيل الدخول بنجاح! جاري تحويلك...');
                setTimeout(() => window.location.reload(), 600);
              }
            } else if (tokenResponse?.error) {
              setErrorMsg(`تعذر تسجيل الدخول عبر Google: ${tokenResponse.error}`);
              setLoading(false);
            }
          },
        });
        tokenClient.requestAccessToken({ prompt: 'select_account' });
        return;
      } catch (err) {
        console.warn('[Google Auth] GSI popup init notice:', err);
      }
    }

    // 2. Fallback to NextAuth Google Provider redirect
    try {
      await signIn('google', { callbackUrl: '/' });
    } catch {
      setErrorMsg('تعذر تسجيل الدخول عبر Google حالياً. يمكنك استخدام بريدك الإلكتروني.');
      setLoading(false);
    }
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    setLoading(true);

    try {
      const res = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: forgotEmail.trim() }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setSuccessMsg(data.message || '✓ تم إرسال تعليمات استعادة كلمة المرور إلى بريدك الإلكتروني.');
      } else {
        setErrorMsg(data.error || 'تعذر إرسال طلب الاستعادة. تأكد من صحة البريد الإلكتروني.');
      }
    } catch {
      setErrorMsg('حدث خطأ أثناء إرسال طلب الاستعادة. يرجى المحاولة لاحقاً.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      id="ns-auth-modal"
      className="ns-auth-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ns-auth-title"
      onClick={onClose}
    >
      <div className="ns-auth-card" onClick={(e) => e.stopPropagation()}>
        
        {/* Header & Close */}
        <div className="ns-auth-header">
          <div className="ns-auth-brand">
            <span className="ns-auth-badge" data-ns-i18n="auth_badge">بوابة عملاء نيوتري شيفت</span>
            <h3 className="ns-auth-title" id="ns-auth-title" data-ns-i18n="auth_modal_title">
              تسجيل الدخول إلى ملفك الطبي
            </h3>
          </div>
          <button type="button" className="ns-auth-close-btn" onClick={onClose} aria-label="إغلاق">
            ✕
          </button>
        </div>

        {/* Navigation Tabs */}
        {activeTab !== 'forgot' && (
          <div className="ns-auth-tabs">
            <button
              type="button"
              className={`ns-tab-btn ${activeTab === 'signin' ? 'active' : ''}`}
              id="tab-btn-signin"
              onClick={() => {
                setActiveTab('signin');
                setErrorMsg(null);
                setSuccessMsg(null);
              }}
              data-ns-i18n="tab_signin"
            >
              تسجيل الدخول
            </button>
            <button
              type="button"
              className={`ns-tab-btn ${activeTab === 'signup' ? 'active' : ''}`}
              id="tab-btn-signup"
              onClick={() => {
                setActiveTab('signup');
                setErrorMsg(null);
                setSuccessMsg(null);
              }}
              data-ns-i18n="tab_signup"
            >
              إنشاء حساب جديد
            </button>
          </div>
        )}

        {/* Alert Feedback Banners */}
        {errorMsg && (
          <div className="ns-auth-alert is-error" style={{ display: 'block' }}>
            {errorMsg}
          </div>
        )}
        {successMsg && (
          <div className="ns-auth-alert is-success" style={{ display: 'block' }}>
            {successMsg}
          </div>
        )}

        {/* Social Login Section (Google) */}
        {activeTab !== 'forgot' && (
          <div className="ns-social-login-section" id="ns-social-login-section">
            <button
              type="button"
              className="ns-btn-google"
              id="ns-custom-google-btn"
              onClick={handleGoogleSignIn}
            >
              <svg className="ns-google-icon" width="20" height="20" viewBox="0 0 24 24">
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
              </svg>
              <span className="btn-text" data-ns-i18n="google_signin_btn">
                المتابعة السريعة بحساب Google
              </span>
            </button>

            <div className="ns-auth-divider">
              <span data-ns-i18n="or_with_email">أو بالبريد الإلكتروني</span>
            </div>
          </div>
        )}

        {/* Tab 1: Sign In Form */}
        {activeTab === 'signin' && (
          <form className="ns-auth-form" id="ns-form-signin" onSubmit={handleSignIn}>
            <div className="ns-form-group">
              <label htmlFor="signin-email" data-ns-i18n="lbl_email">البريد الإلكتروني:</label>
              <input
                type="email"
                id="signin-email"
                required
                autoComplete="email"
                placeholder="name@example.com"
                value={signInEmail}
                onChange={(e) => setSignInEmail(e.target.value)}
                className="ns-input"
              />
            </div>

            <div className="ns-form-group">
              <div className="ns-label-row">
                <label htmlFor="signin-password" data-ns-i18n="lbl_password">كلمة المرور:</label>
                <button
                  type="button"
                  className="ns-link-forgot"
                  onClick={() => {
                    setActiveTab('forgot');
                    setErrorMsg(null);
                    setSuccessMsg(null);
                  }}
                  data-ns-i18n="forgot_password"
                >
                  نسيت كلمة المرور؟
                </button>
              </div>
              <input
                type="password"
                id="signin-password"
                required
                autoComplete="current-password"
                placeholder="••••••••"
                value={signInPassword}
                onChange={(e) => setSignInPassword(e.target.value)}
                className="ns-input"
              />
            </div>

            <button type="submit" className="ns-btn-submit" id="btn-submit-signin" disabled={loading}>
              <span data-ns-i18n="btn_signin">{loading ? 'جارٍ تسجيل الدخول...' : 'تسجيل الدخول'}</span>
            </button>
          </form>
        )}

        {/* Tab 2: Sign Up Form */}
        {activeTab === 'signup' && (
          <form className="ns-auth-form" id="ns-form-signup" onSubmit={handleSignUp}>
            <div className="ns-form-group">
              <label htmlFor="signup-name" data-ns-i18n="lbl_full_name">الاسم بالكامل:</label>
              <input
                type="text"
                id="signup-name"
                required
                placeholder="مثال: سارة محمد"
                value={signUpName}
                onChange={(e) => setSignUpName(e.target.value)}
                className="ns-input"
              />
            </div>

            <div className="ns-form-group">
              <label htmlFor="signup-email" data-ns-i18n="lbl_email">البريد الإلكتروني:</label>
              <input
                type="email"
                id="signup-email"
                required
                placeholder="name@example.com"
                value={signUpEmail}
                onChange={(e) => setSignUpEmail(e.target.value)}
                className="ns-input"
              />
            </div>

            <div className="ns-form-group">
              <label htmlFor="signup-password" data-ns-i18n="lbl_password_new">كلمة المرور (6 أحرف أو أكثر):</label>
              <input
                type="password"
                id="signup-password"
                required
                minLength={6}
                placeholder="••••••••"
                value={signUpPassword}
                onChange={(e) => setSignUpPassword(e.target.value)}
                className="ns-input"
              />
            </div>

            <div className="ns-form-group">
              <label htmlFor="signup-phone" data-ns-i18n="lbl_phone">رقم الهاتف / واتساب:</label>
              <input
                type="tel"
                id="signup-phone"
                placeholder="+966 5x xxx xxxx / +20 1x xxx xxxx"
                value={signUpPhone}
                onChange={(e) => setSignUpPhone(e.target.value)}
                className="ns-input"
              />
            </div>

            <div className="ns-form-group">
              <label htmlFor="signup-country" data-ns-i18n="lbl_country">الدولة:</label>
              <select
                id="signup-country"
                value={signUpCountry}
                onChange={(e) => setSignUpCountry(e.target.value)}
                className="ns-input"
              >
                <option value="السعودية">🇸🇦 المملكة العربية السعودية</option>
                <option value="مصر">🇪🇬 جمهورية مصر العربية</option>
                <option value="الإمارات">🇦🇪 دولة الإمارات العربية المتحدة</option>
                <option value="الكويت">🇰🇼 دولة الكويت</option>
                <option value="قطر">🇶🇦 دولة قطر</option>
                <option value="عمان">🇴🇲 سلطنة عمان</option>
                <option value="البحرين">🇧🇭 مملكة البحرين</option>
                <option value="أخرى">🌐 دول أخرى</option>
              </select>
            </div>

            <button type="submit" className="ns-btn-submit" id="btn-submit-signup" disabled={loading}>
              <span data-ns-i18n="btn_create_account">{loading ? 'جارٍ إنشاء الحساب...' : 'إنشاء الحساب وبدء المتابعة'}</span>
            </button>
          </form>
        )}

        {/* Tab 3: Forgot Password Form */}
        {activeTab === 'forgot' && (
          <form
            className="ns-auth-form"
            id="ns-form-forgot"
            onSubmit={handleForgotPassword}
          >
            <p className="ns-forgot-desc" data-ns-i18n="forgot_desc">
              أدخل بريدك الإلكتروني المسجل في العيادة وسنرسل لك رابطاً آمناً لإعادة تعيين كلمة المرور فوراً.
            </p>

            <div className="ns-form-group">
              <label htmlFor="forgot-email" data-ns-i18n="lbl_email">البريد الإلكتروني:</label>
              <input
                type="email"
                id="forgot-email"
                required
                placeholder="name@example.com"
                value={forgotEmail}
                onChange={(e) => setForgotEmail(e.target.value)}
                className="ns-input"
              />
            </div>

            <button type="submit" className="ns-btn-submit" id="btn-submit-forgot">
              <span data-ns-i18n="btn_reset_send">إرسال رابط الاستعادة</span>
            </button>

            <button
              type="button"
              className="ns-btn-back"
              onClick={() => {
                setActiveTab('signin');
                setErrorMsg(null);
                setSuccessMsg(null);
              }}
              data-ns-i18n="btn_back_signin"
            >
              ← العودة لتسجيل الدخول
            </button>
          </form>
        )}

      </div>
    </div>
  );
}
