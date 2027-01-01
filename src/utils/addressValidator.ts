/**
 * 100% free, zero-API-key Egyptian phone & delivery address verification utilities.
 * Combines strict client-side anti-gibberish / cross-governorate checks with
 * live OpenStreetMap Nominatim verification (countrycodes=eg).
 */

export interface StructuredAddressInput {
  governorate: string;
  cityArea: string;
  street: string;
  building: string;
  apartment: string;
  landmark: string;
}

export interface AddressFieldErrors {
  cityArea?: string;
  street?: string;
  building?: string;
  apartment?: string;
  landmark?: string;
  governorate?: string;
}

export type OsmVerificationStatus = 'idle' | 'checking' | 'verified' | 'mismatch' | 'not_found' | 'unavailable';

export interface OsmVerificationResult {
  status: OsmVerificationStatus;
  displayName?: string;
  matchedGovernorate?: string;
  lat?: number;
  lon?: number;
  osmUrl?: string;
  message: string;
  /** Whether the street itself matched (true) or only the district/city matched (false) */
  streetMatched?: boolean;
}

const ARABIC_DIGIT_MAP: Record<string, string> = {
  '٠': '0',
  '١': '1',
  '٢': '2',
  '٣': '3',
  '٤': '4',
  '٥': '5',
  '٦': '6',
  '٧': '7',
  '٨': '8',
  '٩': '9',
  '۰': '0',
  '۱': '1',
  '۲': '2',
  '۳': '3',
  '۴': '4',
  '۵': '5',
  '۶': '6',
  '۷': '7',
  '۸': '8',
  '۹': '9',
};

export function normalizeDigits(value: string): string {
  return value.replace(/[٠-٩۰-۹]/g, (ch) => ARABIC_DIGIT_MAP[ch] ?? ch);
}

function normalizeArabicText(value: string): string {
  return normalizeDigits(value)
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '') // diacritics & tatweel
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Strict Egyptian mobile number validator.
 * Accepts: 010/011/012/015 + 8 digits (with optional +2 / 002 / spaces / dashes).
 * Rejects repeated or sequential fake numbers.
 */
export function validateEgyptianPhone(raw: string): {
  valid: boolean;
  normalized: string;
  error?: string;
} {
  const digitsOnly = normalizeDigits(raw).replace(/[^\d+]/g, '');
  let cleaned = digitsOnly.replace(/^\+/, '');
  if (cleaned.startsWith('002')) cleaned = cleaned.slice(3);
  else if (cleaned.startsWith('20') && cleaned.length === 12) cleaned = cleaned.slice(1);
  else if (cleaned.startsWith('2') && cleaned.length === 12) cleaned = cleaned.slice(1);

  if (!/^01[0125]\d{8}$/.test(cleaned)) {
    return {
      valid: false,
      normalized: cleaned,
      error: 'يرجى إدخال رقم موبايل مصري صحيح مكون من 11 رقم ويبدأ بـ 010 أو 011 أو 012 أو 015.',
    };
  }

  const tail = cleaned.slice(3);
  const fakePatterns = new Set([
    '00000000',
    '11111111',
    '22222222',
    '33333333',
    '44444444',
    '55555555',
    '66666666',
    '77777777',
    '88888888',
    '99999999',
    '12345678',
    '87654321',
    '01234567',
    '98765432',
    '12121212',
    '01010101',
    '10101010',
  ]);
  if (fakePatterns.has(tail) || /(.)\1{6,}/.test(cleaned)) {
    return {
      valid: false,
      normalized: cleaned,
      error: 'رقم الموبايل يبدو غير حقيقي (أرقام مكررة أو متسلسلة). يرجى كتابة رقمك الفعلي.',
    };
  }

  return { valid: true, normalized: cleaned };
}

