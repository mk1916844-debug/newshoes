import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { ChevronsLeft, Sparkles } from 'lucide-react';
import { HERO_IMAGE_PATH } from '../data/seedData';
import { useStore } from '../context/StoreContext';

/**
 * BrandIntro — cinematic 5-second opening sequence.
 * Midnight Sapphire (#1D3A72) + Champagne Gold (#E6C08A) brand identity.
 * Timeline:
 *   0.0–0.7s  curtain + gold hairline draws in
 *   0.4–2.0s  NEW SHOES letters stagger up with blur + shine sweep
 *   1.2–3.4s  hero shoe floats in on a rotating gold ring (3D tilt)
 *   2.4–3.6s  Arabic tagline + trust chips reveal
 *   0.0–4.3s  gold progress bar + percentage counter
 *   5.0s      curtain lifts away (exit in parent AnimatePresence)
 * Click / tap / Esc / Space anywhere = skip instantly.
 */

const EASE_OUT_EXPO: [number, number, number, number] = [0.22, 1, 0.36, 1];
const BRAND_WORD = 'NEW SHOES';

export const BrandIntro: React.FC<{ onFinish: () => void }> = ({ onFinish }) => {
  const { settings } = useStore();
  const finishedRef = useRef(false);
  const [progress, setProgress] = useState(0);

  const reducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const DURATION = reducedMotion ? 900 : 5000;
  const BAR_MS = reducedMotion ? 650 : 4300;

  const finish = () => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    onFinish();
  };

  useEffect(() => {
    const start = performance.now();
    const tick = window.setInterval(() => {
      const p = Math.min(1, (performance.now() - start) / BAR_MS);
      setProgress(p);
      if (p >= 1) window.clearInterval(tick);
    }, 40);

    const done = window.setTimeout(finish, DURATION);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === ' ' || e.key === 'Enter') finish();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.clearInterval(tick);
      window.clearTimeout(done);
      window.removeEventListener('keydown', onKey);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const percent = Math.round(progress * 100);
  const tagline = settings.heroTitle || 'خطوة واثقة بتصميم يدوم طويلاً';

  return (
    <motion.div
      role="dialog"
      aria-label="مقدمة متجر نيو شوز"
      onClick={finish}
      className="fixed inset-0 z-[100] overflow-hidden cursor-pointer select-none"
      style={{
        background:
          'radial-gradient(ellipse 90% 60% at 50% 0%, rgba(55,100,179,0.35) 0%, transparent 55%), radial-gradient(ellipse 70% 50% at 85% 90%, rgba(230,192,138,0.14) 0%, transparent 55%), linear-gradient(160deg, #05080f 0%, #0b1428 45%, #12244a 100%)',
      }}
      initial={{ y: 0 }}
      exit={{ y: '-100%' }}
      transition={{ duration: 0.85, ease: [0.76, 0, 0.24, 1] }}
    >
      {/* drifting gold dust */}
      {[
        { left: '12%', top: '22%', size: 4, delay: 0 },
        { left: '82%', top: '18%', size: 3, delay: 0.6 },
        { left: '72%', top: '68%', size: 5, delay: 1.1 },
        { left: '20%', top: '74%', size: 3, delay: 0.3 },
        { left: '55%', top: '12%', size: 3, delay: 1.6 },
        { left: '90%', top: '48%', size: 4, delay: 0.9 },
      ].map((d, i) => (
        <motion.span
          key={i}
          aria-hidden="true"
          className="absolute rounded-full bg-[#E6C08A]"
          style={{ left: d.left, top: d.top, width: d.size, height: d.size }}
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: [0, 0.9, 0.35, 0.8], y: [14, -22, -6, -34] }}
          transition={{ duration: 4.2, delay: d.delay, ease: 'easeInOut' }}
        />
      ))}

      {/* top hairline that draws in */}
      <motion.div
        aria-hidden="true"
        className="absolute top-0 inset-x-0 h-[2px] origin-right"
        style={{ background: 'linear-gradient(90deg, transparent, #E6C08A, #f6e4c8, transparent)' }}
        initial={{ scaleX: 0 }}
        animate={{ scaleX: 1 }}
        transition={{ duration: 1.1, ease: EASE_OUT_EXPO }}
      />

      <div className="relative h-full flex flex-col items-center justify-center px-6 text-center">
        {/* eyebrow */}
        <motion.p
          initial={{ opacity: 0, y: 10, letterSpacing: '0.1em' }}
          animate={{ opacity: 1, y: 0, letterSpacing: '0.35em' }}
          transition={{ duration: 0.8, delay: 0.25, ease: EASE_OUT_EXPO }}
          className="inline-flex items-center gap-2 text-[11px] sm:text-xs font-bold text-[#E6C08A] uppercase"
          dir="ltr"
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>Premium Footwear · Egypt</span>
        </motion.p>

        {/* brand word — letter stagger */}
        <h1
          dir="ltr"
          className="mt-3 font-display font-black leading-none text-[13vw] sm:text-7xl lg:text-8xl"
          aria-label="New Shoes"
        >
          {BRAND_WORD.split('').map((ch, i) =>
            ch === ' ' ? (
              <span key={i} className="inline-block w-[0.35em]" />
            ) : (
              <motion.span
                key={i}
                className="inline-block bg-clip-text text-transparent"
                style={{
                  backgroundImage:
                    'linear-gradient(180deg, #fdf6e9 0%, #f3d7ab 38%, #E6C08A 62%, #b98d4f 100%)',
                }}
                initial={{ opacity: 0, y: 46, rotateX: 70, filter: 'blur(8px)' }}
                animate={{ opacity: 1, y: 0, rotateX: 0, filter: 'blur(0px)' }}
                transition={{
                  duration: 0.75,
                  delay: 0.45 + i * 0.085,
                  ease: EASE_OUT_EXPO,
                }}
              >
                {ch}
              </motion.span>
            )
          )}
        </h1>

        {/* gold divider with diamond */}
        <motion.div
          initial={{ opacity: 0, scaleX: 0.3 }}
          animate={{ opacity: 1, scaleX: 1 }}
          transition={{ duration: 0.9, delay: 1.35, ease: EASE_OUT_EXPO }}
          className="mt-4 flex items-center gap-3"
          aria-hidden="true"
        >
          <span className="h-px w-16 sm:w-24 bg-gradient-to-l from-transparent to-[#E6C08A]" />
          <span className="block w-2 h-2 rotate-45 bg-[#E6C08A] shadow-[0_0_14px_rgba(230,192,138,0.9)]" />
          <span className="h-px w-16 sm:w-24 bg-gradient-to-r from-transparent to-[#E6C08A]" />
        </motion.div>

        {/* hero shoe on rotating gold ring */}
        <motion.div
          className="relative mt-2 sm:mt-4 w-[280px] h-[150px] sm:w-[420px] sm:h-[215px]"
          initial={{ opacity: 0, y: 60, rotate: -7, scale: 0.9 }}
          animate={{ opacity: 1, y: 0, rotate: -3, scale: 1 }}
          transition={{ duration: 1.1, delay: 1.15, ease: EASE_OUT_EXPO }}
          style={{ perspective: '900px' }}
        >
          <motion.div
            aria-hidden="true"
            className="absolute inset-x-6 top-1/2 -translate-y-1/2 aspect-square rounded-full border border-[#E6C08A]/35"
            animate={{ rotate: 360 }}
            transition={{ duration: 14, repeat: Infinity, ease: 'linear' }}
            style={{
              borderTopColor: 'rgba(230,192,138,0.95)',
              borderBottomColor: 'rgba(230,192,138,0.12)',
            }}
          />
          <motion.div
            aria-hidden="true"
            className="absolute inset-x-14 top-1/2 -translate-y-1/2 aspect-square rounded-full border border-dashed border-white/15"
            animate={{ rotate: -360 }}
            transition={{ duration: 22, repeat: Infinity, ease: 'linear' }}
          />
          <motion.img
            src={HERO_IMAGE_PATH}
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            draggable={false}
            className="relative w-full h-full object-contain drop-shadow-[0_28px_36px_rgba(0,0,0,0.55)]"
            animate={{ y: [0, -9, 0], rotateY: [0, 4, 0] }}
            transition={{ duration: 3.4, repeat: Infinity, ease: 'easeInOut' }}
          />
          {/* shine sweep across shoe */}
          <motion.div
            aria-hidden="true"
            className="absolute inset-y-4 w-1/3 pointer-events-none"
            style={{
              background:
                'linear-gradient(100deg, transparent, rgba(255,255,255,0.28), transparent)',
              transform: 'skewX(-18deg)',
            }}
            initial={{ left: '-35%' }}
            animate={{ left: '115%' }}
            transition={{ duration: 1.4, delay: 2.3, ease: 'easeInOut' }}
          />
          <div
            aria-hidden="true"
            className="absolute -bottom-2 inset-x-10 h-5 rounded-full bg-black/55 blur-xl"
          />
        </motion.div>

        {/* Arabic tagline */}
        <motion.p
          initial={{ opacity: 0, y: 18, filter: 'blur(6px)' }}
          animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
          transition={{ duration: 0.8, delay: 2.35, ease: EASE_OUT_EXPO }}
          className="mt-3 font-display text-xl sm:text-3xl font-extrabold text-white"
        >
          {tagline}
        </motion.p>

        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 2.85, ease: EASE_OUT_EXPO }}
          className="mt-3 flex flex-wrap items-center justify-center gap-2 text-[11px] sm:text-xs font-semibold text-zinc-200"
        >
          {['دفع عند الاستلام', 'شحن لكل المحافظات', 'استبدال المقاس مجاناً'].map((t) => (
            <span
              key={t}
              className="px-3 py-1.5 rounded-full border border-white/15 bg-white/[0.06] backdrop-blur-sm"
            >
              {t}
            </span>
          ))}
        </motion.div>

        {/* progress */}
        <div className="absolute bottom-10 sm:bottom-12 inset-x-0 flex flex-col items-center gap-2.5 px-6">
          <div className="w-56 sm:w-72 h-[3px] rounded-full bg-white/12 overflow-hidden" dir="ltr">
            <div
              className="h-full rounded-full"
              style={{
                width: `${percent}%`,
                background: 'linear-gradient(90deg, #b98d4f, #E6C08A, #f6e4c8)',
                boxShadow: '0 0 12px rgba(230,192,138,0.8)',
              }}
            />
          </div>
          <span className="font-mono-num text-[11px] tracking-widest text-[#E6C08A]/90" dir="ltr">
            {percent}%
          </span>
        </div>

        {/* skip */}
        <motion.button
          type="button"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.9, duration: 0.5 }}
          onClick={(e) => {
            e.stopPropagation();
            finish();
          }}
          className="absolute bottom-6 left-5 inline-flex items-center gap-1 text-xs font-bold text-zinc-300 hover:text-[#E6C08A] border border-white/15 hover:border-[#E6C08A]/50 bg-white/[0.04] rounded-full px-3.5 py-2 transition-colors cursor-pointer"
        >
          <span>تخطي الانترو</span>
          <ChevronsLeft className="w-3.5 h-3.5" />
        </motion.button>

        <span className="absolute bottom-6 right-5 text-[10px] text-zinc-500 hidden sm:block">
          اضغط في أي مكان للتخطي
        </span>
      </div>
    </motion.div>
  );
};
