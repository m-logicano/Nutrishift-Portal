export interface FormFieldCopy {
  phone: {
    label: string;
    searchPlaceholder: string;
    searchNotFound: string;
    hintEgypt: string;
    hintInternational: string;
    requiredError: string;
    invalidEgyptError: string;
    invalidInternationalError: string;
  };
  location: {
    countryLabel: string;
    governorateLabel: string;
    governoratePlaceholder: string;
    governorateInputPlaceholder: string;
    cityLabel: string;
    citySearchPlaceholder: string;
    cityInputPlaceholder: string;
    noMatchesHint: string;
    useCustomCityPrefix: string;
    optionalTag: string;
    addressLine1Label: string;
    addressLine1Placeholder: string;
  };
  gender: {
    label: string;
    femaleLabel: string;
    maleLabel: string;
  };
  date: {
    placeholder: string;
    invalidDobError: string;
    futureDobError: string;
  };
  insurance: {
    companyLabel: string;
    companyPlaceholder: string;
    companySearchPlaceholder: string;
    companyNoneOption: string;
    companyEmptyMessage: string;
    planLabel: string;
    planPlaceholder: string;
    planDisabledPlaceholder: string;
    planSearchPlaceholder: string;
    planEmptyMessage: string;
    clearLabel: string;
    typeBadges: {
      Insurance: string;
      TPA: string;
      Syndicate: string;
      Corporate: string;
      Government: string;
    };
    plansCount: (count: number) => string;
  };
}

export const FORM_FIELDS_COPY: Record<'ar' | 'en', FormFieldCopy> = {
  ar: {
    phone: {
      label: 'رقم الهاتف المحمول (واتساب)',
      searchPlaceholder: 'ابحث عن الدولة...',
      searchNotFound: 'لم يتم العثور على الدولة',
      hintEgypt: 'رقم محمول مصري مكون من 11 رقماً (010، 011، 012، 015)',
      hintInternational: 'رقم هاتف دولي صالح متوافق مع كود الدولة المحدد',
      requiredError: 'رقم الهاتف مطلوب.',
      invalidEgyptError: 'يرجى إدخال رقم محمول مصري صحيح (11 رقماً يبدأ بـ 010 أو 011 أو 012 أو 015).',
      invalidInternationalError: 'يرجى إدخال رقم هاتف دولي صحيح متوافق مع كود الدولة.',
    },
    location: {
      countryLabel: 'دولة الإقامة',
      governorateLabel: 'المحافظة / المنطقة',
      governoratePlaceholder: 'اختر المحافظة أو المنطقة...',
      governorateInputPlaceholder: 'أدخل اسم المحافظة أو المنطقة',
      cityLabel: 'المدينة / الحي',
      citySearchPlaceholder: 'ابحث أو اختر المدينة / الحي...',
      cityInputPlaceholder: 'أدخل اسم المدينة أو الحي',
      noMatchesHint: 'لا توجد نتائج مطابقة — يمكنك حفظ ما كتبته كاسم حي أو منطقة مخصصة',
      useCustomCityPrefix: 'استخدام:',
      optionalTag: '(اختياري)',
      addressLine1Label: 'العنوان التفصيلي',
      addressLine1Placeholder: 'اسم الشارع، رقم العمارة، الشقة، علامة مميزة',
    },
    gender: {
      label: 'النوع (الجنس)',
      femaleLabel: 'أنثى',
      maleLabel: 'ذكر',
    },
    date: {
      placeholder: 'DD/MM/YYYY',
      invalidDobError: 'يرجى إدخال تاريخ ميلاد صحيح (DD/MM/YYYY).',
      futureDobError: 'تاريخ الميلاد لا يمكن أن يكون في المستقبل.',
    },
    insurance: {
      companyLabel: 'جهة / شركة التأمين',
      companyPlaceholder: 'اختر شركة التأمين من النظام...',
      companySearchPlaceholder: 'ابحث باسم الشركة، الإنجليزية، أو الكود...',
      companyNoneOption: 'بدون تأمين (كشف نقدي)',
      companyEmptyMessage: 'لا توجد شركة تأمين مطابقة لـ',
      planLabel: 'الفئة / الخطة التأمينية',
      planPlaceholder: 'اختر الفئة أو الخطة المعتمدة...',
      planDisabledPlaceholder: 'اختر جهة التأمين أولاً',
      planSearchPlaceholder: 'ابحث باسم الفئة أو الخطة...',
      planEmptyMessage: 'لا توجد خطط مطابقة لـ',
      clearLabel: 'مسح الاختيار',
      typeBadges: {
        Insurance: 'شركة تأمين',
        TPA: 'TPA إدارة مطالبات',
        Syndicate: 'نقابة',
        Corporate: 'تعاقد شركة',
        Government: 'حكومي',
      },
      plansCount: (count: number) => `${count} خطة`,
    },
  },
  en: {
    phone: {
      label: 'Mobile Number (WhatsApp)',
      searchPlaceholder: 'Search country...',
      searchNotFound: 'No country found',
      hintEgypt: '11-digit Egyptian mobile number (010, 011, 012, 015)',
      hintInternational: 'Valid international mobile number matching the selected country code',
      requiredError: 'Mobile number is required.',
      invalidEgyptError: 'Please enter a valid 11-digit Egyptian mobile number (010, 011, 012, or 015).',
      invalidInternationalError: 'Please enter a valid mobile number for the selected country.',
    },
    location: {
      countryLabel: 'Country of Residence',
      governorateLabel: 'Governorate / Region',
      governoratePlaceholder: 'Select governorate or region...',
      governorateInputPlaceholder: 'Enter governorate or region',
      cityLabel: 'City / District',
      citySearchPlaceholder: 'Search or select city / district...',
      cityInputPlaceholder: 'Enter city or neighborhood',
      noMatchesHint: 'No curated match — you can keep typing a custom city or compound name',
      useCustomCityPrefix: 'Use custom:',
      optionalTag: '(Optional)',
      addressLine1Label: 'Street Address',
      addressLine1Placeholder: 'Street name, building no., apartment, landmark',
    },
    gender: {
      label: 'Gender',
      femaleLabel: 'Female',
      maleLabel: 'Male',
    },
    date: {
      placeholder: 'DD/MM/YYYY',
      invalidDobError: 'Please enter a valid date of birth (DD/MM/YYYY).',
      futureDobError: 'Date of birth cannot be in the future.',
    },
    insurance: {
      companyLabel: 'Insurance Payor / Company',
      companyPlaceholder: 'Select insurance payor from system...',
      companySearchPlaceholder: 'Search by Arabic, English, or code...',
      companyNoneOption: 'No Insurance (Cash)',
      companyEmptyMessage: 'No matching insurance payor for',
      planLabel: 'Insurance Plan / Tier',
      planPlaceholder: 'Select approved plan or tier...',
      planDisabledPlaceholder: 'Select insurance payor first',
      planSearchPlaceholder: 'Search plan or tier...',
      planEmptyMessage: 'No matching plan for',
      clearLabel: 'Clear selection',
      typeBadges: {
        Insurance: 'Insurer',
        TPA: 'TPA',
        Syndicate: 'Syndicate',
        Corporate: 'Corporate',
        Government: 'Government',
      },
      plansCount: (count: number) => `${count} plans`,
    },
  },
};

export function getFormFieldsCopy(locale: 'ar' | 'en'): FormFieldCopy {
  return FORM_FIELDS_COPY[locale];
}