const BANNED_PLACEHOLDERS = [
  'test',
  'testing',
  'fake',
  'none',
  'null',
  'undefined',
  'asdf',
  'asdfg',
  'qwer',
  'qwerty',
  'zxcv',
  'zxcvb',
  'hjkl',
  'abcd',
  'abcde',
  'xxx',
  'xxxx',
  'blah',
  'dummy',
  'no address',
  'somewhere',
  'home',
  'street',
  'address',
  'تجربه',
  'تيست',
  'تست',
  'وهمي',
  'بدون',
  'لا يوجد',
  'لايوجد',
  'مفيش',
  'مافيش',
  'اي حاجه',
  'اي مكان',
  'اي شارع',
  'مش مهم',
  'مش عارف',
  'معرفش',
  'غير معروف',
  'ضصثق',
  'ضصثقف',
  'شسيب',
  'شسيبل',
  'ئءؤر',
  'لاتن',
  'هنا',
  'البيت',
  'المنزل',
  'الشارع',
  'عنوان',
  'العنوان',
];

const KEYBOARD_MASH_SUBSTRINGS = [
  'asdf',
  'qwer',
  'zxcv',
  'hjkl',
  'uiop',
  'fghj',
  'dfgh',
  'ghjk',
  'ضصثق',
  'شسيب',
  'سيبل',
  'يبلات',
  'ئءؤر',
  'ؤرلاى',
  'رلاىة',
  'تنمكط',
];

export function isGibberishText(raw: string, minLetters = 3): boolean {
  const cleaned = normalizeArabicText(raw);
  if (!cleaned) return true;

  // Exact match or stripped-punctuation match against fake/placeholder terms
  const stripped = cleaned.replace(/[^\u0621-\u064Aa-z0-9\s]/g, '').trim();
  if (BANNED_PLACEHOLDERS.includes(stripped)) return true;

  // Single word matches a common placeholder
  const words = stripped.split(/\s+/).filter(Boolean);
  if (
    words.length === 1 &&
    ['شارع', 'حي', 'مدينه', 'منطقه', 'مصر', 'عماره', 'بيت', 'منزل', 'شقه', 'دور', 'ok', 'hi'].includes(
      words[0]
    )
  ) {
    return true;
  }

  // Must have enough actual Arabic or English letters
  const letters = stripped.match(/[\u0621-\u064Aa-z]/g) || [];
  if (letters.length < minLetters) return true;

  // Repeated identical character 4+ times in a row (e.g., "اااا", "ssss")
  if (/(.)\1{3,}/.test(stripped)) return true;

  // Keyboard mash sequences
  for (const seq of KEYBOARD_MASH_SUBSTRINGS) {
    if (stripped.includes(seq)) return true;
  }

  // Extreme low character diversity (e.g., "اباباباب" or "abababab")
  if (letters.length >= 6) {
    const uniqueLetters = new Set(letters).size;
    if (uniqueLetters <= 2) return true;
    if (letters.length >= 10 && uniqueLetters <= 3) return true;
  }

  // Latin gibberish heuristic: long pure-ASCII word without vowels
  const latinWords = stripped.match(/[a-z]{6,}/g) || [];
  for (const w of latinWords) {
    if (!/[aeiouy]/.test(w)) return true;
    if (/[^aeiouy]{6,}/.test(w)) return true;
  }

  // Repeated single letter spam like "ا ا ا ا"
  if (words.length >= 3 && words.every((w) => w.length <= 1)) return true;

  return false;
}

/**
 * Egyptian governorates with normalized aliases and major city/district clues
 * used to detect mismatched governorate selection locally and from OSM responses.
 */
