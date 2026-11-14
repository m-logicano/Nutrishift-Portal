/**
 * Centralized bilingual copy for authentication UI, validation feedback,
 * password policy guidance, and ERPNext error localization.
 */

export type AuthCopyLocale = 'ar' | 'en';

export const AUTH_COPY = {
  ar: {
    badge: 'بوابة عملاء نيوتري شيفت',
    titles: {
      signin: 'أهلاً بعودتك إلى ملفك الطبي',
      signup: 'ابدأ رحلتك الصحية معنا',
      forgot: 'استعادة كلمة المرور',
    },
    subtitles: {
      signin: 'سجّل دخولك لمتابعة خطتك الغذائية ومواعيدك الطبية',
      signup: 'أنشئ حسابك الشخصي في ثوانٍ للوصول إلى بوابة العيادة',
      forgot: 'أدخل بريدك الإلكتروني المسجل وسنرسل لك رابطاً آمناً فوراً',
    },
    tabs: {
      signin: 'تسجيل الدخول',
      signup: 'حساب جديد',
    },
    closeAriaLabel: 'إغلاق نافذة تسجيل الدخول',
    googleBtn: 'المتابعة السريعة بحساب Google',
    orWithEmail: 'أو بالبريد الإلكتروني',
    fields: {
      fullNameLabel: 'الاسم بالكامل',
      fullNamePlaceholder: 'مثال: سارة محمد',
      emailOrPhoneLabel: 'البريد الإلكتروني أو رقم الهاتف',
      emailOrPhonePlaceholder: 'name@example.com أو 010...',
      emailLabel: 'البريد الإلكتروني',
      emailPlaceholder: 'name@example.com',
      passwordLabel: 'كلمة المرور',
      passwordNewLabel: 'كلمة المرور',
      passwordPlaceholder: '••••••••',
      phoneLabel: 'رقم الهاتف / واتساب',
      countryLabel: 'الدولة',
      showPasswordAria: 'إظهار كلمة المرور',
      hidePasswordAria: 'إخفاء كلمة المرور',
    },
    actions: {
      forgotPassword: 'نسيت كلمة المرور؟',
      submitSignin: 'تسجيل الدخول',
      submittingSignin: 'جارٍ تسجيل الدخول...',
      submitSignup: 'إنشاء الحساب وبدء المتابعة',
      submittingSignup: 'جارٍ إنشاء الحساب...',
      submitForgot: 'إرسال رابط الاستعادة',
      submittingForgot: 'جارٍ الإرسال...',
      backToSignin: 'العودة لتسجيل الدخول',
    },
    passwordStrength: {
      label: 'قوة كلمة المرور:',
      levels: {
        empty: 'أدخل كلمة مرور قوية',
        weak: 'ضعيفة',
        fair: 'مقبولة',
        good: 'جيدة',
        strong: 'قوية وممتازة',
      },
      checks: {
        minLength: '8 أحرف على الأقل',
        hasLetterAndDigit: 'تتضمن أحرفاً وأرقاماً',
        noSequence: 'بدون تسلسلات سهلة (مثل 123 أو abc)',
      },
      weakRejectWarning: 'كلمة المرور ضعيفة أو تحتوي على تسلسل سهل التخمين. يرجى تقويتها لتفادي رفض النظام.',
    },
    messages: {
      signinSuccess: 'تم تسجيل الدخول بنجاح! جارٍ نقلك إلى بوابتك...',
      signupSuccessRedirecting: 'تم إنشاء حسابك وتفعيل جلستك بنجاح! جارٍ التحويل...',
      googleVerifying: 'تم التحقق من Google! جارٍ إعداد ملفك الطبي...',
      forgotSuccess: 'تم إرسال تعليمات استعادة كلمة المرور إلى بريدك الإلكتروني بنجاح.',
      securityFootNote: 'بياناتك الطبية مشفرة ومحمية وفق معايير الخصوصية السريرية',
    },
    errors: {
      invalidCredentials: 'البريد الإلكتروني أو كلمة المرور غير صحيحة. يرجى التأكد والمحاولة مجدداً.',
      signinGeneric: 'حدث خطأ أثناء تسجيل الدخول. يرجى المحاولة لاحقاً.',
      signupGeneric: 'تعذر إنشاء الحساب. يرجى مراجعة البيانات والمحاولة مجدداً.',
      networkError: 'تعذر الاتصال بالخادم. يرجى التحقق من اتصال الإنترنت والمحاولة مرة أخرى.',
      autoLoginFailedAfterSignup:
        'تم إنشاء حسابك بنجاح، لكن تعذر تسجيل الدخول التلقائي. يرجى تسجيل الدخول يدوياً الآن.',
      googleCancelled: 'تعذر تسجيل الدخول عبر Google.',
      googleGeneric: 'تعذر استكمال تسجيل الدخول عبر Google حالياً. يمكنك استخدام بريدك الإلكتروني.',
      forgotGeneric: 'تعذر إرسال طلب استعادة كلمة المرور. يرجى التأكد من البريد الإلكتروني.',
      invalidName: 'الاسم يجب أن لا يقل عن حرفين',
      invalidEmail: 'يرجى إدخال بريد إلكتروني صحيح',
      invalidPasswordLength: 'كلمة المرور يجب أن لا تقل عن 8 أحرف',
      emailAlreadyRegistered:
        'هذا البريد الإلكتروني مسجل بالفعل. يمكنك تسجيل الدخول مباشرة أو استعادة كلمة المرور.',
      frappeWeakPassword:
        'كلمة المرور لا تستوفي شروط الأمان (تجنب التسلسلات البسيطة مثل 123 أو abc أو الكلمات الشائعة واستخدم أحرفاً وأرقاماً).',
      frappeUserCreateFailed: 'تعذر إنشاء مستخدم المصادقة في النظام الطبي. يرجى المحاولة بكلمة مرور أقوى.',
      frappeCustomerCreateFailed: 'تعذر إنشاء ملف العميل في النظام الطبي. يرجى المحاولة مرة أخرى.',
    },
  },
  en: {
    badge: 'NutriShift Client Portal',
    titles: {
      signin: 'Welcome back to your medical profile',
      signup: 'Start your wellness journey with us',
      forgot: 'Reset your password',
    },
    subtitles: {
      signin: 'Sign in to access your nutrition plan and appointments',
      signup: 'Create your account in seconds to access the clinic portal',
      forgot: 'Enter your registered email and we will send a secure reset link',
    },
    tabs: {
      signin: 'Sign In',
      signup: 'Create Account',
    },
    closeAriaLabel: 'Close authentication modal',
    googleBtn: 'Continue quickly with Google',
    orWithEmail: 'Or continue with email',
    fields: {
      fullNameLabel: 'Full Name',
      fullNamePlaceholder: 'e.g., Sarah Mohamed',
      emailOrPhoneLabel: 'Email or Phone Number',
      emailOrPhonePlaceholder: 'name@example.com or +20...',
      emailLabel: 'Email Address',
      emailPlaceholder: 'name@example.com',
      passwordLabel: 'Password',
      passwordNewLabel: 'Password',
      passwordPlaceholder: '••••••••',
      phoneLabel: 'Phone / WhatsApp',
      countryLabel: 'Country',
      showPasswordAria: 'Show password',
      hidePasswordAria: 'Hide password',
    },
    actions: {
      forgotPassword: 'Forgot password?',
      submitSignin: 'Sign In',
      submittingSignin: 'Signing in...',
      submitSignup: 'Create Account & Continue',
      submittingSignup: 'Creating account...',
      submitForgot: 'Send Reset Link',
      submittingForgot: 'Sending...',
      backToSignin: 'Back to Sign In',
    },
    passwordStrength: {
      label: 'Password strength:',
      levels: {
        empty: 'Choose a strong password',
        weak: 'Weak',
        fair: 'Fair',
        good: 'Good',
        strong: 'Strong',
      },
      checks: {
        minLength: 'At least 8 characters',
        hasLetterAndDigit: 'Includes letters & numbers',
        noSequence: 'Avoid sequences like 123 or abc',
      },
      weakRejectWarning: 'This password is too predictable. Strengthen it to pass security checks.',
    },
    messages: {
      signinSuccess: 'Signed in successfully! Redirecting to your portal...',
      signupSuccessRedirecting: 'Account created and signed in! Redirecting...',
      googleVerifying: 'Google verified! Setting up your medical profile...',
      forgotSuccess: 'Password reset instructions have been sent to your email.',
      securityFootNote: 'Your clinical data is encrypted under medical privacy standards',
    },
    errors: {
      invalidCredentials: 'Incorrect email or password. Please verify and try again.',
      signinGeneric: 'An error occurred while signing in. Please try again later.',
      signupGeneric: 'Could not create your account. Please review your details and try again.',
      networkError: 'Unable to reach the server. Please check your connection and try again.',
      autoLoginFailedAfterSignup:
        'Your account was created, but automatic login could not complete. Please sign in manually.',
      googleCancelled: 'Google sign-in was cancelled or failed.',
      googleGeneric: 'Could not complete Google sign-in right now. Please sign in with email.',
      forgotGeneric: 'Unable to process password reset request. Please check your email.',
      invalidName: 'Name must be at least 2 characters long',
      invalidEmail: 'Please enter a valid email address',
      invalidPasswordLength: 'Password must be at least 8 characters long',
      emailAlreadyRegistered:
        'This email is already registered. Please sign in or reset your password.',
      frappeWeakPassword:
        'Password does not meet security requirements (avoid simple sequences like 123 or abc and combine letters with numbers).',
      frappeUserCreateFailed: 'Could not provision authentication user in the medical system.',
      frappeCustomerCreateFailed: 'Could not create customer profile in the medical system.',
    },
  },
} as const;

/**
 * Returns localized auth copy for the given portal locale.
 */
export function getAuthCopy(locale: string) {
  return locale === 'en' ? AUTH_COPY.en : AUTH_COPY.ar;
}

/**
 * Strips raw HTML tags from Frappe server error messages and maps known validation
 * errors to localized user-friendly feedback.
 */
export function mapFrappeAuthError(rawMessage: string, locale: AuthCopyLocale = 'ar'): string {
  const copy = AUTH_COPY[locale];
  const stripped = rawMessage.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
  const lower = stripped.toLowerCase();

  if (
    lower.includes('password requirements not met') ||
    lower.includes('avoid sequences') ||
    lower.includes('common password') ||
    lower.includes('too short') ||
    lower.includes('repeats') ||
    lower.includes('similar to') ||
    lower.includes('include symbols') ||
    lower.includes('capitalization')
  ) {
    return copy.errors.frappeWeakPassword;
  }

  if (lower.includes('duplicate') || lower.includes('already exists')) {
    return copy.errors.emailAlreadyRegistered;
  }

  return stripped || copy.errors.frappeUserCreateFailed;
}
