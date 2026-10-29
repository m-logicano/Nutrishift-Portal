import { NextRequest, NextResponse } from 'next/server';
import { verifyGoogleTokenAndSync } from '@/lib/auth/google-sync';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const token = body?.credential || body?.accessToken;

    if (!token) {
      return NextResponse.json(
        { success: false, error: 'رمز التحقق من Google مطلوب' },
        { status: 400 }
      );
    }

    const nutriUser = await verifyGoogleTokenAndSync(token);
    if (!nutriUser) {
      return NextResponse.json(
        { success: false, error: 'تعذر التحقق من هوية Google أو بريدك الإلكتروني' },
        { status: 401 }
      );
    }

    return NextResponse.json({
      success: true,
      message: 'تم التحقق من حساب Google ومزامنته مع النظام الطبي بنجاح',
      user: {
        id: nutriUser.id,
        email: nutriUser.email,
        name: nutriUser.name,
        role: nutriUser.role,
        patient_id: nutriUser.patient_id,
        customer_id: nutriUser.customer_id,
      },
    });
  } catch (err) {
    console.error('[Google Auth Route Error]:', err);
    return NextResponse.json(
      { success: false, error: 'حدث خطأ أثناء معالجة تسجيل الدخول بحساب Google' },
      { status: 500 }
    );
  }
}