const GOVERNORATE_ALIASES: { name: string; aliases: string[] }[] = [
  {
    name: 'القاهرة',
    aliases: [
      'القاهره',
      'cairo',
      'مدينه نصر',
      'nasr city',
      'مصر الجديده',
      'heliopolis',
      'المعادي',
      'maadi',
      'التجمع',
      'القاهره الجديده',
      'new cairo',
      'مدينتي',
      'الرحاب',
      'الشروق',
      'بدر',
      'حلوان',
      'الزمالك',
      'جاردن سيتي',
      'المقطم',
      'العباسيه',
      'عين شمس',
      'المطريه',
      'شبرا مصر',
      'روض الفرج',
      'وسط البلد',
      'باب الشعريه',
      'السيده زينب',
      'الزيتون',
      'حدائق القبه',
      'دار السلام',
      'المرج',
      'السلام',
      'النزهه',
      'زهراء المعادي',
      'العاصمه الاداريه',
    ],
  },
  {
    name: 'الجيزة',
    aliases: [
      'الجيزه',
      'giza',
      'الدقي',
      'dokki',
      'المهندسين',
      'mohandessin',
      'العجوزه',
      'الهرم',
      'فيصل',
      '6 اكتوبر',
      'السادس من اكتوبر',
      'اكتوبر',
      'october',
      'الشيخ زايد',
      'sheikh zayed',
      'زايد',
      'امبابه',
      'الوراق',
      'بولاق الدكرور',
      'العمرانيه',
      'حدائق الاهرام',
      'المريوطيه',
      'البدرشين',
      'العياط',
      'الحوامديه',
      'كرداسه',
      'اوسيم',
      'الصف',
      'اطفيح',
    ],
  },
  {
    name: 'الإسكندرية',
    aliases: [
      'الاسكندريه',
      'اسكندريه',
      'alexandria',
      'سموحه',
      'سيدي جابر',
      'سيدي بشر',
      'ميامي',
      'المنتزه',
      'ستانلي',
      'جليم',
      'لوران',
      'رشدي',
      'كفر عبده',
      'العجمي',
      'البيطاش',
      'الهانوفيل',
      'العصافره',
      'المعموره',
      'ابوقير',
      'ابو قير',
      'برج العرب',
      'محرم بك',
      'المنشيه',
      'محطه الرمل',
      'الورديان',
      'الدخيله',
      'كينج مريوط',
      'السيوف',
    ],
  },
  {
    name: 'القليوبية',
    aliases: [
      'القليوبيه',
      'qalyubia',
      'بنها',
      'شبرا الخيمه',
      'قليوب',
      'الخانكه',
      'العبور',
      'قها',
      'طوخ',
      'القناطر الخيريه',
      'شبين القناطر',
      'كفر شكر',
      'الخصوص',
    ],
  },
  {
    name: 'الشرقية',
    aliases: [
      'الشرقيه',
      'sharqia',
      'الزقازيق',
      'العاشر من رمضان',
      'بلبيس',
      'منيا القمح',
      'فاقوس',
      'ابوحماد',
      'ابو حماد',
      'ابو كبير',
      'ههيا',
      'كفر صقر',
      'الحسينيه',
      'ديرب نجم',
    ],
  },
  {
    name: 'الدقهلية',
    aliases: [
      'الدقهليه',
      'dakahlia',
      'المنصوره',
      'طلخا',
      'ميت غمر',
      'دكرنس',
      'اجا',
      'السنبلاوين',
      'بلقاس',
      'شربين',
      'المنزله',
      'المطريه دقهليه',
      'جمصه',
      'تمي الامديد',
    ],
  },
  {
    name: 'الغربية',
    aliases: ['الغربيه', 'gharbia', 'طنطا', 'المحله الكبري', 'المحله', 'كفر الزيات', 'زفتي', 'السنطه', 'بسيون', 'قطور', 'سمنود'],
  },
  {
    name: 'المنوفية',
    aliases: ['المنوفيه', 'monufia', 'شبين الكوم', 'السادات', 'مدينه السادات', 'منوف', 'اشمون', 'قويسنا', 'تلا', 'بركه السبع', 'الباجور', 'الشهداء'],
  },
  {
    name: 'البحيرة',
    aliases: ['البحيره', 'beheira', 'دمنهور', 'كفر الدوار', 'رشيد', 'ايتاي البارود', 'كوم حماده', 'ابو حمص', 'الدلنجات', 'النوباريه', 'ادكو', 'وادي النطرون'],
  },
  {
    name: 'دمياط',
    aliases: ['دمياط', 'damietta', 'دمياط الجديده', 'راس البر', 'فارسكور', 'الزرقا', 'كفر سعد', 'عزبه البرج'],
  },
  {
    name: 'بورسعيد',
    aliases: ['بورسعيد', 'port said', 'بورفؤاد'],
  },
  {
    name: 'الإسماعيلية',
    aliases: ['الاسماعيليه', 'اسماعيليه', 'ismailia', 'فايد', 'القنطره', 'التل الكبير', 'ابوصوير'],
  },
  {
    name: 'السويس',
    aliases: ['السويس', 'suez', 'العين السخنه', 'الاربعين'],
  },
  {
    name: 'الفيوم',
    aliases: ['الفيوم', 'faiyum', 'fayoum', 'سنورس', 'اطسا', 'طاميه', 'ابشواي'],
  },
  {
    name: 'بني سويف',
    aliases: ['بني سويف', 'beni suef', 'الواسطي', 'ناصر', 'ببا', 'الفشن', 'اهناسيا'],
  },
  {
    name: 'المنيا',
    aliases: ['المنيا', 'minya', 'ملوي', 'سمالوط', 'بني مزار', 'مغاغه', 'ابوقرقاص', 'ديرمواس', 'مطاي'],
  },
  {
    name: 'أسيوط',
    aliases: ['اسيوط', 'asyut', 'assiut', 'ديروط', 'منفلوط', 'القوصيه', 'ابنوب', 'ابوتيج', 'صدفا'],
  },
  {
    name: 'سوهاج',
    aliases: ['سوهاج', 'sohag', 'جرجا', 'اخميم', 'طهطا', 'طما', 'البلينا', 'المراغه', 'جهينه'],
  },
  {
    name: 'قنا',
    aliases: ['قنا', 'qena', 'نجع حمادي', 'دشنا', 'قوص', 'فرشوط', 'ابو تشت', 'قفط'],
  },
  {
    name: 'الأقصر',
    aliases: ['الاقصر', 'اقصر', 'luxor', 'اسنا', 'ارمنت', 'القرنه'],
  },
  {
    name: 'أسوان',
    aliases: ['اسوان', 'aswan', 'كوم امبو', 'ادفو', 'دراو', 'نصر النوبه'],
  },
  {
    name: 'البحر الأحمر',
    aliases: ['البحر الاحمر', 'red sea', 'الغردقه', 'hurghada', 'الجونه', 'سفاجا', 'القصير', 'مرسي علم', 'راس غارب', 'شلاتين'],
  },
  {
    name: 'جنوب سيناء',
    aliases: ['جنوب سيناء', 'south sinai', 'شرم الشيخ', 'sharm', 'دهب', 'dahab', 'نويبع', 'الطور', 'طابا', 'راس سدر', 'سانت كاترين'],
  },
  {
    name: 'مطروح',
    aliases: ['مطروح', 'مرسي مطروح', 'matrouh', 'matruh', 'العلمين', 'الساحل الشمالي', 'سيوه', 'الحمام', 'الضبعه', 'النجيله'],
  },
];

