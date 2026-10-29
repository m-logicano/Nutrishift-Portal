import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createERPNextUserWithPassword } from '@/lib/erpnext/services';
import { findOrCreateGhostMember } from '@/lib/ghost/admin';

const RegisterSchema = z.object({
  name: z.string().min(2, 'الاسم يجب أن لا يقل عن حرفين'),
  email: z.string().email('يرجى إدخال بريد إلكتروني صحيح'),
  password: z.string().min(6, 'كلمة المرور يجب أن لا تقل عن 6 أحرف أو أرقام'),
  phone: z.string().optional().default(''),
  country: z.string().optional().default('مصر'),
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = RegisterSchema.safeParse(body);

    if (!parsed.success) {
      const firstError = parsed.error.issues[0]?.message || 'بيانات التسجيل غير مكتملة';
      return NextResponse.json({ success: false, error: firstError }, { status: 400 });
    }

    const { name, email, password, phone, country } = parsed.data;

    // 1. Create or sync User, Customer, and Patient in ERPNext (Source of Truth)
    const erpResult = await createERPNextUserWithPassword({
      name,
      email,
      password,
      phone,
      country,
    });

    if (!erpResult.success) {
      return NextResponse.json(
        { success: false, error: erpResult.error || 'تعذر إنشاء الحساب في النظام الطبي' },
        { status: 400 }
      );
    }

    // 2. Provision or sync Member in Ghost CMS (Background non-blocking)
    findOrCreateGhostMember({
      email,
      name,
      note: `الهاتف: ${phone || 'غير مسجل'} | الدولة: ${country} | مريض: ${erpResult.patient?.name || 'جديد'}`,
      labels: ['Portal-User', 'Website-Signup', country],
    }).catch((e) => console.warn('[Register Route] Ghost member provision notice:', e));

    return NextResponse.json({
      success: true,
      message: 'تم إنشاء الحساب بنجاح',
      user: {
        email,
        name,
        patient_id: erpResult.patient?.name || '',
      },
    });
  } catch (err) {
    console.error('[Register API Error]:', err);
    return NextResponse.json(
      { success: false, error: 'حدث خطأ غير متوقع أثناء معالجة الطلب' },
      { status: 500 }
    );
  }
}
