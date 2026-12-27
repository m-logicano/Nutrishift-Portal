import type { NotificationType } from './types';

interface TemplateEntry {
  subjectAr: string;
  subjectEn: string;
  bodyTemplate: string;
}

const TEMPLATES: Record<NotificationType, TemplateEntry> = {
  payment_receipt: {
    subjectAr: 'إيصال سداد الاشتراك — نيوتري شيفت',
    subjectEn: 'Payment Receipt — Nutrishift Clinic',
    bodyTemplate: `
      <div dir="rtl" style="font-family: Arial, sans-serif; color: #1e293b; line-height: 1.6;">
        <h2 style="color: #0f172a;">مرحباً {{patientName}}،</h2>
        <p>تم استلام دفعتك بنجاح وقيدها في السجل المحاسبي لعيادة نيوتري شيفت.</p>
        <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 16px; margin: 20px 0;">
          <p><strong>المبلغ المدفوع:</strong> {{amount}} {{currency}}</p>
          <p><strong>رقم قيد الدفع في العيادة:</strong> {{invoiceId}}</p>
        </div>
        <p>تم تفعيل وتحديث صلاحيات باقتك ومزاياك السريرية في البوابة فوراً.</p>
      </div>
    `,
  },
  appointment_reminder: {
    subjectAr: 'تأكيد حجز موعد استشارتك — نيوتري شيفت',
    subjectEn: 'Appointment Confirmation — Nutrishift',
    bodyTemplate: `
      <div dir="rtl" style="font-family: Arial, sans-serif; color: #1e293b; line-height: 1.6;">
        <h2 style="color: #0f172a;">مرحباً {{patientName}}،</h2>
        <p>تم تأكيد حجز موعد استشارتك الطبية بنجاح:</p>
        <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 16px; margin: 20px 0;">
          <p><strong>الخدمة:</strong> {{serviceName}}</p>
          <p><strong>التاريخ:</strong> {{date}}</p>
          <p><strong>الوقت:</strong> {{startTime}}</p>
          <p><strong>رقمك في قائمة الانتظار:</strong> #{{bookingSequenceNumber}}</p>
          <p><strong>التكلفة:</strong> {{price}}</p>
        </div>
        <p>رابط استمارة التقييم الإكلينيكي قبل الجلسة: <a href="{{assessmentUrl}}">{{assessmentUrl}}</a></p>
        <p>يرجى التواجد أو الدخول قبل الموعد بـ 5 دقائق.</p>
      </div>
    `,
  },
  assessment_invitation: {
    subjectAr: '{{formTitle}} — نيوتري شيفت',
    subjectEn: '{{formTitle}} — Nutrishift',
    bodyTemplate: `
      <div dir="rtl" style="font-family: Arial, sans-serif; color: #1e293b; line-height: 1.7;">
        <h2 style="color: #1C3B2B;">أهلاً بحضرتك يا {{salutation}}،</h2>
        <p>علشان نجهز لحضرتك خطة تغذية متفصلة على يومك وتاريخك الصحي بالضبط قبل الجلسة، ياريت تملى <strong>{{formTitle}}</strong> من اللينك ده:</p>
        <p style="margin: 16px 0;"><a href="{{assessmentUrl}}" style="color: #0f766e; font-weight: bold;">ابدأ الآن: {{assessmentUrl}}</a></p>
        <p>لو احتجت أي مساعدة وإنت بتملاها، فريق نيوتري شيفت موجود دايماً في خدمتك.</p>
      </div>
    `,
  },
  diet_plan_ready: {
    subjectAr: 'تم اعتماد جدولك الغذائي الجديد — نيوتري شيفت',
    subjectEn: 'Your Personalized Nutrition Plan is Ready — Nutrishift',
    bodyTemplate: `
      <div dir="rtl" style="font-family: Arial, sans-serif; color: #1e293b; line-height: 1.6;">
        <h2>جدولك الغذائي الإكلينيكي جاهز الآن</h2>
        <p>مرحباً {{patientName}}، قام استشاري التغذية باعتماد ملف خطتك الغذائية الجديد (PDF). يمكنك تحميله ومراجعته عبر بوابتك.</p>
      </div>
    `,
  },
  otp: {
    subjectAr: 'رمز التحقق الخاص بك — نيوتري شيفت',
    subjectEn: 'Your Verification Code — Nutrishift',
    bodyTemplate: '<p dir="rtl">رمز التحقق السريع للدخول: <strong>{{code}}</strong> (صالح لمدة 5 دقائق).</p>',
  },
  payment_failed: {
    subjectAr: 'تنبيه: تعذر إتمام عملية الدفع — نيوتري شيفت',
    subjectEn: 'Payment Action Required — Nutrishift',
    bodyTemplate: '<p dir="rtl">مرحباً {{patientName}}، تعذر تحصيل رسوم الاشتراك. باقتك الآن في فترة السماح (3 أيام). يرجى تحديث البطاقة عبر البوابة لتفادي انقطاع الخدمة.</p>',
  },
  subscription_expiring: {
    subjectAr: 'تنبيه بقرب انتهاء الاشتراك — نيوتري شيفت',
    subjectEn: 'Subscription Renewal Notice — Nutrishift',
    bodyTemplate: '<p dir="rtl">مرحباً {{patientName}}، اشتراكك الحالي ينتهي خلال {{days}} أيام. يرجى مراجعة صفحة الباقات للتجديد.</p>',
  },
  welcome: {
    subjectAr: 'أهلاً بك في عيادة نيوتري شيفت',
    subjectEn: 'Welcome to Nutrishift Clinical Portal',
    bodyTemplate: '<p dir="rtl">مرحباً {{patientName}}، يسعدنا انضمامك لبوابة المراجعين الطبية الخاصة بنيوتري شيفت.</p>',
  },
  marketing: {
    subjectAr: 'أحدث الإرشادات الصحية والعروض — نيوتري شيفت',
    subjectEn: 'Nutrishift Updates',
    bodyTemplate: '<div>{{content}}</div>',
  },
};

