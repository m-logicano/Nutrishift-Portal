import type {
  IFormSchemaAdapter,
  WebhookQuestion,
  ExtractedVitals,
} from '@/config/forms/registry';
import type {
  ChiefComplaintItem,
  SymptomsComplaintSections,
} from '@/modules/assessments/domain/symptoms-complaint.types';

function parseNumber(val: unknown): number | null {
  if (typeof val === 'number' && !isNaN(val)) return val;
  if (typeof val === 'string') {
    const parsed = parseFloat(val.trim());
    if (!isNaN(parsed)) return parsed;
  }
  return null;
}

function stringOrNull(val: unknown): string | null {
  if (val === undefined || val === null) return null;
  const str = String(val).trim();
  return str.length > 0 ? str : null;
}

function normalizeStringArray(val: unknown): string[] | undefined {
  if (Array.isArray(val)) {
    const items = val.map((v) => String(v).trim()).filter(Boolean);
    return items.length > 0 ? items : undefined;
  }
  const single = stringOrNull(val);
  return single ? [single] : undefined;
}

function filterHealthyNoneValues(items: readonly string[]): string[] {
  return items.filter((item) => item.trim() !== 'لا يوجد');
}

export class SymptomsComplaintSchemaAdapter implements IFormSchemaAdapter {
  readonly adapterKey = 'symptoms_complaint_v1';
  readonly labelAr = 'محول استمارة الشكاوى والأعراض الرئيسية (3 أعراض)';
  readonly labelEn = '3-Symptoms & Chief Complaints Adapter';

