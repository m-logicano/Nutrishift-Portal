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
    orWithEmail: 'أو برقم الهاتف / البريد الإلكتروني',
    fields: {
      fullNameLabel: 'الاسم بالكامل',
      fullNamePlaceholder: 'مثال: سارة محمد',
      emailOrPhoneLabel: 'رقم الهاتف أو البريد الإلكتروني',
      emailOrPhonePlaceholder: '010... أو name@example.com',
      emailLabel: 'البريد الإلكتروني',
      emailOptionalLabel: 'البريد الإلكتروني (اختياري — لتفعيل الدخول بـ Google)',
      emailPlaceholder: 'name@example.com',
      passwordLabel: 'كلمة المرور',
      passwordNewLabel: 'كلمة المرور',
      passwordPlaceholder: '••••••••',
      phoneLabel: 'رقم الهاتف / واتساب',
      phoneRequiredHint: 'رقم الهاتف مطلوب للتواصل وتسجيل الدخول بكلمة المرور',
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
    otp: {
      whatsappMessage: (code: string, ttlMinutes: number) =>
        `رمز التحقق الخاص بك في عيادات نيوتري شيفت هو: ${code}\nصالح لمدة ${ttlMinutes} دقائق. لا تشارك هذا الرمز مع أي شخص.`,
      activateTitle: 'تأكيد ملكية رقم الهاتف عبر واتساب',
      activateDescription:
        'يوجد لك ملف طبي مسجل بالفعل بالعيادة بهذا الرقم. أرسل رمز تحقق عبر واتساب لتفعيل دخولك الفوري على ملفك ومواعيدك.',
      sendCodeBtn: 'إرسال رمز التحقق عبر واتساب',
      sendingCodeBtn: 'جارٍ الإرسال...',
      resendCodeBtn: 'إعادة إرسال الرمز',
      resendWait: (sec: number) => `يمكنك إعادة الإرسال خلال ${sec} ثانية`,
      codeLabel: 'رمز التحقق (6 أرقام)',
      codePlaceholder: '123456',
      verifyActivateBtn: 'تأكيد الرمز وتفعيل حسابي',
      verifyingBtn: 'جارٍ التحقق...',
      codeSentSuccess: 'تم إرسال رمز التحقق إلى واتساب الخاص بك. أدخل الرمز للمتابعة.',
      forgotModePhone: 'برقم الهاتف (واتساب OTP)',
      forgotModeEmail: 'بالبريد الإلكتروني',
      newPasswordLabel: 'كلمة المرور الجديدة',
      verifyResetBtn: 'تأكيد الرمز وتحديث كلمة المرور',
      resetSuccess: 'تم تحديث كلمة المرور بنجاح! يمكنك تسجيل الدخول الآن.',
      cancelOtpBtn: 'العودة',
      errors: {
        invalidCodeFormat: 'يرجى إدخال رمز تحقق مكون من 6 أرقام.',
        invalidOrExpiredCode: 'رمز التحقق غير صحيح أو منتهي الصلاحية.',
        tooManyAttempts: 'تم تجاوز الحد الأقصى لمحاولات التحقق. يرجى طلب رمز جديد.',
        cooldownActive: (sec: number) => `يرجى الانتظار ${sec} ثانية قبل طلب رمز جديد.`,
        rateLimitExceeded: 'تم تجاوز الحد المسموح به لطلبات الرموز حالياً. يرجى المحاولة بعد ساعة.',
        serviceUnavailable: 'خدمة التحقق عبر واتساب غير متاحة مؤقتاً. يرجى التواصل مع استقبال العيادة.',
        dispatchFailed: 'تعذر إرسال رسالة واتساب حالياً. تأكد من تفعيل واتساب على الرقم أو تواصل مع العيادة.',
        notClaimableFamily:
          'هذا الرقم مشترك لأكثر من فرد في نفس العائلة. يرجى التواصل مع استقبال العيادة لربط ملفك بدقة.',
        notClaimableGeneric: 'تعذر ربط هذا الرقم تلقائياً. يرجى التواصل مع استقبال العيادة للمساعدة.',
        accountNotFoundForReset: 'لم يتم العثور على حساب بوابة مفعّل لهذا الرقم.',
      },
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
      invalidPhone: 'يرجى إدخال رقم هاتف صحيح',
      invalidPasswordLength: 'كلمة المرور يجب أن لا تقل عن 8 أحرف',
      emailAlreadyRegistered:
        'هذا البريد الإلكتروني مسجل بالفعل. يمكنك تسجيل الدخول مباشرة أو استعادة كلمة المرور.',
      phoneAlreadyRegistered:
        'رقم الهاتف هذا مسجل بالفعل. يمكنك تسجيل الدخول مباشرة برقم هاتفك وكلمة المرور.',
      existingClinicEmail:
        'يوجد ملف مسجل بالعيادة بهذا البريد الإلكتروني بالفعل. سجّل الدخول عبر Google للوصول الفوري الآمن، أو تواصل مع العيادة لتفعيل كلمة المرور.',
      existingClinicPhone:
        'يوجد ملف طبي مسجل بالعيادة برقم الهاتف هذا بالفعل (مواعيدك وبياناتك محفوظة). يرجى التواصل مع العيادة لربط حسابك بالبوابة بدلاً من إنشاء حساب مكرر.',
      accountDisabled:
        'هذا الحساب معطّل حالياً. يرجى التواصل مع العيادة لإعادة التفعيل.',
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
    orWithEmail: 'Or continue with phone / email',
    fields: {
      fullNameLabel: 'Full Name',
      fullNamePlaceholder: 'e.g., Sarah Mohamed',
      emailOrPhoneLabel: 'Phone Number or Email',
      emailOrPhonePlaceholder: '+20... or name@example.com',
      emailLabel: 'Email Address',
      emailOptionalLabel: 'Email Address (Optional — for Google Sign-In)',
      emailPlaceholder: 'name@example.com',
      passwordLabel: 'Password',
      passwordNewLabel: 'Password',
      passwordPlaceholder: '••••••••',
      phoneLabel: 'Phone / WhatsApp',
      phoneRequiredHint: 'Phone number is required and can be used to sign in',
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
    otp: {
      whatsappMessage: (code: string, ttlMinutes: number) =>
        `Your NutriShift Clinics verification code is: ${code}\nValid for ${ttlMinutes} minutes. Never share this code with anyone.`,
      activateTitle: 'Verify Your Phone Number via WhatsApp',
      activateDescription:
        'A clinic medical profile already exists for this phone number. Send a WhatsApp verification code to activate portal access to your existing chart and appointments.',
      sendCodeBtn: 'Send WhatsApp Verification Code',
      sendingCodeBtn: 'Sending code...',
      resendCodeBtn: 'Resend Code',
      resendWait: (sec: number) => `Resend available in ${sec}s`,
      codeLabel: '6-Digit Verification Code',
      codePlaceholder: '123456',
      verifyActivateBtn: 'Verify Code & Activate Account',
      verifyingBtn: 'Verifying...',
      codeSentSuccess: 'Verification code sent to your WhatsApp. Enter it below to continue.',
      forgotModePhone: 'By Phone (WhatsApp OTP)',
      forgotModeEmail: 'By Email',
      newPasswordLabel: 'New Password',
      verifyResetBtn: 'Verify Code & Update Password',
      resetSuccess: 'Password updated successfully! You can sign in now.',
      cancelOtpBtn: 'Back',
      errors: {
        invalidCodeFormat: 'Please enter a valid 6-digit verification code.',
        invalidOrExpiredCode: 'Verification code is invalid or has expired.',
        tooManyAttempts: 'Too many failed attempts. Please request a new verification code.',
        cooldownActive: (sec: number) => `Please wait ${sec} seconds before requesting a new code.`,
        rateLimitExceeded: 'Too many verification code requests. Please try again in an hour.',
        serviceUnavailable: 'WhatsApp verification is temporarily unavailable. Please contact clinic reception.',
        dispatchFailed: 'Failed to send WhatsApp message. Ensure WhatsApp is active on this number or contact the clinic.',
        notClaimableFamily:
          'This phone number is shared by multiple family members. Please contact clinic reception so we link the exact chart.',
        notClaimableGeneric: 'Unable to auto-link this phone number. Please contact clinic reception.',
        accountNotFoundForReset: 'No active portal login was found for this phone number.',
      },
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
      invalidPhone: 'Please enter a valid phone number',
      invalidPasswordLength: 'Password must be at least 8 characters long',
      emailAlreadyRegistered:
        'This email is already registered. Please sign in or reset your password.',
      phoneAlreadyRegistered:
        'This phone number is already registered. Please sign in with your phone and password.',
      existingClinicEmail:
        'A clinic profile already exists for this email. Sign in with Google for instant verified access, or contact the clinic to activate a password.',
      existingClinicPhone:
        'A clinic medical profile already exists for this phone number (your appointments and records are safe). Please contact the clinic to link your portal login instead of creating a duplicate account.',
      accountDisabled:
        'This account is currently deactivated. Please contact the clinic to reactivate it.',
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