/**
 * Pure template compiler: interpolates variables and returns localized subject and body.
 */
export function renderTemplate(
  type: NotificationType,
  data: Record<string, string> = {}
): { subject: string; body: string } {
  const entry = TEMPLATES[type];
  if (!entry) {
    return { subject: '', body: '' };
  }

  let body = entry.bodyTemplate;
  let subject = data.locale === 'en' ? entry.subjectEn : entry.subjectAr;

  for (const [key, value] of Object.entries(data)) {
    const pattern = new RegExp(`{{${key}}}`, 'g');
    body = body.replace(pattern, value || '');
    subject = subject.replace(pattern, value || '');
  }

  // Strip any optional unprovided placeholders so literal {{token}} strings never leak
  body = body.replace(/\{\{[a-zA-Z0-9_]+\}\}/g, '');
  subject = subject.replace(/\{\{[a-zA-Z0-9_]+\}\}/g, '');

  return { subject, body };
}

export interface WhatsAppAssessmentMessageInput {
  readonly patientName: string;
  readonly assessmentUrl: string;
  readonly salutation?: string | null;
  readonly formTitle?: string | null;
  readonly customMessageTemplate?: string | null;
  readonly locale?: 'ar' | 'en';
}

function interpolateMessageTokens(
  template: string,
  tokens: Record<string, string>
): string {
  let rendered = template;
  for (const [key, value] of Object.entries(tokens)) {
    const pattern = new RegExp(`\\{\\{${key}\\}\\}`, 'g');
    rendered = rendered.replace(pattern, value);
  }
  return rendered.replace(/\{\{[a-zA-Z0-9_]+\}\}/g, '').trim();
}

function resolveDefaultGreetingName(input: WhatsAppAssessmentMessageInput): string {
  const customSalutation = input.salutation?.trim();
  if (customSalutation) return customSalutation;

  const cleanName = input.patientName.trim();
  if (!cleanName) {
    return input.locale === 'en' ? 'there' : 'حضرتك';
  }
  return input.locale === 'en' ? `Mr. ${cleanName}` : `أستاذ ${cleanName}`;
}

/**
 * Renders a personalized WhatsApp assessment invitation message.
 * Uses the form's custom template when provided, otherwise falls back to a warm
 * Egyptian colloquial Arabic (or polite English) default naming the specific form.
 */
export function renderWhatsAppAssessmentMessage(
  data: WhatsAppAssessmentMessageInput
): string {
  const locale = data.locale === 'en' ? 'en' : 'ar';
  const greetingName = resolveDefaultGreetingName(data);
  const safeFormTitle =
    data.formTitle?.trim() ||
    (locale === 'en' ? 'Clinical Assessment Form' : 'استمارة التقييم');
  const safeUrl = data.assessmentUrl.trim();

  const tokens: Record<string, string> = {
    salutation: greetingName,
    patientName: data.patientName.trim() || greetingName,
    formTitle: safeFormTitle,
    assessmentUrl: safeUrl,
  };

  const customTemplate = data.customMessageTemplate?.trim();
  if (customTemplate) {
    const rendered = interpolateMessageTokens(customTemplate, tokens);
    if (safeUrl && !rendered.includes(safeUrl)) {
      return `${rendered}\n${safeUrl}`;
    }
    return rendered;
  }

  if (locale === 'en') {
    return [
      `Hello ${greetingName},`,
      `Before your upcoming session, please complete your "${safeFormTitle}" using this personalized link:`,
      safeUrl,
      'Our Nutrishift team is always here if you need any help.',
    ].join('\n');
  }

  return [
    `أهلاً بحضرتك يا ${greetingName}،`,
    `علشان نجهز لحضرتك خطة تغذية دقيقة قبل الموعد، ياريت تملى "${safeFormTitle}" من اللينك ده:`,
    safeUrl,
    'لو احتجت أي مساعدة وإنت بتملاها، فريق نيوتري شيفت موجود دايماً في خدمتك.',
  ].join('\n');
}