  extractSections(questions: WebhookQuestion[]): SymptomsComplaintSections {
    if (!questions || questions.length === 0) {
      return {
        chiefComplaints: {
          items: [],
          totalReported: 0,
          patientGeneralRemarks: null,
        },
      };
    }

    const findQ = (pred: (id: string, name: string) => boolean) => {
      return questions.find((q) => {
        const idLower = (q.id || '').toLowerCase();
        const nameLower = (q.name || '').toLowerCase();
        return pred(idLower, nameLower);
      });
    };

    const items: ChiefComplaintItem[] = [];

    for (let i = 1; i <= 3; i++) {
      const idxStr = String(i);
      const arOrdinal = i === 1 ? 'اول' : i === 2 ? 'ثان' : 'ثالث';

      const symptomQ = findQ(
        (id, name) =>
          (id.includes(`symptom_${idxStr}`) ||
            id.includes(`complaint_${idxStr}`) ||
            (id.includes(idxStr) && (id.includes('symptom') || id.includes('complaint'))) ||
            (i === 1 &&
              (name.includes('الشكوى الرئيسية') ||
                name.includes('main complaint') ||
                id === 'ouhs2pcmq2wlijdwzm8m6v')) ||
            ((name.includes('شكوى') ||
              name.includes('عرض') ||
              name.includes('symptom') ||
              name.includes('complaint')) &&
              (name.includes(idxStr) || name.includes(arOrdinal)))) &&
          !name.includes('شدة') &&
          !name.includes('مدة') &&
          !name.includes('عوامل')
      );

      const symptomText = stringOrNull(symptomQ?.value);
      if (!symptomText) continue;

      const severityQ = findQ(
        (id, name) =>
          id.includes(`severity_${idxStr}`) ||
          (id.includes(idxStr) && (id.includes('severity') || id.includes('scale'))) ||
          ((name.includes('شدة') ||
            name.includes('درجة') ||
            name.includes('severity') ||
            name.includes('scale')) &&
            (name.includes(idxStr) || name.includes(arOrdinal)))
      );

      const durationQ = findQ(
        (id, name) =>
          id.includes(`duration_${idxStr}`) ||
          (id.includes(idxStr) && id.includes('duration')) ||
          ((name.includes('مدة') ||
            name.includes('استمرار') ||
            name.includes('duration') ||
            name.includes('منذ')) &&
            (name.includes(idxStr) || name.includes(arOrdinal)))
      );

      const triggersQ = findQ(
        (id, name) =>
          id.includes(`trigger_${idxStr}`) ||
          id.includes(`aggravat_${idxStr}`) ||
          (id.includes(idxStr) && (id.includes('trigger') || id.includes('aggravat'))) ||
          ((name.includes('مفاقم') ||
            name.includes('مسبب') ||
            name.includes('يزيد') ||
            name.includes('trigger') ||
            name.includes('aggravat')) &&
            (name.includes(idxStr) || name.includes(arOrdinal)))
      );

      const relievingQ = findQ(
        (id, name) =>
          id.includes(`reliev_${idxStr}`) ||
          (id.includes(idxStr) && id.includes('reliev')) ||
          ((name.includes('يخفف') || name.includes('تحسن') || name.includes('reliev')) &&
            (name.includes(idxStr) || name.includes(arOrdinal)))
      );

      const notesQ = findQ(
        (id, name) =>
          id.includes(`note_${idxStr}`) ||
          (id.includes(idxStr) && (id.includes('note') || id.includes('detail'))) ||
          ((name.includes('ملاحظ') || name.includes('تفاصيل') || name.includes('detail')) &&
            (name.includes(idxStr) || name.includes(arOrdinal)))
      );

      let parsedSeverity: number | string | null = null;
      if (severityQ?.value !== undefined && severityQ?.value !== null) {
        const num = parseNumber(severityQ.value);
        parsedSeverity = num !== null ? num : String(severityQ.value).trim();
      }

      items.push({
        order: i,
        symptom: symptomText,
        severity: parsedSeverity,
        duration: stringOrNull(durationQ?.value),
        aggravatingFactors: stringOrNull(triggersQ?.value),
        relievingFactors: stringOrNull(relievingQ?.value),
        notes: stringOrNull(notesQ?.value),
      });
    }

    // Live 5-step Fillout aevNFNY2Gcus canonical sections extraction
    const codeVal = stringOrNull(
      findQ((id, name) => id === 'code' || name === 'الكود' || name.includes('كود المتابعة'))?.value
    );
    const nameVal = stringOrNull(
      findQ((id, name) => id === 'fullname' || id === 'name' || name === 'الاسم' || name.includes('الاسم بالكامل'))?.value
    );
    const emailVal = stringOrNull(
      findQ((id, name) => id === 'email' || name.includes('البريد الإلكتروني'))?.value
    );
    const phoneVal = stringOrNull(
      findQ((id, name) => id === 'phone' || name.includes('رقم الهاتف'))?.value
    );
    const mainComplaintVal = stringOrNull(
      findQ((id, name) => id === 'maincomplaint' || name.includes('الشكوى الرئيسية'))?.value
    );

    const personalAndComplaint: Record<string, unknown> = {};
    if (codeVal) personalAndComplaint.code = codeVal;
    if (nameVal) personalAndComplaint.fullName = nameVal;
    if (emailVal) personalAndComplaint.email = emailVal;
    if (phoneVal) personalAndComplaint.phone = phoneVal;
    if (mainComplaintVal) personalAndComplaint.mainComplaint = mainComplaintVal;

    const anemiaArr = normalizeStringArray(
      findQ((id, name) => id === 'anemiasymptoms' || name.includes('الأنيميا'))?.value
    );
    const anemiaSection = anemiaArr ? { anemiaSymptoms: anemiaArr } : undefined;

    const muscleArr = normalizeStringArray(
      findQ((id, name) => id === 'musclebonepain' || name.includes('عضلات') || name.includes('عظام'))?.value
    );
    const musculoskeletalSection = muscleArr ? { muscleBonePain: muscleArr } : undefined;

    const hasGiVal = stringOrNull(
      findQ((id, name) => id === 'hasgiproblems' || name.includes('جهازك الهضمي') || name.includes('مشاكل أو تعب في جهازك الهضمي'))?.value
    );
    const giListArr = normalizeStringArray(
      findQ((id, name) => id === 'gisymptomschecklist' || name.includes('علم على كل الأعراض') || name.includes('الجهاز الهضمي والقولون - الأعراض'))?.value
    );
    const postMealCrampsVal = stringOrNull(
      findQ((id, name) => id === 'postmealcramps' || name.includes('مغص أو تقلصات بعد الأكل'))?.value
    );
    const urgentBowelVal = stringOrNull(
      findQ((id, name) => id === 'urgentboweldesire' || name.includes('رغبة ملحة ومفاجئة'))?.value
    );

    const giColonHealth: Record<string, unknown> = {};
    if (hasGiVal) giColonHealth.hasGiProblems = hasGiVal;
    if (giListArr && hasGiVal !== 'لا') giColonHealth.giSymptomsChecklist = giListArr;
    if (postMealCrampsVal && hasGiVal !== 'لا') giColonHealth.postMealCramps = postMealCrampsVal;
    if (urgentBowelVal && hasGiVal !== 'لا') giColonHealth.urgentBowelDesire = urgentBowelVal;

    const hasUrinaryVal = stringOrNull(
      findQ((id, name) => id === 'hasurinaryproblems' || name.includes('أعراض في البول'))?.value
    );
    const urineColorVal = stringOrNull(
      findQ((id, name) => id === 'usualurinecolor' || name.includes('لون البول'))?.value
    );
    const dysuriaVal = stringOrNull(
      findQ((id, name) => id === 'dysuriapain' || name.includes('حرقان أو ألم أثناء التبول'))?.value
    );

    const kidneyUrinaryHealth: Record<string, unknown> = {};
    if (hasUrinaryVal) kidneyUrinaryHealth.hasUrinaryProblems = hasUrinaryVal;
    if (urineColorVal) kidneyUrinaryHealth.usualUrineColor = urineColorVal;
    if (dysuriaVal) kidneyUrinaryHealth.dysuriaPain = dysuriaVal;

    // Harvest positive screening categories into chiefComplaints while excluding 'لا يوجد'
    if (items.length < 3) {
      const categorySources = [
        { labelPrefix: 'أعراض الجهاز الهضمي والقولون', values: giListArr },
        { labelPrefix: 'أعراض الأنيميا', values: anemiaArr },
        { labelPrefix: 'أعراض العضلات والعظام', values: muscleArr },
        {
          labelPrefix: 'أعراض الجهاز البولي',
          values: hasUrinaryVal === 'نعم' || dysuriaVal === 'نعم' ? ['أعراض بولية / حرقان'] : undefined,
        },
      ];

      for (const cat of categorySources) {
        if (items.length >= 3 || !cat.values) break;
        const positives = filterHealthyNoneValues(cat.values);
        if (positives.length === 0) continue;

        const listText = positives.join('، ');
        if (!items.some((it) => it.symptom.includes(listText))) {
          items.push({
            order: (items.length + 1) as 1 | 2 | 3,
            symptom: `${cat.labelPrefix}: ${listText}`,
            severity: null,
            duration: null,
            aggravatingFactors: null,
            relievingFactors: null,
            notes: null,
          });
        }
      }
    }

    const remarksQ = findQ(
      (id, name) =>
        (id.includes('general_remarks') ||
          id === 'q_notes' ||
          name.includes('ملاحظات إضافية') ||
          name.includes('ملاحظات للطبيب') ||
          name.includes('general remarks') ||
          name.includes('additional comments')) &&
        !name.includes('1') &&
        !name.includes('2') &&
        !name.includes('3')
    );

    const genericQA: Record<string, unknown> = {};
    for (const q of questions) {
      if (q.value !== undefined && q.value !== null) {
        genericQA[q.name || q.id] = q.value;
      }
    }

    return {
      chiefComplaints: {
        items,
        totalReported: items.length,
        patientGeneralRemarks: stringOrNull(remarksQ?.value),
      },
      ...(Object.keys(personalAndComplaint).length > 0
        ? { personal_and_complaint: personalAndComplaint }
        : {}),
      ...(anemiaSection ? { anemia_symptoms: anemiaSection } : {}),
      ...(musculoskeletalSection ? { musculoskeletal_symptoms: musculoskeletalSection } : {}),
      ...(Object.keys(giColonHealth).length > 0 ? { gi_colon_health: giColonHealth } : {}),
      ...(Object.keys(kidneyUrinaryHealth).length > 0
        ? { kidney_urinary_health: kidneyUrinaryHealth }
        : {}),
      vitals: this.extractVitals(questions),
      genericQA,
    };
  }

