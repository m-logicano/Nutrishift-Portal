import { AI_CONFIG } from '@/config/ai';
import { aiGatewayService, type AIGatewayService } from './ai-gateway.service';

export interface ClinicalConsultationInput {
  readonly tenantId: string;
  readonly userId?: string;
  readonly profileKey?: string;
  readonly prompt: string;
  readonly clinicalContext?: {
    readonly patientName?: string;
    readonly weight?: number | null;
    readonly bmi?: number | null;
    readonly whtr?: number | null;
    readonly gender?: string | null;
  };
}

function buildClinicalConsultationPrompt(
  prompt: string,
  clinicalContext?: ClinicalConsultationInput['clinicalContext']
): string {
  if (!clinicalContext) {
    return `سؤال واستفسار المراجع:\n${prompt}`;
  }

  const contextDescription = `\n[السياق السريري للمراجع المسجل بالعيادة:
الاسم: ${clinicalContext.patientName || 'مراجع نيوتري شيفت'}
الوزن الحالي: ${clinicalContext.weight ? `${clinicalContext.weight} كجم` : 'غير مسجل'}
مؤشر كتلة الجسم (BMI): ${clinicalContext.bmi || 'غير مسجل'}
نسبة الخصر للطول: ${clinicalContext.whtr || 'غير مسجل'}
الجنس: ${clinicalContext.gender || 'غير محدد'}]\n`;

  return `${contextDescription}سؤال واستفسار المراجع:\n${prompt}`;
}

export class ClinicalConsultationService {
  constructor(private readonly gateway: Pick<AIGatewayService, 'streamChat'> = aiGatewayService) {}

  streamConsultation(input: ClinicalConsultationInput): Promise<ReadableStream<Uint8Array>> {
    const fullPrompt = buildClinicalConsultationPrompt(input.prompt, input.clinicalContext);
    return this.gateway.streamChat({
      tenantId: input.tenantId,
      userId: input.userId,
      profileKey: input.profileKey ?? AI_CONFIG.profileKeys.clinicalConsultChat,
      requiredCapabilities: ['chat_stream'],
      messages: [{ role: 'user', content: fullPrompt }],
    });
  }
}

export const clinicalConsultationService = new ClinicalConsultationService();