function matchGovernorateFromText(text: string): string | null {
  const norm = normalizeArabicText(text);
  if (!norm) return null;

  for (const gov of GOVERNORATE_ALIASES) {
    for (const alias of gov.aliases) {
      const aNorm = normalizeArabicText(alias);
      if (aNorm.length < 3) continue;
      // Match whole word/phrase boundary (supporting Arabic prefixes like و / ب / في)
      if (norm === aNorm || norm.includes(aNorm)) {
        return gov.name;
      }
    }
  }
  return null;
}

function isKnownSingleGovernorate(govName: string): boolean {
  return GOVERNORATE_ALIASES.some((g) => g.name === govName);
}

/**
 * Checks whether an address string belongs to a different governorate than the selected dropdown.
 * Only flags clear contradictions (e.g., dropdown is "الإسكندرية" and customer wrote "مدينة نصر").
 */
export function detectGovernorateMismatch(selectedGov: string, cityArea: string, street: string): string | null {
  if (!isKnownSingleGovernorate(selectedGov)) return null;

  const matched = matchGovernorateFromText(`${cityArea} ${street}`);
  if (!matched || matched === selectedGov) return null;

  // Special case: "شبرا" alone can be Cairo or Qalyubia; "العبور" can border Cairo — skip ambiguous check
  const combinedNorm = normalizeArabicText(`${cityArea} ${street}`);
  if (
    (selectedGov === 'القاهرة' && matched === 'القليوبية' && combinedNorm.includes('العبور')) ||
    (selectedGov === 'القاهرة' && matched === 'الجيزة' && combinedNorm.includes('الجيزه'))
  ) {
    return null;
  }

  return matched;
}

