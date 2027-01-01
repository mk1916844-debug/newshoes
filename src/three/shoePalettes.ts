import type { ShoeCategory } from '../types/store';

export type ShoeFinishId = 'leather' | 'suede' | 'knit';

export interface ShoeColorway {
  id: string;
  label: string;
  swatchHex: string;
  upperHex: string;
  overlayHex: string;
  midsoleHex: string;
  outsoleHex: string;
  accentHex: string;
  laceHex: string;
  liningHex: string;
  insoleHex: string;
  airTintHex: string;
  metalHex: string;
  stitchHex: string;
}

export interface ShoeLayerSpec {
  id: 'laces' | 'tongue' | 'upper' | 'insole' | 'air' | 'midsole' | 'outsole';
  label: string;
  detail: string;
}

export const SHOE_LAYER_SPECS: ShoeLayerSpec[] = [
  { id: 'laces', label: 'الأربطة', detail: 'رباط منسوج مسطّح يوزع الضغط بثبات على مشط القدم' },
  { id: 'tongue', label: 'اللسان', detail: 'بطانة ناعمة تمنع الاحتكاك أثناء المشي الطويل' },
  { id: 'upper', label: 'الخامة العلوية', detail: 'خامة عالية التهوية مع دعامة خلفية لحماية الكعب' },
  { id: 'insole', label: 'الفرش الطبي', detail: 'بطانة مريحة تدعم قوس القدم وتقلل الإجهاد' },
  { id: 'air', label: 'امتصاص الصدمات', detail: 'وحدة مرنة أسفل الكعب لخطوة أخف على الأسفلت' },
  { id: 'midsole', label: 'النعل الأوسط', detail: 'فوم EVA خفيف يمتص الصدمات ويحافظ على الثبات' },
  { id: 'outsole', label: 'النعل الخارجي', detail: 'مطاط مقاوم للتآكل بنقوش مانعة للانزلاق' },
];

export const SHOE_COLORWAYS: ShoeColorway[] = [
  {
    id: 'cobalt-white',
    label: 'أبيض وكوبالت',
    swatchHex: '#1F4B99',
    upperHex: '#DDE4EE',
    overlayHex: '#1E468F',
    midsoleHex: '#EDF1F6',
    outsoleHex: '#161F30',
    accentHex: '#2B62C4',
    laceHex: '#E5EBF3',
    liningHex: '#1A3463',
    insoleHex: '#D8B173',
    airTintHex: '#2B62C4',
    metalHex: '#B8C4D4',
    stitchHex: '#1E468F',
  },
  {
    id: 'royal-sapphire',
    label: 'كحلي ملكي',
    swatchHex: '#1D3A72',
    upperHex: '#1B3364',
    overlayHex: '#0F1F3E',
    midsoleHex: '#E8ECF2',
    outsoleHex: '#131720',
    accentHex: '#D8B173',
    laceHex: '#E6EAF0',
    liningHex: '#12203B',
    insoleHex: '#C9A26A',
    airTintHex: '#D8AF6E',
    metalHex: '#D9B67A',
    stitchHex: '#C8A56E',
  },
  {
    id: 'champagne-sand',
    label: 'بيج / جملي',
    swatchHex: '#C7A275',
    upperHex: '#CBB89E',
    overlayHex: '#8E6A42',
    midsoleHex: '#ECE6DC',
    outsoleHex: '#513922',
    accentHex: '#1E3563',
    laceHex: '#ECE6DC',
    liningHex: '#6F5033',
    insoleHex: '#1E3563',
    airTintHex: '#B88D56',
    metalHex: '#C9A26A',
    stitchHex: '#5A412A',
  },
  {
    id: 'obsidian-gold',
    label: 'أسود كلاسيك',
    swatchHex: '#1B1F2A',
    upperHex: '#262B38',
    overlayHex: '#141720',
    midsoleHex: '#3A4152',
    outsoleHex: '#0E1016',
    accentHex: '#D9B173',
    laceHex: '#1B1F2A',
    liningHex: '#1A1E28',
    insoleHex: '#D9B173',
    airTintHex: '#D9B173',
    metalHex: '#DFBC82',
    stitchHex: '#8F784E',
  },
  {
    id: 'pearl-white',
    label: 'أبيض ورمادي',
    swatchHex: '#D2DAE6',
    upperHex: '#E2E6EC',
    overlayHex: '#94A0B2',
    midsoleHex: '#ECEFF4',
    outsoleHex: '#7A5E3E',
    accentHex: '#1D3A72',
    laceHex: '#ECEFF4',
    liningHex: '#647082',
    insoleHex: '#1D3A72',
    airTintHex: '#4F77B8',
    metalHex: '#A6B2C4',
    stitchHex: '#7A8698',
  },
  {
    id: 'crimson-studio',
    label: 'عنابي / نبيتي',
    swatchHex: '#7E2133',
    upperHex: '#7D2234',
    overlayHex: '#48101C',
    midsoleHex: '#ECE7E0',
    outsoleHex: '#201114',
    accentHex: '#DFBC88',
    laceHex: '#ECE7E0',
    liningHex: '#360F17',
    insoleHex: '#DFBC88',
    airTintHex: '#BD4B5E',
    metalHex: '#DFBC88',
    stitchHex: '#C9AD82',
  },
  {
    id: 'olive-earth',
    label: 'زيتي مطفي',
    swatchHex: '#4E604A',
    upperHex: '#4E6049',
    overlayHex: '#2E3B2B',
    midsoleHex: '#E8E3D9',
    outsoleHex: '#21251F',
    accentHex: '#D4A564',
    laceHex: '#E3DED3',
    liningHex: '#293326',
    insoleHex: '#D4A564',
    airTintHex: '#8FA87B',
    metalHex: '#C9A770',
    stitchHex: '#B8AD98',
  },
];

