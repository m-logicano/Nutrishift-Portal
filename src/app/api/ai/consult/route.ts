import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth/guards';
import { getPatientProfile, getPatientVitalSigns } from '@/lib/erpnext/services';
import { clinicalConsultationService } from '@/modules/ai/application/clinical-consultation.service';
import { checkAiQuota } from '@/modules/ai/quota';
import type { PlanTier } from '@/modules/subscriptions/types';
import { resolveAuthorizedTenantId } from '@/modules/tenants/application/resolve-authorized-tenant';

export const runtime = 'nodejs';

export async function POST(req: NextRequest) {
  try {
    const { patientId, userId, role, name: userName } = await requireAuth();

    const body = await req.json();
    const prompt = (body?.prompt || '').trim();

    if (!prompt || typeof prompt !== 'string' || prompt.length > 2500) {
      return NextResponse.json(
        { error: 'يرجى كتابة استفسار واضح لا يتجاوز 2500 حرف.' },
        { status: 400 }
      );
    }

    const { tenantId } = await resolveAuthorizedTenantId(req.headers);

    const tier: PlanTier | 'free' =
      role === 'admin' ? 'elite' : role === 'paid' ? 'vip' : 'free';

    const quota = await checkAiQuota(
      patientId,
      tier,
      role === 'free' ? 'none' : 'active',
      450
    );

    if (!quota.allowed) {
      return NextResponse.json(
        {
          error:
            'تم استنفاد رصيد الاستشارات الذكية المخصص لباقتك اليوم. يتم تجديد الرصيد تلقائياً كل 24 ساعة.',
          remaining: quota.remaining,
          resetAt: quota.resetAt.toISOString(),
        },
        { status: 429 }
      );
    }

    const [profile, vitals] = await Promise.all([
      getPatientProfile(patientId),
      getPatientVitalSigns(patientId),
    ]);

    const latestVital = vitals[0] || null;

    const stream = await clinicalConsultationService.streamConsultation({
      tenantId,
      userId,
      prompt,
      clinicalContext: {
        patientName: profile?.patient_name || userName,
        weight: latestVital?.weight || null,
        bmi: latestVital?.bmi || null,
        whtr: latestVital?.waist_to_height_ratio ? Number(latestVital.waist_to_height_ratio) : null,
        gender: profile?.sex || null,
      },
    });

    return new Response(stream, {
      headers: {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache, no-transform',
        Connection: 'keep-alive',
      },
    });
  } catch (err: unknown) {
    console.error('[AI Consultation Endpoint Error]:', err);
    return NextResponse.json(
      { error: 'حدث خطأ أثناء الاتصال بالمساعد الذكي. يرجى المحاولة لاحقاً.' },
      { status: 500 }
    );
  }
}
