import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { resetERPNextPassword } from '@/lib/erpnext/services';

const ForgotSchema = z.object({
  email: z.string().email('يرجى إدخال بريد إلكتروني صحيح'),
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = ForgotSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: 'يرجى إدخال بريد إلكتروني صحيح' },
        { status: 400 }
      );
    }

    const { email } = parsed.data;

    // Send reset instructions via ERPNext
    await resetERPNextPassword(email);

    return NextResponse.json({
      success: true,
      message: 'تم إرسال تعليمات استعادة كلمة المرور إلى بريدك الإلكتروني بنجاح',
    });
  } catch (err) {
    console.error('[Forgot Password API Error]:', err);
    return NextResponse.json(
      { success: false, error: 'تعذر معالجة طلب استعادة كلمة المرور حالياً' },
      { status: 500 }
    );
  }
}