export const SHOE_FINISH_OPTIONS: { id: ShoeFinishId; label: string }[] = [
  { id: 'leather', label: 'جلد' },
  { id: 'suede', label: 'شامواه' },
  { id: 'knit', label: 'شبك رياضي' },
];

/**
 * Maps an Arabic or English product color label from Firestore to the closest studio colorway.
 * Compound colors (e.g., "أبيض وأزرق كوبالت") match their rich accent colorway first so the 3D model
 * keeps strong athletic contrast instead of rendering as plain white.
 */
export function resolveColorwayFromLabel(colorLabel?: string, category?: ShoeCategory): ShoeColorway {
  const n = (colorLabel || '').toLowerCase();

  // Check compound white + blue/cobalt first (e.g., "أبيض وأزرق كوبالت")
  if (
    (n.includes('أبيض') || n.includes('ابيض') || n.includes('white')) &&
    (n.includes('كوبالت') || n.includes('أزرق') || n.includes('ازرق') || n.includes('كحلي') || n.includes('blue') || n.includes('cobalt') || n.includes('navy'))
  ) {
    return SHOE_COLORWAYS[0]; // cobalt-white
  }
  if (n.includes('كوبالت') || n.includes('cobalt')) {
    return SHOE_COLORWAYS[0]; // cobalt-white
  }
  if (
    n.includes('أحمر') ||
    n.includes('احمر') ||
    n.includes('عنابي') ||
    n.includes('نبيتي') ||
    n.includes('برجندي') ||
    n.includes('كشمير') ||
    n.includes('red') ||
    n.includes('burgundy') ||
    n.includes('maroon')
  ) {
    return SHOE_COLORWAYS[5]; // crimson-studio
  }
  if (
    n.includes('زيتي') ||
    n.includes('أخضر') ||
    n.includes('اخضر') ||
    n.includes('كاكي') ||
    n.includes('olive') ||
    n.includes('green')
  ) {
    return SHOE_COLORWAYS[6]; // olive-earth
  }
  if (
    n.includes('بيج') ||
    n.includes('جملي') ||
    n.includes('كريمي') ||
    n.includes('شامبين') ||
    n.includes('بني') ||
    n.includes('هافان') ||
    n.includes('كافيه') ||
    n.includes('beige') ||
    n.includes('tan') ||
    n.includes('brown') ||
    n.includes('camel')
  ) {
    return SHOE_COLORWAYS[2]; // champagne-sand
  }
  if (
    n.includes('كحلي') ||
    n.includes('أزرق') ||
    n.includes('ازرق') ||
    n.includes('navy') ||
    n.includes('blue')
  ) {
    return SHOE_COLORWAYS[1]; // royal-sapphire
  }
  if (
    n.includes('أسود') ||
    n.includes('اسود') ||
    n.includes('black') ||
    n.includes('فحمي')
  ) {
    return SHOE_COLORWAYS[3]; // obsidian-gold
  }
  if (
    n.includes('أبيض') ||
    n.includes('ابيض') ||
    n.includes('white') ||
    n.includes('لؤلؤ') ||
    n.includes('رمادي') ||
    n.includes('رصاصي') ||
    n.includes('grey') ||
    n.includes('gray')
  ) {
    return SHOE_COLORWAYS[4]; // pearl-white (high-contrast white & slate)
  }

  if (category === 'classic') return SHOE_COLORWAYS[3];
  if (category === 'boots') return SHOE_COLORWAYS[2];
  if (category === 'running') return SHOE_COLORWAYS[0];
  return SHOE_COLORWAYS[1];
}
