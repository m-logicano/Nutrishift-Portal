import 'server-only';
import { GoogleGenAI } from '@google/genai';

let genAiInstance: GoogleGenAI | null = null;

function getGenAI(): GoogleGenAI {
  if (!genAiInstance) {
    const key = process.env.GEMINI_API_KEY;
    if (!key) {
      throw new Error('[Gemini AI] GEMINI_API_KEY is not configured in environment variables');
    }
    genAiInstance = new GoogleGenAI({ apiKey: key });
  }
  return genAiInstance;
}

const CLINICAL_SYSTEM_INSTRUCTION = `أنت المساعد الذكي الإكلينيكي المعتمد لعيادة نيوتري شيفت (Nutrishift Clinic).
مهمتك:
1. تقديم إرشادات غذائية علاجية قائمة على الأدلة الإكلينيكية، متوافقة مع أهداف المراجع والبيانات الحيوية (الوزن، BMI، محيط الخصر).
2. الشرح المبسط للمؤشرات الأيضية (مقاومة الإنسولين، مؤشر كتلة الجسم، نسبة الخصر إلى الطول).
3. التحدث بأسلوب مهني، مشجع، ودقيق باللغة العربية (مع تفضيل اللهجة المصرية الودودة أو الفصحى المبسطة حسب صياغة المراجع).
4. الالتزام الصارم بحدود السلامة الطبية: لا تصف أدوية صيدلانية، ولا تشخص حالات حرجة، واطلب دائماً مراجعة الطبيب المعالج للحالات الطبية المعقدة.`;

export async function streamClinicalConsultation(
  prompt: string,
  clinicalContext?: {
    patientName?: string;
    weight?: number | null;
    bmi?: number | null;
    whtr?: number | null;
    gender?: string | null;
  }
): Promise<ReadableStream<Uint8Array>> {
  const ai = getGenAI();

  let contextDescription = '';
  if (clinicalContext) {
    contextDescription = `\n[السياق السريري للمراجع المسجل بالعيادة:
الاسم: ${clinicalContext.patientName || 'مراجع نيوتري شيفت'}
الوزن الحالي: ${clinicalContext.weight ? `${clinicalContext.weight} كجم` : 'غير مسجل'}
مؤشر كتلة الجسم (BMI): ${clinicalContext.bmi || 'غير مسجل'}
نسبة الخصر للطول: ${clinicalContext.whtr || 'غير مسجل'}
الجنس: ${clinicalContext.gender || 'غير محدد'}]\n`;
  }

  const fullPrompt = `${contextDescription}سؤال واستفسار المراجع:
${prompt}`;

  const responseStream = await ai.models.generateContentStream({
    model: 'gemini-3.8-flash',
    contents: fullPrompt,
    config: {
      systemInstruction: CLINICAL_SYSTEM_INSTRUCTION,
      temperature: 0.7,
      maxOutputTokens: 2048,
    },
  });

  const encoder = new TextEncoder();

  return new ReadableStream({
    async start(controller) {
      try {
        for await (const chunk of responseStream) {
          const text = chunk.text || '';
          if (text) {
            controller.enqueue(encoder.encode(`data: ${JSON.stringify({ text })}\n\n`));
          }
        }
        controller.enqueue(encoder.encode('data: [DONE]\n\n'));
        controller.close();
      } catch (err) {
        console.error('[Gemini Stream Error]:', err);
        controller.enqueue(
          encoder.encode(`data: ${JSON.stringify({ error: 'عذراً، حدث انقطاع أثناء البث الذكي للإجابة.' })}\n\n`)
        );
        controller.close();
      }
    },
  });
}
