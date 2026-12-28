'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { signIn } from 'next-auth/react';
import {
  X,
  Mail,
  Lock,
  User,
  Globe,
  Sparkles,
  ShieldCheck,
  ArrowRight,
  ArrowLeft,
  Loader2,
  ChevronDown,
  MessageCircle,
} from 'lucide-react';
import { AUTH_CONFIG, resolveDefaultCountryForLocale } from '@/config/auth';
import { resolveSafeCallbackPath } from '@/lib/auth/callback-url';
import { AuthCopyLocale, getAuthCopy } from '@/copy/auth';
import { useSafeLocale } from '@/lib/i18n/LocaleContext';
import { evaluatePasswordStrength } from '@/lib/auth/password-strength';
import { validatePhoneNumber } from '@/lib/phoneUtils';
import { PhoneNumberField } from '@/components/forms/PhoneNumberField';
import { AuthFeedbackBanner } from './auth/AuthFeedbackBanner';
import { AuthIconInput } from './auth/AuthIconInput';
import { PasswordStrengthMeter } from './auth/PasswordStrengthMeter';

interface NutriAuthModalProps {
  isOpen: boolean;
  initialTab?: 'signin' | 'signup';
  onClose: () => void;
}

type AuthTab = 'signin' | 'signup' | 'forgot';

interface GoogleAccountsWindow {
  google?: {
    accounts?: {
      oauth2?: {
        initTokenClient: (config: {
          client_id: string;
          scope: string;
          callback: (tokenResponse: { access_token?: string; error?: string }) => void;
        }) => { requestAccessToken: (opts?: { prompt?: string }) => void };
      };
    };
  };
}

function GoogleMarkIcon() {
  return (
    <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
      />
    </svg>
  );
}

function navigateAfterAuth(): void {
  setTimeout(() => {
    const path = window.location.pathname;
    if (path.startsWith(AUTH_CONFIG.routes.login) || path.startsWith(AUTH_CONFIG.routes.register)) {
      const rawCallback = new URLSearchParams(window.location.search).get('callbackUrl');
      const safeCallback = resolveSafeCallbackPath(rawCallback, window.location.origin);
      window.location.assign(safeCallback || AUTH_CONFIG.routes.home);
      return;
    }
    window.location.reload();
  }, AUTH_CONFIG.timing.postAuthRedirectDelayMs);
}

/**
 * Primary luxury clinical authentication modal supporting credentials sign-in,
 * fail-loud manual registration with auto-login verification, Google OAuth, and password recovery.
 */
export function NutriAuthModal({
  isOpen,
  initialTab = 'signin',
  onClose,
}: NutriAuthModalProps) {
  useEffect(() => {
    if (typeof window !== 'undefined' && !document.getElementById(AUTH_CONFIG.google.scriptElementId)) {
      const script = document.createElement('script');
      script.id = AUTH_CONFIG.google.scriptElementId;
      script.src = AUTH_CONFIG.endpoints.googleGsiScript;
      script.async = true;
      script.defer = true;
      document.head.appendChild(script);
    }
  }, []);

  if (!isOpen) return null;

  return (
    <NutriAuthModalContent
      key={initialTab}
      initialTab={initialTab}
      onClose={onClose}
    />
  );
}

interface NutriAuthModalContentProps {
  initialTab: AuthTab;
  onClose: () => void;
}

const COUNTRY_VALUE_TO_ISO2: Record<string, string> = {
  'مصر': 'eg',
  'السعودية': 'sa',
  'الإمارات': 'ae',
  'الكويت': 'kw',
  'قطر': 'qa',
  'عمان': 'om',
  'البحرين': 'bh',
};

const ISO2_TO_COUNTRY_VALUE: Record<string, string> = {
  eg: 'مصر',
  sa: 'السعودية',
  ae: 'الإمارات',
  kw: 'الكويت',
  qa: 'قطر',
  om: 'عمان',
  bh: 'البحرين',
};

