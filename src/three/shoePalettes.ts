import type { ShoeCategory } from '../types/store';

export type ShoeFinishId = 'leather' | 'suede' | 'metallic';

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
  airTintHex: string;
  metalHex: string;
}

export const SHOE_COLORWAYS: ShoeColorway[] = [
  {
    id: 'royal-sapphire',
    label: 'كحلي ملكي',
    swatchHex: '#1D3A72',
    upperHex: '#1A3160',
    overlayHex: '#112245',
    midsoleHex: '#F4F7FC',
    outsoleHex: '#0E172A',
    accentHex: '#E2B877',
    laceHex: '#F7F4EE',
    liningHex: '#15274D',
    airTintHex: '#D8A65C',
    metalHex: '#E6C08A',
  },
  {
    id: 'champagne-sand',
    label: 'شامبين بيج',
    swatchHex: '#D8B584',
    upperHex: '#E9DFD0',
    overlayHex: '#C9AE87',
    midsoleHex: '#FAF7F1',
    outsoleHex: '#8E6D49',
    accentHex: '#1D3A72',
    laceHex: '#FBF9F4',
    liningHex: '#B69469',
    airTintHex: '#E4BC7A',
    metalHex: '#D9AE6C',
  },
  {
    id: 'obsidian-gold',
    label: 'أسود أوبسيديان',
    swatchHex: '#151924',
    upperHex: '#1B202E',
    overlayHex: '#0F131D',
    midsoleHex: '#252B3B',
    outsoleHex: '#0A0D14',
    accentHex: '#E5BC7C',
    laceHex: '#181D29',
    liningHex: '#2A3142',
    airTintHex: '#E6B76A',
    metalHex: '#ECC788',
  },
  {
    id: 'pearl-white',
    label: 'أبيض لؤلؤي',
    swatchHex: '#F2F5FA',
    upperHex: '#F3F5F9',
    overlayHex: '#DCE3F0',
    midsoleHex: '#FFFFFF',
    outsoleHex: '#C8A575',
    accentHex: '#1D3A72',
    laceHex: '#FFFFFF',
    liningHex: '#D7E0EE',
    airTintHex: '#6F98DB',
    metalHex: '#C9D4E8',
  },
  {
    id: 'crimson-studio',
    label: 'عنابي كلاسيك',
    swatchHex: '#8A2438',
    upperHex: '#7A1E30',
    overlayHex: '#4E111E',
    midsoleHex: '#F6F3EF',
    outsoleHex: '#241418',
    accentHex: '#E5C28E',
    laceHex: '#F7F4EF',
    liningHex: '#3A111A',
    airTintHex: '#D95A6F',
    metalHex: '#E5C28E',
  },
  {
    id: 'olive-earth',
    label: 'زيتي عصري',
    swatchHex: '#4A5D46',
    upperHex: '#4E6049',
    overlayHex: '#344230',
    midsoleHex: '#F2EFE8',
    outsoleHex: '#2A2F27',
    accentHex: '#D8A662',
    laceHex: '#EFECE4',
    liningHex: '#2D392A',
    airTintHex: '#B6C99B',
    metalHex: '#D8B27A',
  },
];

export const SHOE_FINISH_OPTIONS: { id: ShoeFinishId; label: string }[] = [
  { id: 'leather', label: 'جلد ناعم' },
  { id: 'suede', label: 'شامواه مطفي' },
  { id: 'metallic', label: 'لامع فاخر' },
];

/**
 * Maps an Arabic or English product color label (from Firestore product records)
 * to the closest curated 3D studio colorway so every real catalog shoe looks
 * authentic inside the 3D stage.
 */
export function resolveColorwayFromLabel(colorLabel?: string, category?: ShoeCategory): ShoeColorway {
  const normalized = (colorLabel || '').toLowerCase();

  if (normalized.includes('أسود') || normalized.includes('اسود') || normalized.includes('black') || normalized.includes('فحمي')) {
    return SHOE_COLORWAYS[2]; // obsidian-gold
  }
  if (normalized.includes('أبيض') || normalized.includes('ابيض') || normalized.includes('white') || normalized.includes('لؤلؤ')) {
    return SHOE_COLORWAYS[3]; // pearl-white
  }
  if (
    normalized.includes('بيج') ||
    normalized.includes('جملي') ||
    normalized.includes('كريمي') ||
    normalized.includes('شامبين') ||
    normalized.includes('بني') ||
    normalized.includes('هافان') ||
    normalized.includes('beige') ||
    normalized.includes('tan') ||
    normalized.includes('brown')
  ) {
    return SHOE_COLORWAYS[1]; // champagne-sand
  }
  if (
    normalized.includes('أحمر') ||
    normalized.includes('احمر') ||
    normalized.includes('عنابي') ||
    normalized.includes('نبيتي') ||
    normalized.includes('برجندي') ||
    normalized.includes('red') ||
    normalized.includes('burgundy')
  ) {
    return SHOE_COLORWAYS[4]; // crimson-studio
  }
  if (
    normalized.includes('زيتي') ||
    normalized.includes('أخضر') ||
    normalized.includes('اخضر') ||
    normalized.includes('olive') ||
    normalized.includes('green')
  ) {
    return SHOE_COLORWAYS[5]; // olive-earth
  }
  if (
    normalized.includes('كحلي') ||
    normalized.includes('أزرق') ||
    normalized.includes('ازرق') ||
    normalized.includes('رمادي') ||
    normalized.includes('navy') ||
    normalized.includes('blue') ||
    normalized.includes('grey') ||
    normalized.includes('gray')
  ) {
    return SHOE_COLORWAYS[0]; // royal-sapphire
  }

  if (category === 'classic') return SHOE_COLORWAYS[2];
  if (category === 'boots') return SHOE_COLORWAYS[1];
  if (category === 'casual' || category === 'summer') return SHOE_COLORWAYS[3];
  return SHOE_COLORWAYS[0];
}