/**
 * Validates all structured Egyptian delivery address fields locally (100% free & instant).
 */
export function validateStructuredAddress(input: StructuredAddressInput): {
  valid: boolean;
  errors: AddressFieldErrors;
  formattedAddress: string;
} {
  const errors: AddressFieldErrors = {};

  const cityArea = input.cityArea.trim();
  const street = input.street.trim();
  const building = normalizeDigits(input.building).trim();
  const apartment = normalizeDigits(input.apartment).trim();
  const landmark = input.landmark.trim();

  if (cityArea.length < 3 || isGibberishText(cityArea, 3)) {
    errors.cityArea = 'يرجى كتابة اسم مدينة أو حي حقيقي (مثال: مدينة نصر، الدقي، سموحة).';
  }

  if (street.length < 4 || isGibberishText(street, 3)) {
    errors.street = 'يرجى كتابة اسم شارع حقيقي وواضح (مثال: شارع عباس العقاد).';
  } else if (/^[\d\s\-/.,]+$/.test(normalizeDigits(street))) {
    errors.street = 'اسم الشارع لا يمكن أن يكون أرقاماً فقط.';
  }

  if (building.length < 1) {
    errors.building = 'يرجى كتابة رقم العمارة أو المنزل (مثال: 14 أو فيلا 5).';
  } else if (!/(\d|فيلا|برج|عقار|قطعه|قطعة|بلوك|منزل|بيت|عماره|عمارة)/.test(building.toLowerCase())) {
    errors.building = 'اكتب رقم عمارة صحيح (مثل 12 أو برج النور 4 أو فيلا 3).';
  } else if (/(.)\1{5,}/.test(building)) {
    errors.building = 'رقم العمارة يبدو غير صحيح.';
  }

  if (apartment.length < 1) {
    errors.apartment = 'يرجى كتابة الدور / الشقة (أو اكتب: أرضي / فيلا / محل).';
  } else if (apartment.length >= 4 && /(.)\1{4,}/.test(apartment)) {
    errors.apartment = 'تفاصيل الدور / الشقة تبدو غير صحيحة.';
  }

  if (landmark.length > 0 && (landmark.length < 3 || isGibberishText(landmark, 3))) {
    errors.landmark = 'العلامة المميزة غير واضحة. اكتبها بشكل مفهوم أو اتركها فارغة.';
  }

  // Cross-governorate mismatch check (only if cityArea/street passed basic sanity)
  if (!errors.cityArea && !errors.street) {
    const mismatchGov = detectGovernorateMismatch(input.governorate, cityArea, street);
    if (mismatchGov) {
      errors.governorate = `الحي أو الشارع المكتوب يتبع محافظة «${mismatchGov}» بينما المحافظة المختارة هي «${input.governorate}». يرجى تصحيح المحافظة أو العنوان.`;
    }
  }

  const formattedAddress = formatStructuredAddress({
    governorate: input.governorate,
    cityArea,
    street,
    building,
    apartment,
    landmark,
  });

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    formattedAddress,
  };
}

/**
 * Formats structured fields into a clean Arabic string capped at 300 chars (matches firestore.rules).
 */
export function formatStructuredAddress(input: StructuredAddressInput): string {
  const parts: string[] = [];
  if (input.cityArea.trim()) parts.push(input.cityArea.trim());
  if (input.street.trim()) parts.push(input.street.trim());
  if (input.building.trim()) parts.push(`عمارة ${input.building.trim()}`);
  if (input.apartment.trim()) parts.push(`شقة/دور ${input.apartment.trim()}`);
  if (input.landmark.trim()) parts.push(`بجوار ${input.landmark.trim()}`);
  return parts.join('، ').slice(0, 300);
}

/**
 * Parses a previously saved address string back into structured fields when editing or prefilling.
 */