function NutriAuthModalContent({
  initialTab,
  onClose,
}: NutriAuthModalContentProps) {
  const { locale, config } = useSafeLocale();
  const authLocale: AuthCopyLocale = locale === 'en' ? 'en' : 'ar';
  const copy = getAuthCopy(authLocale);
  const isRtl = config.dir === 'rtl';

  const [activeTab, setActiveTab] = useState<AuthTab>(initialTab);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const [signInEmail, setSignInEmail] = useState('');
  const [signInPassword, setSignInPassword] = useState('');

  const [signUpName, setSignUpName] = useState('');
  const [signUpEmail, setSignUpEmail] = useState('');
  const [signUpPassword, setSignUpPassword] = useState('');
  const [signUpPhone, setSignUpPhone] = useState('');
  const [signUpCountry, setSignUpCountry] = useState(() => resolveDefaultCountryForLocale(locale));
  const [signUpPhoneCountry, setSignUpPhoneCountry] = useState(
    () => COUNTRY_VALUE_TO_ISO2[resolveDefaultCountryForLocale(locale)] || 'eg'
  );

  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotMode, setForgotMode] = useState<'phone' | 'email'>('phone');
  const [forgotPhone, setForgotPhone] = useState('');
  const [forgotPhoneCountry, setForgotPhoneCountry] = useState(
    () => COUNTRY_VALUE_TO_ISO2[resolveDefaultCountryForLocale(locale)] || 'eg'
  );
  const [forgotOtpSent, setForgotOtpSent] = useState(false);
  const [forgotOtpCode, setForgotOtpCode] = useState('');
  const [forgotNewPassword, setForgotNewPassword] = useState('');

  // Phase 2: Inline WhatsApp OTP activation for existing walk-in clinic patient during Sign Up
  const [signupOtpMode, setSignupOtpMode] = useState(false);
  const [signupOtpSent, setSignupOtpSent] = useState(false);
  const [signupOtpCode, setSignupOtpCode] = useState('');
  const [otpCooldown, setOtpCooldown] = useState(0);

  useEffect(() => {
    if (otpCooldown <= 0) return;
    const timer = setInterval(() => {
      setOtpCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [otpCooldown]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const switchTab = useCallback((nextTab: AuthTab) => {
    setActiveTab(nextTab);
    setErrorMsg(null);
    setSuccessMsg(null);
    setSignupOtpMode(false);
    setSignupOtpSent(false);
    setSignupOtpCode('');
    setForgotOtpSent(false);
    setForgotOtpCode('');
    setForgotNewPassword('');
  }, []);

  const SubmitArrow = isRtl ? ArrowLeft : ArrowRight;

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

      if (!res || res.error) {
        setErrorMsg(copy.errors.invalidCredentials);
        return;
      }

      setSuccessMsg(copy.messages.signinSuccess);
      navigateAfterAuth();
    } catch {
      setErrorMsg(copy.errors.signinGeneric);
    } finally {
      setLoading(false);
    }
  };

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    const cleanEmail = signUpEmail.trim().toLowerCase();
    const cleanName = signUpName.trim();
    const phoneCheck = validatePhoneNumber(signUpPhone, undefined, signUpPhoneCountry);
    if (!phoneCheck.isValid) {
      setErrorMsg(
        authLocale === 'en'
          ? copy.errors.invalidPhone
          : phoneCheck.error || copy.errors.invalidPhone
      );
      return;
    }

    const strength = evaluatePasswordStrength(signUpPassword, {
      email: cleanEmail || undefined,
      name: cleanName,
    });

    if (!strength.isAcceptable) {
      setErrorMsg(copy.passwordStrength.weakRejectWarning);
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(AUTH_CONFIG.endpoints.register, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: cleanName,
          phone: phoneCheck.formatted || signUpPhone.trim(),
          phoneCountry: signUpPhoneCountry,
          email: cleanEmail || undefined,
          password: signUpPassword,
          country: signUpCountry,
          locale: authLocale,
        }),
      });

      const data = (await res.json()) as {
        success?: boolean;
        code?: string;
        error?: string;
        user?: { email?: string; phone?: string };
      };
      if (!res.ok || !data.success) {
        if (data.code === 'EXISTING_CLINIC_PHONE_CLAIMABLE') {
          setSignupOtpMode(true);
          setSignupOtpSent(false);
          setSignupOtpCode('');
          setErrorMsg(null);
          return;
        }
        setErrorMsg(data.error || copy.errors.signupGeneric);
        return;
      }

      const loginIdentifier =
        data.user?.email || cleanEmail || phoneCheck.formatted || signUpPhone.trim();
      const loginRes = await signIn('credentials', {
        email: loginIdentifier,
        password: signUpPassword,
        redirect: false,
      });

      if (!loginRes || loginRes.error) {
        setErrorMsg(copy.errors.autoLoginFailedAfterSignup);
        setSignInEmail(cleanEmail || phoneCheck.formatted || signUpPhone.trim());
        setActiveTab('signin');
        return;
      }

      setSuccessMsg(copy.messages.signupSuccessRedirecting);
      navigateAfterAuth();
    } catch {
      setErrorMsg(copy.errors.networkError);
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setErrorMsg(null);
    setSuccessMsg(null);

    const clientId = AUTH_CONFIG.google.fallbackClientId;
    const gWindow = (typeof window !== 'undefined' ? window : {}) as unknown as GoogleAccountsWindow;

    if (gWindow.google?.accounts?.oauth2) {
      setLoading(true);
      try {
        const tokenClient = gWindow.google.accounts.oauth2.initTokenClient({
          client_id: clientId,
          scope: AUTH_CONFIG.google.scope,
          callback: async (tokenResponse) => {
            if (!tokenResponse?.access_token) {
              setErrorMsg(
                tokenResponse?.error
                  ? `${copy.errors.googleCancelled} (${tokenResponse.error})`
                  : copy.errors.googleCancelled
              );
              setLoading(false);
              return;
            }

            setSuccessMsg(copy.messages.googleVerifying);
            const res = await signIn('google-token', {
              token: tokenResponse.access_token,
              redirect: false,
            });
            if (!res || res.error) {
              setSuccessMsg(null);
              setErrorMsg(copy.errors.googleGeneric);
              setLoading(false);
              return;
            }

            setSuccessMsg(copy.messages.signinSuccess);
            navigateAfterAuth();
          },
        });
        tokenClient.requestAccessToken({ prompt: 'select_account' });
        return;
      } catch (err) {
        console.warn('[Google Auth] GSI popup init notice:', err);
        setLoading(false);
      }
    }

    try {
      await signIn('google', { callbackUrl: AUTH_CONFIG.routes.home });
    } catch {
      setErrorMsg(copy.errors.googleGeneric);
      setLoading(false);
    }
  };

  const handleSendSignupActivateOtp = async () => {
    setErrorMsg(null);
    setSuccessMsg(null);
    setLoading(true);
    try {
      const res = await fetch(AUTH_CONFIG.endpoints.otpSend, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phone: signUpPhone,
          phoneCountry: signUpPhoneCountry,
          purpose: 'activate_clinic_phone',
          locale: authLocale,
        }),
      });
      const data = (await res.json()) as {
        success?: boolean;
        error?: string;
        cooldownSeconds?: number;
        retryAfterSeconds?: number;
      };
      if (!res.ok || !data.success) {
        setErrorMsg(data.error || copy.otp.errors.dispatchFailed);
        if (data.retryAfterSeconds) setOtpCooldown(data.retryAfterSeconds);
        return;
      }
      setSignupOtpSent(true);
      setOtpCooldown(data.cooldownSeconds || AUTH_CONFIG.otp.resendCooldownSeconds);
      setSuccessMsg(copy.otp.codeSentSuccess);
    } catch {
      setErrorMsg(copy.errors.networkError);
    } finally {
      setLoading(false);
    }
  };

  const handleVerifySignupActivateOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    setLoading(true);
    try {
      const cleanEmail = signUpEmail.trim().toLowerCase();
      const res = await fetch(AUTH_CONFIG.endpoints.otpVerifyActivate, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phone: signUpPhone,
          phoneCountry: signUpPhoneCountry,
          code: signupOtpCode.trim(),
          password: signUpPassword,
          email: cleanEmail || undefined,
          locale: authLocale,
        }),
      });
      const data = (await res.json()) as {
        success?: boolean;
        error?: string;
        user?: { email?: string };
      };
      if (!res.ok || !data.success || !data.user?.email) {
        setErrorMsg(data.error || copy.otp.errors.invalidOrExpiredCode);
        return;
      }
      const loginRes = await signIn('credentials', {
        email: data.user.email,
        password: signUpPassword,
        redirect: false,
      });
      if (!loginRes || loginRes.error) {
        setErrorMsg(copy.errors.autoLoginFailedAfterSignup);
        setSignInEmail(signUpPhone);
        setActiveTab('signin');
        return;
      }
      setSuccessMsg(copy.messages.signupSuccessRedirecting);
      navigateAfterAuth();
    } catch {
      setErrorMsg(copy.errors.networkError);
    } finally {
      setLoading(false);
    }
  };

  const handleSendForgotOtp = async () => {
    setErrorMsg(null);
    setSuccessMsg(null);
    const phoneCheck = validatePhoneNumber(forgotPhone, undefined, forgotPhoneCountry);
    if (!phoneCheck.isValid) {
      setErrorMsg(
        authLocale === 'en'
          ? copy.errors.invalidPhone
          : phoneCheck.error || copy.errors.invalidPhone
      );
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(AUTH_CONFIG.endpoints.otpSend, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phone: phoneCheck.formatted || forgotPhone.trim(),
          phoneCountry: forgotPhoneCountry,
          purpose: 'reset_password_phone',
          locale: authLocale,
        }),
      });
      const data = (await res.json()) as {
        success?: boolean;
        error?: string;
        cooldownSeconds?: number;
        retryAfterSeconds?: number;
      };
      if (!res.ok || !data.success) {
        setErrorMsg(data.error || copy.otp.errors.dispatchFailed);
        if (data.retryAfterSeconds) setOtpCooldown(data.retryAfterSeconds);
        return;
      }
      setForgotOtpSent(true);
      setOtpCooldown(data.cooldownSeconds || AUTH_CONFIG.otp.resendCooldownSeconds);
      setSuccessMsg(copy.otp.codeSentSuccess);
    } catch {
      setErrorMsg(copy.errors.networkError);
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyForgotResetOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    const strength = evaluatePasswordStrength(forgotNewPassword);
    if (!strength.isAcceptable) {
      setErrorMsg(copy.passwordStrength.weakRejectWarning);
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(AUTH_CONFIG.endpoints.otpVerifyResetPassword, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phone: forgotPhone,
          phoneCountry: forgotPhoneCountry,
          code: forgotOtpCode.trim(),
          newPassword: forgotNewPassword,
          locale: authLocale,
        }),
      });
      const data = (await res.json()) as {
        success?: boolean;
        message?: string;
        error?: string;
      };
      if (!res.ok || !data.success) {
        setErrorMsg(data.error || copy.otp.errors.invalidOrExpiredCode);
        return;
      }
      setSignInEmail(forgotPhone);
      setForgotOtpSent(false);
      setForgotOtpCode('');
      setForgotNewPassword('');
      setActiveTab('signin');
      setSuccessMsg(data.message || copy.otp.resetSuccess);
    } catch {
      setErrorMsg(copy.errors.networkError);
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    setLoading(true);

    try {
      const res = await fetch(AUTH_CONFIG.endpoints.forgotPassword, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: forgotEmail.trim() }),
      });
      const data = (await res.json()) as { success?: boolean; message?: string; error?: string };
      if (res.ok && data.success) {
        setSuccessMsg(data.message || copy.messages.forgotSuccess);
      } else {
        setErrorMsg(data.error || copy.errors.forgotGeneric);
      }
    } catch {
      setErrorMsg(copy.errors.networkError);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      id="ns-auth-modal"
      dir={config.dir}
      className="ns-auth-root fixed inset-0 z-[99999] flex items-center justify-center p-3 sm:p-5 bg-[#09150E]/75 backdrop-blur-md transition-opacity duration-200"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ns-auth-title"
      onClick={onClose}
    >
      <div
        className="ns-auth-modal-enter relative w-full max-w-[460px] max-h-[92vh] overflow-y-auto rounded-[24px] bg-white text-[#1C3B2B] shadow-[0_32px_70px_-14px_rgba(9,21,14,0.55)] ring-1 ring-[#C59B48]/30"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Luxury Clinical Header */}
        <div
          className="relative overflow-hidden px-6 pt-6 pb-5 text-white"
          style={{
            background: 'linear-gradient(135deg, #163022 0%, #1C3B2B 55%, #27503B 100%)',
          }}
        >
          <div
            className="pointer-events-none absolute -top-12 -end-12 h-36 w-36 rounded-full opacity-25 blur-2xl"
            style={{ background: 'radial-gradient(circle, #C59B48 0%, transparent 70%)' }}
            aria-hidden="true"
          />

          <div className="relative flex items-start justify-between gap-4">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] font-bold tracking-wide text-[#E7C67A] ring-1 ring-[#C59B48]/30">
                <Sparkles className="w-3 h-3" aria-hidden="true" />
                <span data-ns-i18n="auth_badge">{copy.badge}</span>
              </div>
              <h3
                id="ns-auth-title"
                className="text-[20px] font-extrabold text-white tracking-tight"
                data-ns-i18n="auth_modal_title"
              >
                {copy.titles[activeTab]}
              </h3>
              <p className="text-[12.5px] font-medium text-emerald-100/80 leading-snug">
                {copy.subtitles[activeTab]}
              </p>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label={copy.closeAriaLabel}
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/10 text-white/85 hover:bg-white/20 hover:text-white transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div
            className="absolute inset-x-0 bottom-0 h-[2px]"
            style={{
              background:
                'linear-gradient(90deg, transparent 0%, #C59B48 35%, #E7C67A 50%, #C59B48 65%, transparent 100%)',
            }}
            aria-hidden="true"
          />
        </div>

        {/* Main Card Body */}
        <div className="p-5 sm:p-6 space-y-4">
          {activeTab !== 'forgot' && (
            <div
              className="grid grid-cols-2 gap-1.5 rounded-2xl bg-slate-100/90 p-1.5 ring-1 ring-slate-200/70"
              role="tablist"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'signin'}
                id="tab-btn-signin"
                onClick={() => switchTab('signin')}
                data-ns-i18n="tab_signin"
                className={`rounded-xl py-2 px-3 text-[13.5px] font-bold transition-all duration-200 cursor-pointer ${
                  activeTab === 'signin'
                    ? 'bg-white text-[#1C3B2B] shadow-sm ring-1 ring-slate-200/60'
                    : 'text-slate-500 hover:text-[#1C3B2B]'
                }`}
              >
                {copy.tabs.signin}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'signup'}
                id="tab-btn-signup"
                onClick={() => switchTab('signup')}
                data-ns-i18n="tab_signup"
                className={`rounded-xl py-2 px-3 text-[13.5px] font-bold transition-all duration-200 cursor-pointer ${
                  activeTab === 'signup'
                    ? 'bg-white text-[#1C3B2B] shadow-sm ring-1 ring-slate-200/60'
                    : 'text-slate-500 hover:text-[#1C3B2B]'
                }`}
              >
                {copy.tabs.signup}
              </button>
            </div>
          )}

          {errorMsg && <AuthFeedbackBanner type="error" message={errorMsg} />}
          {successMsg && <AuthFeedbackBanner type="success" message={successMsg} />}

          {/* Google Fast Continuation */}
          {activeTab !== 'forgot' && (
            <div id="ns-social-login-section" className="space-y-3.5">
              <button
                type="button"
                id="ns-custom-google-btn"
                disabled={loading}
                onClick={handleGoogleSignIn}
                className="w-full flex items-center justify-center gap-2.5 rounded-xl border border-slate-200 bg-white py-2.5 px-4 text-[13.5px] font-bold text-slate-700 shadow-xs hover:bg-slate-50 hover:border-slate-300 hover:-translate-y-0.5 active:translate-y-0 transition-all duration-200 disabled:opacity-60 disabled:pointer-events-none cursor-pointer"
              >
                <GoogleMarkIcon />
                <span data-ns-i18n="google_signin_btn">{copy.googleBtn}</span>
              </button>

              <div className="relative flex items-center py-0.5">
                <div className="flex-grow border-t border-slate-200/80" />
                <span
                  className="mx-3 shrink-0 text-[11.5px] font-semibold text-slate-400"
                  data-ns-i18n="or_with_email"
                >
                  {copy.orWithEmail}
                </span>
                <div className="flex-grow border-t border-slate-200/80" />
              </div>
            </div>
          )}

          {/* Sign In Form */}
          {activeTab === 'signin' && (
            <form id="ns-form-signin" onSubmit={handleSignIn} className="space-y-3.5">
              <AuthIconInput
                id="signin-email"
                type="text"
                inputMode="email"
                required
                autoComplete="email"
                placeholder={copy.fields.emailOrPhonePlaceholder}
                label={copy.fields.emailOrPhoneLabel}
                icon={<Mail className="w-4 h-4" />}
                value={signInEmail}
                onChange={(e) => setSignInEmail(e.target.value)}
                dataI18n="lbl_email"
              />

              <AuthIconInput
                id="signin-password"
                type="password"
                required
                autoComplete="current-password"
                placeholder={copy.fields.passwordPlaceholder}
                label={copy.fields.passwordLabel}
                icon={<Lock className="w-4 h-4" />}
                value={signInPassword}
                onChange={(e) => setSignInPassword(e.target.value)}
                showPasswordLabel={copy.fields.showPasswordAria}
                hidePasswordLabel={copy.fields.hidePasswordAria}
                dataI18n="lbl_password"
                rightLabelAction={
                  <button
                    type="button"
                    onClick={() => switchTab('forgot')}
                    data-ns-i18n="forgot_password"
                    className="text-[12px] font-bold text-[#B38728] hover:text-[#8E691B] hover:underline transition-colors cursor-pointer"
                  >
                    {copy.actions.forgotPassword}
                  </button>
                }
              />

              <button
                type="submit"
                id="btn-submit-signin"
                disabled={loading}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl py-3 px-5 text-[14.5px] font-extrabold text-white shadow-lg shadow-[#1C3B2B]/20 hover:shadow-xl hover:shadow-[#1C3B2B]/25 hover:-translate-y-0.5 active:translate-y-0 transition-all duration-200 disabled:opacity-65 disabled:pointer-events-none cursor-pointer mt-1"
                style={{
                  background: 'linear-gradient(135deg, #1C3B2B 0%, #26503B 100%)',
                }}
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    <span data-ns-i18n="btn_signin">{copy.actions.submittingSignin}</span>
                  </>
                ) : (
                  <>
                    <span data-ns-i18n="btn_signin">{copy.actions.submitSignin}</span>
                    <SubmitArrow className="w-4 h-4" aria-hidden="true" />
                  </>
                )}
              </button>
            </form>
          )}

          {/* Sign Up Form (Phone + Password default, Email optional + WhatsApp OTP activation for existing walk-in patients) */}
          {activeTab === 'signup' && signupOtpMode && (
            <form onSubmit={handleVerifySignupActivateOtp} className="space-y-3.5">
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 space-y-1.5 text-xs">
                <div className="font-extrabold text-[#1C3B2B] flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
                  <span>{copy.otp.activateTitle}</span>
                </div>
                <p className="text-slate-700 leading-relaxed">{copy.otp.activateDescription}</p>
                <div className="font-mono font-bold text-[#1C3B2B]" dir="ltr">
                  {signUpPhone}
                </div>
              </div>

              {!signupOtpSent ? (
                <button
                  type="button"
                  disabled={loading}
                  onClick={handleSendSignupActivateOtp}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl py-3 px-5 text-sm font-extrabold text-white bg-[#1C3B2B] hover:bg-[#12251B] transition disabled:opacity-60 cursor-pointer"
                >
                  {loading ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <MessageCircle className="w-4 h-4 text-[#E7C67A]" />
                  )}
                  <span>{loading ? copy.otp.sendingCodeBtn : copy.otp.sendCodeBtn}</span>
                </button>
              ) : (
                <>
                  <div className="space-y-1.5">
                    <label htmlFor="signup-otp-code" className="block text-[13px] font-bold text-[#1C3B2B]">
                      {copy.otp.codeLabel}
                    </label>
                    <input
                      id="signup-otp-code"
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      dir="ltr"
                      required
                      value={signupOtpCode}
                      onChange={(e) => setSignupOtpCode(e.target.value.replace(/\D/g, ''))}
                      placeholder={copy.otp.codePlaceholder}
                      className="w-full h-11 rounded-xl border border-slate-300 px-3 text-center font-mono text-lg font-extrabold tracking-[0.4em] text-[#1C3B2B] focus:border-[#1C3B2B] focus:outline-none focus:ring-4 focus:ring-[#1C3B2B]/10"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={loading || signupOtpCode.length !== 6}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-xl py-3 px-5 text-sm font-extrabold text-white bg-[#1C3B2B] hover:bg-[#12251B] transition disabled:opacity-60 cursor-pointer"
                  >
                    {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                    <span>{loading ? copy.otp.verifyingBtn : copy.otp.verifyActivateBtn}</span>
                  </button>
                  <div className="text-center text-xs text-slate-500">
                    {otpCooldown > 0 ? (
                      <span>{copy.otp.resendWait(otpCooldown)}</span>
                    ) : (
                      <button
                        type="button"
                        disabled={loading}
                        onClick={handleSendSignupActivateOtp}
                        className="font-bold text-[#1C3B2B] hover:underline cursor-pointer"
                      >
                        {copy.otp.resendCodeBtn}
                      </button>
                    )}
                  </div>
                </>
              )}

              <button
                type="button"
                onClick={() => {
                  setSignupOtpMode(false);
                  setSignupOtpSent(false);
                  setSignupOtpCode('');
                  setErrorMsg(null);
                  setSuccessMsg(null);
                }}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 px-4 text-xs font-bold text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                {copy.otp.cancelOtpBtn}
              </button>
            </form>
          )}

          {activeTab === 'signup' && !signupOtpMode && (
            <form id="ns-form-signup" onSubmit={handleSignUp} className="space-y-3">
              <AuthIconInput
                id="signup-name"
                type="text"
                required
                minLength={AUTH_CONFIG.password.minNameLength}
                autoComplete="name"
                placeholder={copy.fields.fullNamePlaceholder}
                label={copy.fields.fullNameLabel}
                icon={<User className="w-4 h-4" />}
                value={signUpName}
                onChange={(e) => setSignUpName(e.target.value)}
                dataI18n="lbl_full_name"
              />

              <div className="space-y-1">
                <PhoneNumberField
                  id="signup-phone"
                  label={copy.fields.phoneLabel}
                  value={signUpPhone}
                  countryCode={signUpPhoneCountry}
                  required
                  disabled={loading}
                  locale={authLocale}
                  onChange={(cleaned, iso2) => {
                    setSignUpPhone(cleaned);
                    if (iso2 !== signUpPhoneCountry) {
                      setSignUpPhoneCountry(iso2);
                      const mappedCountry = ISO2_TO_COUNTRY_VALUE[iso2];
                      if (mappedCountry) {
                        setSignUpCountry(mappedCountry);
                      }
                    }
                  }}
                />
                <p className="text-[11px] font-medium text-slate-500">
                  {copy.fields.phoneRequiredHint}
                </p>
              </div>

              <div className="space-y-2">
                <AuthIconInput
                  id="signup-password"
                  type="password"
                  required
                  minLength={AUTH_CONFIG.password.minLength}
                  autoComplete="new-password"
                  placeholder={copy.fields.passwordPlaceholder}
                  label={copy.fields.passwordNewLabel}
                  icon={<Lock className="w-4 h-4" />}
                  value={signUpPassword}
                  onChange={(e) => setSignUpPassword(e.target.value)}
                  showPasswordLabel={copy.fields.showPasswordAria}
                  hidePasswordLabel={copy.fields.hidePasswordAria}
                  dataI18n="lbl_password_new"
                />
                <PasswordStrengthMeter
                  password={signUpPassword}
                  email={signUpEmail}
                  name={signUpName}
                  locale={authLocale}
                />
              </div>

              <AuthIconInput
                id="signup-email"
                type="email"
                autoComplete="email"
                placeholder={copy.fields.emailPlaceholder}
                label={copy.fields.emailOptionalLabel}
                icon={<Mail className="w-4 h-4" />}
                value={signUpEmail}
                onChange={(e) => setSignUpEmail(e.target.value)}
                dataI18n="lbl_email"
              />

              <div className="space-y-1.5">
                <label
                  htmlFor="signup-country"
                  className="block text-[13px] font-bold text-[#1C3B2B] tracking-tight"
                  data-ns-i18n="lbl_country"
                >
                  {copy.fields.countryLabel}
                </label>
                <div className="relative flex items-center group">
                  <span
                    className="pointer-events-none absolute start-3.5 flex items-center text-slate-400 group-focus-within:text-[#1C3B2B]"
                    aria-hidden="true"
                  >
                    <Globe className="w-4 h-4" />
                  </span>
                  <select
                    id="signup-country"
                    value={signUpCountry}
                    onChange={(e) => {
                      const nextCountry = e.target.value;
                      setSignUpCountry(nextCountry);
                      const mappedIso = COUNTRY_VALUE_TO_ISO2[nextCountry];
                      if (mappedIso) {
                        setSignUpPhoneCountry(mappedIso);
                      }
                    }}
                    className="w-full appearance-none rounded-xl border border-slate-200/90 bg-slate-50/75 py-2.5 ps-10 pe-8 text-[13.5px] font-medium text-slate-900 transition-all duration-200 focus:bg-white focus:border-[#1C3B2B] focus:outline-none focus:ring-4 focus:ring-[#1C3B2B]/10 cursor-pointer"
                  >
                    {AUTH_CONFIG.countries.map((country) => (
                      <option key={country.value} value={country.value}>
                        {country.flag} {authLocale === 'en' ? country.labelEn : country.labelAr}
                      </option>
                    ))}
                  </select>
                  <ChevronDown
                    className="pointer-events-none absolute end-2.5 w-4 h-4 text-slate-400"
                    aria-hidden="true"
                  />
                </div>
              </div>

              <button
                type="submit"
                id="btn-submit-signup"
                disabled={loading}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl py-3 px-5 text-[14.5px] font-extrabold text-white shadow-lg shadow-[#1C3B2B]/20 hover:shadow-xl hover:shadow-[#1C3B2B]/25 hover:-translate-y-0.5 active:translate-y-0 transition-all duration-200 disabled:opacity-65 disabled:pointer-events-none cursor-pointer mt-1"
                style={{
                  background: 'linear-gradient(135deg, #1C3B2B 0%, #26503B 100%)',
                }}
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    <span data-ns-i18n="btn_create_account">{copy.actions.submittingSignup}</span>
                  </>
                ) : (
                  <>
                    <span data-ns-i18n="btn_create_account">{copy.actions.submitSignup}</span>
                    <SubmitArrow className="w-4 h-4" aria-hidden="true" />
                  </>
                )}
              </button>
            </form>
          )}

          {/* Forgot Password Form (WhatsApp OTP by Phone default + Email Reset option) */}
          {activeTab === 'forgot' && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-slate-100 p-1">
                <button
                  type="button"
                  onClick={() => {
                    setForgotMode('phone');
                    setErrorMsg(null);
                    setSuccessMsg(null);
                  }}
                  className={`py-2 px-2.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                    forgotMode === 'phone'
                      ? 'bg-[#1C3B2B] text-white shadow-2xs'
                      : 'text-slate-600 hover:text-[#1C3B2B]'
                  }`}
                >
                  {copy.otp.forgotModePhone}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setForgotMode('email');
                    setErrorMsg(null);
                    setSuccessMsg(null);
                  }}
                  className={`py-2 px-2.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                    forgotMode === 'email'
                      ? 'bg-[#1C3B2B] text-white shadow-2xs'
                      : 'text-slate-600 hover:text-[#1C3B2B]'
                  }`}
                >
                  {copy.otp.forgotModeEmail}
                </button>
              </div>

              {forgotMode === 'phone' ? (
                <form id="ns-form-forgot-phone" onSubmit={handleVerifyForgotResetOtp} className="space-y-3.5">
                  <PhoneNumberField
                    id="forgot-phone"
                    label={copy.fields.phoneLabel}
                    value={forgotPhone}
                    countryCode={forgotPhoneCountry}
                    required
                    disabled={loading || forgotOtpSent}
                    locale={authLocale}
                    onChange={(cleaned, iso2) => {
                      setForgotPhone(cleaned);
                      if (iso2 !== forgotPhoneCountry) setForgotPhoneCountry(iso2);
                    }}
                  />

                  {!forgotOtpSent ? (
                    <button
                      type="button"
                      disabled={loading || !forgotPhone.trim()}
                      onClick={handleSendForgotOtp}
                      className="w-full inline-flex items-center justify-center gap-2 rounded-xl py-3 px-5 text-sm font-extrabold text-white bg-[#1C3B2B] hover:bg-[#12251B] transition disabled:opacity-60 cursor-pointer"
                    >
                      {loading ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <MessageCircle className="w-4 h-4 text-[#E7C67A]" />
                      )}
                      <span>{loading ? copy.otp.sendingCodeBtn : copy.otp.sendCodeBtn}</span>
                    </button>
                  ) : (
                    <>
                      <div className="space-y-1.5">
                        <label htmlFor="forgot-otp-code" className="block text-[13px] font-bold text-[#1C3B2B]">
                          {copy.otp.codeLabel}
                        </label>
                        <input
                          id="forgot-otp-code"
                          type="text"
                          inputMode="numeric"
                          maxLength={6}
                          dir="ltr"
                          required
                          value={forgotOtpCode}
                          onChange={(e) => setForgotOtpCode(e.target.value.replace(/\D/g, ''))}
                          placeholder={copy.otp.codePlaceholder}
                          className="w-full h-11 rounded-xl border border-slate-300 px-3 text-center font-mono text-lg font-extrabold tracking-[0.4em] text-[#1C3B2B] focus:border-[#1C3B2B] focus:outline-none focus:ring-4 focus:ring-[#1C3B2B]/10"
                        />
                      </div>

                      <div className="space-y-2">
                        <AuthIconInput
                          id="forgot-new-password"
                          type="password"
                          required
                          minLength={AUTH_CONFIG.password.minLength}
                          autoComplete="new-password"
                          placeholder={copy.fields.passwordPlaceholder}
                          label={copy.otp.newPasswordLabel}
                          icon={<Lock className="w-4 h-4" />}
                          value={forgotNewPassword}
                          onChange={(e) => setForgotNewPassword(e.target.value)}
                          showPasswordLabel={copy.fields.showPasswordAria}
                          hidePasswordLabel={copy.fields.hidePasswordAria}
                        />
                        <PasswordStrengthMeter
                          password={forgotNewPassword}
                          locale={authLocale}
                        />
                      </div>

                      <button
                        type="submit"
                        disabled={loading || forgotOtpCode.length !== 6}
                        className="w-full inline-flex items-center justify-center gap-2 rounded-xl py-3 px-5 text-sm font-extrabold text-white bg-[#1C3B2B] hover:bg-[#12251B] transition disabled:opacity-60 cursor-pointer"
                      >
                        {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                        <span>{loading ? copy.otp.verifyingBtn : copy.otp.verifyResetBtn}</span>
                      </button>

                      <div className="text-center text-xs text-slate-500">
                        {otpCooldown > 0 ? (
                          <span>{copy.otp.resendWait(otpCooldown)}</span>
                        ) : (
                          <button
                            type="button"
                            disabled={loading}
                            onClick={handleSendForgotOtp}
                            className="font-bold text-[#1C3B2B] hover:underline cursor-pointer"
                          >
                            {copy.otp.resendCodeBtn}
                          </button>
                        )}
                      </div>
                    </>
                  )}
                </form>
              ) : (
                <form id="ns-form-forgot" onSubmit={handleForgotPassword} className="space-y-4">
                  <AuthIconInput
                    id="forgot-email"
                    type="email"
                    required
                    autoComplete="email"
                    placeholder={copy.fields.emailPlaceholder}
                    label={copy.fields.emailLabel}
                    icon={<Mail className="w-4 h-4" />}
                    value={forgotEmail}
                    onChange={(e) => setForgotEmail(e.target.value)}
                    dataI18n="lbl_email"
                  />

                  <button
                    type="submit"
                    id="btn-submit-forgot"
                    disabled={loading}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-xl py-3 px-5 text-[14.5px] font-extrabold text-white shadow-lg shadow-[#1C3B2B]/20 hover:-translate-y-0.5 transition-all duration-200 disabled:opacity-65 disabled:pointer-events-none cursor-pointer"
                    style={{
                      background: 'linear-gradient(135deg, #1C3B2B 0%, #26503B 100%)',
                    }}
                  >
                    {loading ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                        <span data-ns-i18n="btn_reset_send">{copy.actions.submittingForgot}</span>
                      </>
                    ) : (
                      <span data-ns-i18n="btn_reset_send">{copy.actions.submitForgot}</span>
                    )}
                  </button>
                </form>
              )}

              <button
                type="button"
                onClick={() => switchTab('signin')}
                data-ns-i18n="btn_back_signin"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 px-4 text-[13px] font-bold text-slate-600 hover:bg-slate-100 hover:text-[#1C3B2B] transition-colors cursor-pointer"
              >
                {copy.actions.backToSignin}
              </button>
            </div>
          )}

          {/* Clinical Security Footer */}
          <div className="flex items-center justify-center gap-1.5 pt-2 border-t border-slate-100 text-[11px] font-medium text-slate-400">
            <ShieldCheck className="w-3.5 h-3.5 text-[#C59B48] shrink-0" aria-hidden="true" />
            <span>{copy.messages.securityFootNote}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
