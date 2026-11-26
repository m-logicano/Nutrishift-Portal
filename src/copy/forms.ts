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
  },
};

export function getFormFieldsCopy(locale: 'ar' | 'en'): FormFieldCopy {
  return FORM_FIELDS_COPY[locale];
}