export function parseSavedAddress(raw: string): Omit<StructuredAddressInput, 'governorate'> {
  const clean = (raw || '').trim();
  if (!clean) {
    return { cityArea: '', street: '', building: '', apartment: '', landmark: '' };
  }

  const segments = clean
    .split(/[،,]/)
    .map((s) => s.trim())
    .filter(Boolean);

  let cityArea = '';
  let street = '';
  let building = '';
  let apartment = '';
  let landmark = '';

  for (const seg of segments) {
    if (/^(عمارة|عماره|مبنى|عقار)\s+/.test(seg) && !building) {
      building = seg.replace(/^(عمارة|عماره|مبنى|عقار)\s+/, '').trim();
    } else if (/^(شقة\/دور|دور\/شقة|شقة|شقه|الدور|دور)\s*/.test(seg) && !apartment) {
      apartment = seg.replace(/^(شقة\/دور|دور\/شقة|شقة|شقه|الدور|دور)\s*/, '').trim();
    } else if (/^(بجوار|علامة مميزة:|علامة:)\s*/.test(seg) && !landmark) {
      landmark = seg.replace(/^(بجوار|علامة مميزة:|علامة:)\s*/, '').trim();
    } else if (!cityArea) {
      cityArea = seg;
    } else if (!street) {
      street = seg;
    } else if (!landmark) {
      landmark = seg;
    }
  }

  return { cityArea, street, building, apartment, landmark };
}

// =====================================================================
// FREE OpenStreetMap Nominatim Real-World Egyptian Address Verification
// =====================================================================

interface NominatimItem {
  lat: string;
  lon: string;
  display_name: string;
  address?: {
    state?: string;
    city?: string;
    town?: string;
    suburb?: string;
    county?: string;
    road?: string;
    country_code?: string;
  };
}

const osmCache = new Map<string, OsmVerificationResult>();

function stripStreetPrefixes(raw: string): string {
  return raw
    .replace(/^(شارع|ش\.|ش |طريق|ميدان|كورنيش|حارة|متفرع من)\s+/i, '')
    .trim();
}

async function queryNominatim(query: string): Promise<NominatimItem[]> {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 6500);
  try {
    const params = new URLSearchParams({
      q: query,
      format: 'jsonv2',
      addressdetails: '1',
      countrycodes: 'eg',
      'accept-language': 'ar',
      limit: '5',
    });
    const res = await fetch(`https://nominatim.openstreetmap.org/search?${params.toString()}`, {
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
      },
    });
    if (!res.ok) {
      throw new Error(`HTTP_${res.status}`);
    }
    const data = (await res.json()) as unknown;
    return Array.isArray(data) ? (data as NominatimItem[]) : [];
  } finally {
    window.clearTimeout(timeout);
  }
}

function buildOsmUrl(lat: number, lon: number): string {
  return `https://www.openstreetmap.org/?mlat=${lat.toFixed(5)}&mlon=${lon.toFixed(5)}#map=17/${lat.toFixed(5)}/${lon.toFixed(5)}`;
}

/**
 * Verifies the delivery location against OpenStreetMap Nominatim (free, Egypt-only).
 * Returns:
 * - `verified` if the street or district exists in Egypt and matches the selected governorate
 * - `mismatch` if found in a different governorate than selected
 * - `not_found` if neither the street nor the city/district exists in Egypt
 * - `unavailable` on network failure/timeout/rate limit (graceful fallback to strict local rules)
 */