  extractVitals(questions: WebhookQuestion[]): ExtractedVitals {
    const vitals: ExtractedVitals = {
      heightCm: null,
      weightKg: null,
      age: null,
      gender: null,
    };

    if (!questions) return vitals;

    for (const q of questions) {
      const lower = (q.name || '').toLowerCase();
      const val = q.value;
      if (val === undefined || val === null) continue;

      if (lower.includes('طول') || lower.includes('height')) {
        const num = parseNumber(val);
        if (num && num > 40 && num < 250) vitals.heightCm = num;
      } else if (lower.includes('وزن') || lower.includes('weight')) {
        const num = parseNumber(val);
        if (num && num > 20 && num < 350) vitals.weightKg = num;
      } else if (lower.includes('عمر') || lower.includes('سن') || lower.includes('age')) {
        const num = parseNumber(val);
        if (num && num > 0 && num < 120) vitals.age = num;
      } else if (lower.includes('نوع') || lower.includes('جنس') || lower.includes('gender')) {
        const s = String(val).toLowerCase();
        if (s.includes('ذكر') || s.includes('male')) vitals.gender = 'Male';
        else if (s.includes('أنثى') || lower.includes('انثى') || s.includes('female')) vitals.gender = 'Female';
      }
    }

    return vitals;
  }

  computeCompleteness(questions: WebhookQuestion[]): number {
    if (!questions || questions.length === 0) return 0;
    const answered = questions.filter(
      (q) => q.value !== undefined && q.value !== null && String(q.value).trim() !== ''
    ).length;
    return Math.round((answered / questions.length) * 100);
  }
}
