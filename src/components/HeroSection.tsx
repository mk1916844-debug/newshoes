import React, { useRef } from 'react';
import { motion, useMotionValue, useSpring } from 'motion/react';
import { ArrowDownLeft, ShieldCheck, Sparkles, Truck } from 'lucide-react';
import { HERO_IMAGE_PATH } from '../data/seedData';
import { useStore } from '../context/StoreContext';
import { formatEGP } from '../types/store';
import { ShoeImage } from './ShoeImage';

interface HeroSectionProps {
  onShopNow: () => void;
  onOpenSizeGuide: () => void;
}

const EASE_OUT_EXPO: [number, number, number, number] = [0.22, 1, 0.36, 1];
const HERO_SPRING = { stiffness: 240, damping: 26, mass: 0.55 };

export const HeroSection: React.FC<HeroSectionProps> = ({ onShopNow, onOpenSizeGuide }) => {
  const { settings } = useStore();
  const cardRef = useRef<HTMLDivElement>(null);
  const rectRef = useRef<DOMRect | null>(null);

  const rawRotateX = useMotionValue(0);
  const rawRotateY = useMotionValue(0);
  const rawBadgeX = useMotionValue(0);
  const rawBadgeY = useMotionValue(0);
  const glareX = useMotionValue(0);
  const glareY = useMotionValue(0);
  const glareOpacity = useMotionValue(0);

  const rotateX = useSpring(rawRotateX, HERO_SPRING);
  const rotateY = useSpring(rawRotateY, HERO_SPRING);
  const floatBadgeX = useSpring(rawBadgeX, { stiffness: 180, damping: 24 });
  const floatBadgeY = useSpring(rawBadgeY, { stiffness: 180, damping: 24 });

  const handlePointerEnter = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'touch') return;
    rectRef.current = cardRef.current?.getBoundingClientRect() || null;
    glareOpacity.set(1);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'touch') return;
    const rect = rectRef.current || cardRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) return;

    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;

    rawRotateX.set(-ny * 14);
    rawRotateY.set(nx * 14);
    rawBadgeX.set(nx * 20);
    rawBadgeY.set(ny * 14);
    glareX.set(nx * rect.width * 0.55);
    glareY.set(ny * rect.height * 0.55);
  };

  const handlePointerLeave = () => {
    rectRef.current = null;
    rawRotateX.set(0);
    rawRotateY.set(0);
    rawBadgeX.set(0);
    rawBadgeY.set(0);
    glareOpacity.set(0);
  };

  return (
    <section className="relative overflow-hidden border-b border-white/50 dark:border-[#E6C08A]/15 bg-brown-hero">
      {/* Lightweight pre-feathered static ambient accents (zero blur filter cost) */}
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
          {/* Editorial Glass Copy Column with Snappy GPU Entrance */}
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.44, ease: EASE_OUT_EXPO }}
            className="lg:col-span-5 glass-card rounded-2xl p-6 sm:p-8 flex flex-col justify-between space-y-8"
          >
            <div className="space-y-5">
              <p className="inline-flex items-center gap-2 text-xs font-semibold text-[#1D3A72] dark:text-[#E6C08A]">
                <Sparkles className="w-3.5 h-3.5" />
                <span>تشكيلة الموسم الجديد · {settings.storeName}</span>
              </p>

              <h1 className="font-display text-3xl sm:text-4xl lg:text-[2.65rem] font-extrabold leading-[1.2] text-[#0F172A] dark:text-zinc-50">
                {settings.heroTitle}
              </h1>

              <p className="text-base text-zinc-700 dark:text-zinc-300 leading-relaxed max-w-xl">
                {settings.heroSubtitle}
              </p>

              <div className="pt-2 flex flex-wrap items-center gap-3.5">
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
                  onClick={onOpenSizeGuide}
                  className="glass-chip px-5 py-3 text-sm font-medium text-[#0F172A] dark:text-zinc-100 rounded-xl hover:brightness-105 transition-colors whitespace-nowrap cursor-pointer"
                >
                  دليل المقاسات بالسنتيمتر
                </motion.button>
              </div>
            </div>

            {/* Subtle factual retail terms strip */}
            <div className="pt-6 border-t border-[#1D3A72]/15 dark:border-[#E6C08A]/15 grid grid-cols-3 gap-3 text-xs">
              <div>
                <p className="font-semibold text-[#0F172A] dark:text-zinc-100">الدفع عند الاستلام</p>
                <p className="text-zinc-600 dark:text-zinc-400 mt-0.5">معاينة قبل الدفع</p>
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

          {/* Interactive Multi-Layer 3D Glass Studio Visual Column */}
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.08, ease: EASE_OUT_EXPO }}
            className="lg:col-span-7 [perspective:1200px]"
          >
            <motion.div
              ref={cardRef}
              onPointerEnter={handlePointerEnter}
              onPointerMove={handlePointerMove}
              onPointerLeave={handlePointerLeave}
              style={{ rotateX, rotateY }}
              className="relative group w-full h-full min-h-[300px] sm:min-h-[400px] lg:min-h-[460px] rounded-2xl glass-card p-2.5 sm:p-3"
            >
              <div className="relative w-full h-full rounded-xl overflow-hidden bg-zinc-100/60 dark:bg-zinc-900/60">
                <ShoeImage
                  src={HERO_IMAGE_PATH}
                  alt="حذاء سنيكرز من تشكيلة New Shoes الجديدة"
                  className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
                />

                {/* GPU-Translated Specular Glass Glare (zero background repaint) */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 overflow-hidden"
                >
                  <motion.div
                    style={{
                      x: glareX,
                      y: glareY,
                      opacity: glareOpacity,
                      background:
                        'radial-gradient(circle, rgba(255, 248, 238, 0.34) 0%, rgba(212, 149, 92, 0.12) 42%, transparent 70%)',
                    }}
                    className="absolute -inset-1/2 transition-opacity duration-200 mix-blend-overlay dark:mix-blend-soft-light"
                  />
                </div>
              </div>

              {/* 3D Floating Frosted Glass Accent Card (Top Right Depth Layer) */}
              <motion.div
                style={{ x: floatBadgeX, y: floatBadgeY }}
                className="hidden sm:flex items-center gap-2.5 glass-chip rounded-xl px-3.5 py-2.5 absolute top-6 right-6 z-20"
              >
                <div className="w-8 h-8 rounded-lg bg-brown-cta text-white dark:text-[#0B101B] flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-4 h-4" />
                </div>
                <div className="text-xs leading-tight">
                  <p className="font-bold text-[#0F172A] dark:text-zinc-100">خامات أصلية منتقاة</p>
                  <p className="text-zinc-600 dark:text-zinc-300 text-[11px]">ضمان راحة وجودة عالية</p>
                </div>
              </motion.div>

              {/* 3D Floating Frosted Glass Accent Card (Bottom Left Depth Layer) */}
              <motion.div
                style={{ x: floatBadgeX, y: floatBadgeY }}
                className="hidden sm:flex items-center gap-2.5 glass-chip rounded-xl px-3.5 py-2.5 absolute bottom-6 left-6 z-20"
              >
                <div className="w-8 h-8 rounded-lg bg-[#1D3A72]/15 dark:bg-[#E6C08A]/20 text-[#1D3A72] dark:text-[#E6C08A] flex items-center justify-center shrink-0">
                  <Truck className="w-4 h-4" />
                </div>
                <div className="text-xs leading-tight">
                  <p className="font-bold text-[#0F172A] dark:text-zinc-100">شحن سريع للمحافظات</p>
                  <p className="text-zinc-600 dark:text-zinc-300 text-[11px] font-mono-num">
                    مجاني فوق {formatEGP(settings.freeShippingThreshold)}
                  </p>
                </div>
              </motion.div>
            </motion.div>
          </motion.div>
        </div>
      </div>
    </section>
  );
};
