import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth/guards';
import { checkAiQuota } from '@/modules/ai/quota';
import { streamClinicalConsultation } from '@/modules/ai/gemini';
import { getPatientVitalSigns, getPatientProfile } from '@/lib/erpnext/services';
import type { PlanTier } from '@/modules/subscriptions/types';

export const runtime = 'nodejs';

export async function POST(req: NextRequest) {
  try {
    const { patientId, role, name: userName } = await requireAuth();

    const body = await req.json();
    const prompt = (body?.prompt || '').trim();

    if (!prompt || typeof prompt !== 'string' || prompt.length > 2500) {
      return NextResponse.json(
        { error: 'يرجى كتابة استفسار واضح لا يتجاوز 2500 حرف.' },
        { status: 400 }
      );
    }

    // Determine plan tier for token bucket allocation
    const tier: PlanTier | 'free' =
      role === 'admin' ? 'elite' : role === 'paid' ? 'vip' : 'free';

    // 1. Enforce Token Quota Guardrail in Redis
    const quota = await checkAiQuota(
      patientId,
      tier,
      role === 'free' ? 'none' : 'active',
      450 // Estimated tokens per consultation turn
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

    // 2. Fetch live clinical context from ERPNext
    const [profile, vitals] = await Promise.all([
      getPatientProfile(patientId),
      getPatientVitalSigns(patientId),
    ]);

    const latestVital = vitals[0] || null;

    // 3. Initiate SSE Web Stream
    const stream = await streamClinicalConsultation(prompt, {
      patientName: profile?.patient_name || userName,
      weight: latestVital?.weight || null,
      bmi: latestVital?.bmi || null,
      whtr: latestVital?.waist_to_height_ratio ? Number(latestVital.waist_to_height_ratio) : null,
      gender: profile?.sex || null,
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
