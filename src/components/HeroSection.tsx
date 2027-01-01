import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { ArrowDownLeft, Box, Image as ImageIcon, Sparkles } from 'lucide-react';
import { HERO_IMAGE_PATH } from '../data/seedData';
import { useStore } from '../context/StoreContext';
import { CATEGORY_LABELS, formatEGP } from '../types/store';
import { Shoe3DStage } from './Shoe3DStage';
import { ShoeImage } from './ShoeImage';

interface HeroSectionProps {
  onShopNow: () => void;
  onOpenSizeGuide: () => void;
  onOpenShowroom3D: (productId?: string) => void;
}

const EASE_OUT_EXPO: [number, number, number, number] = [0.22, 1, 0.36, 1];

export const HeroSection: React.FC<HeroSectionProps> = ({
  onShopNow,
  onOpenSizeGuide,
  onOpenShowroom3D,
}) => {
  const { settings, products, theme } = useStore();
  const [heroMode, setHeroMode] = useState<'photo' | '3d'>('photo');
  const [tilt, setTilt] = useState<{ rx: number; ry: number }>({ rx: 0, ry: 0 });

  const flagshipProduct = useMemo(
    () => products.find((p) => p.featured) || products[0] || null,
    [products]
  );

  return (
    <section className="relative overflow-hidden border-b border-white/50 dark:border-[#E6C08A]/15 bg-brown-hero">
      {/* Lightweight pre-feathered static ambient accents */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-32 -left-24 w-96 h-96 rounded-full"
        style={{
          background: 'radial-gradient(circle, rgba(166, 106, 56, 0.2) 0%, transparent 68%)',
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-32 -right-24 w-80 h-80 rounded-full"
        style={{
          background: 'radial-gradient(circle, rgba(200, 155, 110, 0.22) 0%, transparent 68%)',
        }}
      />

      <div className="relative max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
          {/* Editorial Glass Copy Column */}
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.44, ease: EASE_OUT_EXPO }}
            className="lg:col-span-5 glass-card rounded-2xl p-6 sm:p-8 flex flex-col justify-between space-y-8"
          >
            <div className="space-y-5">
              <p className="inline-flex items-center gap-2 text-xs font-semibold text-[#1D3A72] dark:text-[#E6C08A]">
                <Sparkles className="w-3.5 h-3.5" />
                <span>تجربة تسوق ثلاثية الأبعاد 3D · {settings.storeName}</span>
              </p>

              <h1 className="font-display text-3xl sm:text-4xl lg:text-[2.65rem] font-extrabold leading-[1.2] text-[#0F172A] dark:text-zinc-50">
                {settings.heroTitle}
              </h1>

              <p className="text-base text-zinc-700 dark:text-zinc-300 leading-relaxed max-w-xl">
                {settings.heroSubtitle}
              </p>

              <div className="pt-2 flex flex-wrap items-center gap-3">
                <motion.button
                  type="button"
                  whileHover={{ scale: 1.03, y: -2 }}
                  whileTap={{ scale: 0.97 }}
                  transition={{ type: 'spring', stiffness: 420, damping: 24 }}
                  onClick={onShopNow}
                  className="btn-shine group inline-flex items-center gap-2.5 px-6 py-3 bg-brown-cta text-white dark:text-[#0B101B] text-sm font-semibold rounded-xl transition-colors whitespace-nowrap cursor-pointer"
                >
                  <span>تصفح التشكيلة الآن</span>
                  <ArrowDownLeft className="w-4 h-4 transition-transform duration-200 group-hover:-translate-x-0.5 group-hover:translate-y-0.5" />
                </motion.button>

                <motion.button
                  type="button"
                  whileHover={{ scale: 1.02, y: -2 }}
                  whileTap={{ scale: 0.97 }}
                  transition={{ type: 'spring', stiffness: 420, damping: 24 }}
                  onClick={() => onOpenShowroom3D(flagshipProduct?.id)}
                  className="glass-chip inline-flex items-center gap-2 px-4 py-3 text-sm font-semibold text-[#1D3A72] dark:text-[#E6C08A] rounded-xl hover:brightness-105 transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Box className="w-4 h-4" />
                  <span>ادخل استوديو 3D</span>
                </motion.button>

                <button
                  type="button"
                  onClick={onOpenSizeGuide}
                  className="text-xs font-semibold text-zinc-600 dark:text-zinc-400 hover:text-[#0F172A] dark:hover:text-white underline underline-offset-4 transition-colors whitespace-nowrap cursor-pointer px-1 py-1"
                >
                  دليل المقاسات بالسنتيمتر
                </button>
              </div>
            </div>

            {/* Subtle factual retail terms strip */}
            <div className="pt-6 border-t border-[#1D3A72]/15 dark:border-[#E6C08A]/15 grid grid-cols-3 gap-3 text-xs">
              <div>
                <p className="font-semibold text-[#0F172A] dark:text-zinc-100">معاينة 3D فورية</p>
                <p className="text-zinc-600 dark:text-zinc-400 mt-0.5">دوران 360° وتفكيك</p>
              </div>
              <div>
                <p className="font-semibold text-[#0F172A] dark:text-zinc-100">شحن مجاني</p>
                <p className="text-zinc-600 dark:text-zinc-400 mt-0.5 tabular-nums">
                  فوق {formatEGP(settings.freeShippingThreshold)}
                </p>
              </div>
              <div>
                <p className="font-semibold text-[#0F172A] dark:text-zinc-100">استبدال سهل</p>
                <p className="text-zinc-600 dark:text-zinc-400 mt-0.5">خلال 14 يوماً</p>
              </div>
            </div>
          </motion.div>

          {/* Interactive Real-Time WebGL 3D Sneaker Stage Column */}
          <motion.div
            initial={{ opacity: 0, scale: 0.97, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.48, delay: 0.06, ease: EASE_OUT_EXPO }}
            className="lg:col-span-7 flex flex-col gap-2.5"
          >
            {/* Compact Mode Switcher above stage */}
            <div className="flex items-center justify-between gap-2 px-1">
              <div className="flex items-center gap-1 p-1 rounded-xl bg-white/80 dark:bg-[#111A2E]/90 border border-[#1D3A72]/15 dark:border-[#E6C08A]/20">
                <button
                  type="button"
                  onClick={() => setHeroMode('photo')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                    heroMode === 'photo'
                      ? 'bg-[#1D3A72] text-white dark:bg-[#E6C08A] dark:text-[#0B101B] shadow-sm'
                      : 'text-zinc-600 dark:text-zinc-400 hover:text-[#0F172A] dark:hover:text-white'
                  }`}
                >
                  <ImageIcon className="w-3.5 h-3.5" />
                  <span>لقطة الاستوديو</span>
                </button>
                <button
                  type="button"
                  onClick={() => setHeroMode('3d')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                    heroMode === '3d'
                      ? 'bg-[#1D3A72] text-white dark:bg-[#E6C08A] dark:text-[#0B101B] shadow-sm'
                      : 'text-zinc-600 dark:text-zinc-400 hover:text-[#0F172A] dark:hover:text-white'
                  }`}
                >
                  <Box className="w-3.5 h-3.5" />
                  <span>تشريح الحذاء 3D</span>
                </button>
              </div>

              <span className="text-[11px] text-zinc-600 dark:text-zinc-400 hidden sm:inline">
                {heroMode === 'photo'
                  ? 'حرّك المؤشر لتأثير عمق 3D · اضغط لتجربة المجسم'
                  : 'اسحب للتدوير 360° · افحص الطبقات والخامة'}
              </span>
            </div>

            {heroMode === '3d' ? (
              <Shoe3DStage
                category={flagshipProduct?.category || 'sneakers'}
                colorLabel={flagshipProduct?.colors?.[0]}
                title={flagshipProduct?.name || 'إصدار New Shoes'}
                subtitle={
                  flagshipProduct
                    ? `${CATEGORY_LABELS[flagshipProduct.category]} · ${formatEGP(flagshipProduct.price)}`
                    : 'نعل مريح وخامات فاخرة'
                }
                referenceImageUrl={flagshipProduct?.imageUrl || HERO_IMAGE_PATH}
                model3dUrl={flagshipProduct?.model3dUrl}
                theme={theme}
                variant="hero"
                defaultTab="layers"
                defaultCollapsed={true}
                onOpenShowroom={() => onOpenShowroom3D(flagshipProduct?.id)}
                className="flex-1 shadow-[0_24px_60px_-20px_rgba(14,24,44,0.24)] dark:shadow-[0_26px_64px_-20px_rgba(0,0,0,0.72)]"
              />
            ) : (
              <div
                onPointerMove={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  const nx = (e.clientX - rect.left) / rect.width - 0.5;
                  const ny = (e.clientY - rect.top) / rect.height - 0.5;
                  setTilt({ rx: -ny * 7, ry: nx * 9 });
                }}
                onPointerLeave={() => setTilt({ rx: 0, ry: 0 })}
                className="relative flex-1 min-h-[360px] sm:min-h-[430px] lg:min-h-[470px] rounded-2xl glass-card p-2.5 sm:p-3 flex items-stretch"
                style={{ perspective: '1200px' }}
              >
                <div
                  className="relative w-full h-full rounded-xl overflow-hidden bg-zinc-100/60 dark:bg-zinc-900/60 transition-transform duration-200 ease-out will-change-transform"
                  style={{
                    transform: `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg) scale(${tilt.rx !== 0 || tilt.ry !== 0 ? 1.015 : 1})`,
                  }}
                >
                  <ShoeImage
                    src={flagshipProduct?.imageUrl || HERO_IMAGE_PATH}
                    alt={flagshipProduct?.name || 'حذاء سنيكرز من تشكيلة New Shoes الجديدة'}
                    className="w-full h-full object-cover"
                  />
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#0B101B]/72 via-[#0B101B]/22 to-transparent p-4 sm:p-5 flex items-end justify-between gap-3 text-white">
                    <div className="min-w-0">
                      <p className="font-display text-sm sm:text-base font-bold truncate">
                        {flagshipProduct?.name || 'تشكيلة New Shoes'}
                      </p>
                      <p className="text-xs text-white/80 font-mono-num">
                        {flagshipProduct ? formatEGP(flagshipProduct.price) : 'جودة مضمونة'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setHeroMode('3d')}
                      className="pointer-events-auto inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/95 text-[#0F172A] text-xs font-bold shadow-sm hover:bg-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Box className="w-3.5 h-3.5 text-[#1D3A72]" />
                      <span>افحص الطبقات 3D</span>
                    </button>
                  </div>
                </div>
              </div>
            )}
          </motion.div>
        </div>
      </div>
    </section>
  );
};
