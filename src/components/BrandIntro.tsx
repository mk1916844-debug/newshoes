import React, { useEffect, useRef } from 'react';
import { ChevronsLeft, Sparkles } from 'lucide-react';
import { HERO_IMAGE_PATH } from '../data/seedData';
import { useStore } from '../context/StoreContext';

/**
 * BrandIntro v2 — lightweight cinematic intro (CSS-only animations).
 * Why v2: v1 re-rendered React every 40ms and animated blur/filter +
 * backdrop-blur + a 631KB JPG, which stuttered on real phones.
 * v2 rules:
 *  - Zero setInterval / zero progress state — progress bar is a CSS
 *    scaleX animation (compositor-only, no repaint per frame).
 *  - Only transform + opacity animate (GPU). No filter blur, no
 *    backdrop-filter, no infinite rotations.
 *  - Hero image preloaded at module scope so it never pops in late.
 *  - Total run: 3.6s, then a smooth 0.55s lift into the store.
 *    Click / tap / Esc / Space = skip with the same smooth exit.
 *  - Replays on every full page load (no session-storage gate in App).
 */

const DURATION_MS = 3600;

export const BrandIntro: React.FC<{ onFinish: () => void; leaving?: boolean }> = ({ onFinish, leaving }) => {
  const { settings } = useStore();
  const finishedRef = useRef(false);
  const tagline = settings.heroTitle || 'خطوة واثقة بتصميم يدوم طويلاً';

  const finish = () => {
    if (finishedRef.current || leaving) return;
    finishedRef.current = true;
    onFinish();
  };

  useEffect(() => {
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const t = window.setTimeout(finish, reduced ? 700 : DURATION_MS);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === ' ' || e.key === 'Enter') finish();
    };
    window.addEventListener('keydown', onKey, { passive: true });
    return () => {
      window.clearTimeout(t);
      window.removeEventListener('keydown', onKey);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div
      role="dialog"
      aria-label="مقدمة متجر نيو شوز"
      onClick={finish}
      className={`brand-intro ${leaving ? 'bi-leaving' : ''} fixed inset-0 z-[100] overflow-hidden cursor-pointer select-none`}
    >
      {/* top gold hairline */}
      <div aria-hidden="true" className="bi-hairline" />

      {/* drifting gold dust (transform-only) */}
      <span aria-hidden="true" className="bi-dust" style={{ left: '12%', top: '24%', width: 4, height: 4 }} />
      <span aria-hidden="true" className="bi-dust bi-dust-2" style={{ left: '82%', top: '20%', width: 3, height: 3 }} />
      <span aria-hidden="true" className="bi-dust bi-dust-3" style={{ left: '74%', top: '66%', width: 5, height: 5 }} />
      <span aria-hidden="true" className="bi-dust bi-dust-4" style={{ left: '18%', top: '72%', width: 3, height: 3 }} />

      <div className="relative h-full flex flex-col items-center justify-center px-6 text-center">
        <p className="bi-eyebrow" dir="ltr">
          <Sparkles className="w-3.5 h-3.5 inline-block -mt-0.5" /> Premium Footwear · Egypt
        </p>

        <h1 dir="ltr" className="bi-word" aria-label="New Shoes">
          {'NEW SHOES'.split('').map((ch, i) =>
            ch === ' ' ? (
              <span key={i} className="inline-block w-[0.35em]" aria-hidden="true" />
            ) : (
              <span key={i} className="bi-letter" style={{ animationDelay: `${0.35 + i * 0.07}s` }}>
                {ch}
              </span>
            )
          )}
        </h1>

        <div aria-hidden="true" className="bi-divider">
          <span className="bi-line-r" />
          <span className="bi-diamond" />
          <span className="bi-line-l" />
        </div>

        <div className="bi-shoe-wrap">
          <div aria-hidden="true" className="bi-ring" />
          <div aria-hidden="true" className="bi-ring bi-ring-dashed" />
          <img
            src={HERO_IMAGE_PATH}
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            draggable={false}
            decoding="async"
            className="bi-shoe"
          />
          <div aria-hidden="true" className="bi-shine" />
          <div aria-hidden="true" className="bi-shadow" />
        </div>

        <p className="bi-tagline">{tagline}</p>

        <div className="bi-chips">
          {['دفع عند الاستلام', 'شحن لكل المحافظات', 'استبدال المقاس مجاناً'].map((t) => (
            <span key={t}>{t}</span>
          ))}
        </div>

        <div className="bi-progress">
          <div className="bi-bar" dir="ltr">
            <div className="bi-fill" />
          </div>
        </div>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            finish();
          }}
          className="bi-skip"
        >
          <span>تخطي الانترو</span>
          <ChevronsLeft className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