export async function verifyAddressWithOSM(
  governorate: string,
  cityArea: string,
  street: string
): Promise<OsmVerificationResult> {
  const cleanGov = governorate.trim();
  const cleanArea = cityArea.trim();
  const cleanStreet = stripStreetPrefixes(street.trim());

  const cacheKey = normalizeArabicText(`${cleanGov}|${cleanArea}|${cleanStreet}`);
  const cached = osmCache.get(cacheKey);
  if (cached) return cached;

  try {
    // 1) Try full street + district + governorate search first
    const fullQuery = `${cleanStreet}، ${cleanArea}، ${cleanGov}، مصر`;
    let items = await queryNominatim(fullQuery);
    let streetMatched = items.length > 0;

    // 2) Fallback: check if at least the district / city exists in Egypt
    if (items.length === 0) {
      const areaQuery = `${cleanArea}، ${cleanGov}، مصر`;
      items = await queryNominatim(areaQuery);
      streetMatched = false;
    }

    // 3) Third fallback: broader city search without governorate to catch wrong governorate choice
    if (items.length === 0 && isKnownSingleGovernorate(cleanGov)) {
      const broadItems = await queryNominatim(`${cleanArea}، مصر`);
      if (broadItems.length > 0) {
        const bestBroad = broadItems[0];
        const broadState = bestBroad.address?.state || bestBroad.address?.city || bestBroad.display_name;
        const detectedGov = matchGovernorateFromText(broadState);
        if (detectedGov && detectedGov !== cleanGov) {
          const mismatchResult: OsmVerificationResult = {
            status: 'mismatch',
            displayName: bestBroad.display_name,
            matchedGovernorate: detectedGov,
            lat: Number(bestBroad.lat),
            lon: Number(bestBroad.lon),
            osmUrl: buildOsmUrl(Number(bestBroad.lat), Number(bestBroad.lon)),
            streetMatched: false,
            message: `هذا الموقع يقع في محافظة «${detectedGov}» على الخريطة وليس «${cleanGov}». يرجى تعديل المحافظة أو تصحيح العنوان.`,
          };
          osmCache.set(cacheKey, mismatchResult);
          return mismatchResult;
        }
      }
    }

    if (items.length === 0) {
      const notFoundResult: OsmVerificationResult = {
        status: 'not_found',
        message: `لم نتمكن من العثور على «${cleanArea} / ${street.trim()}» داخل محافظة ${cleanGov} على الخريطة. يرجى التأكد من كتابة اسم حي وشارع حقيقيين.`,
      };
      osmCache.set(cacheKey, notFoundResult);
      return notFoundResult;
    }

    const best = items[0];
    const lat = Number(best.lat);
    const lon = Number(best.lon);
    const stateLabel = best.address?.state || best.address?.county || '';
    const detectedGov = matchGovernorateFromText(stateLabel);

    if (isKnownSingleGovernorate(cleanGov) && detectedGov && detectedGov !== cleanGov) {
      // Allow subtle border overlap between Cairo/Giza only if OSM display name explicitly names selected gov
      const displayNorm = normalizeArabicText(best.display_name);
      const govNorm = normalizeArabicText(cleanGov);
      if (!displayNorm.includes(govNorm)) {
        const mismatchResult: OsmVerificationResult = {
          status: 'mismatch',
          displayName: best.display_name,
          matchedGovernorate: detectedGov,
          lat,
          lon,
          osmUrl: buildOsmUrl(lat, lon),
          streetMatched,
          message: `المنطقة المكتوبة تقع على الخريطة داخل محافظة «${detectedGov}» وليس «${cleanGov}». يرجى مطابقة المحافظة مع العنوان.`,
        };
        osmCache.set(cacheKey, mismatchResult);
        return mismatchResult;
      }
    }

    const result: OsmVerificationResult = {
      status: 'verified',
      displayName: best.display_name,
      matchedGovernorate: detectedGov || cleanGov,
      lat,
      lon,
      osmUrl: buildOsmUrl(lat, lon),
      streetMatched,
      message: streetMatched
        ? 'تم التحقق من الشارع والمنطقة على الخريطة بنجاح.'
        : 'تم التحقق من وجود الحي/المدينة داخل المحافظة بنجاح (تأكد من دقة اسم الشارع للمندوب).',
    };

    osmCache.set(cacheKey, result);
    return result;
  } catch {
    return {
      status: 'unavailable',
      message: 'تعذر الاتصال بخدمة الخريطة مؤقتاً — تم الاعتماد على التحقق الذكي من تفاصيل العنوان.',
    };
  }
}

/**
 * Generates a free OpenStreetMap embedded preview iframe URL around a verified coordinate.
 */
export function buildOsmEmbedUrl(lat: number, lon: number): string {
  const delta = 0.008;
  const bbox = [
    (lon - delta).toFixed(5),
    (lat - delta * 0.7).toFixed(5),
    (lon + delta).toFixed(5),
    (lat + delta * 0.7).toFixed(5),
  ].join('%2C');
  return `https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${lat.toFixed(5)}%2C${lon.toFixed(5)}`;
}
