import { NextRequest, NextResponse } from 'next/server';
import { webhookCorrelatorService } from '@/modules/workflows/application/webhook-correlator.service';

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ correlationKey: string }> }
): Promise<NextResponse> {
  try {
    const { correlationKey } = await context.params;

    if (!correlationKey || !correlationKey.startsWith('cor_')) {
      return NextResponse.json({ error: 'Invalid correlation key format' }, { status: 400 });
    }

    let payload: Record<string, unknown> = {};
    const text = await request.text();
    if (text) {
      try {
        payload = JSON.parse(text);
      } catch {
        payload = { rawBody: text };
      }
    }

    const result = await webhookCorrelatorService.handleIncomingWebhook(correlationKey, payload);

    return NextResponse.json({
      success: true,
      message: 'Workflow webhook processed and resumed successfully',
      instanceId: result.instanceId,
    });
  } catch (error) {
    console.error('[Workflow Webhook Route Error]:', error);
    return NextResponse.json({ error: (error as Error).message }, { status: 400 });
  }
}
