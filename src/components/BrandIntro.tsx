import React, { useEffect, useRef } from 'react';
import { ChevronsLeft } from 'lucide-react';
import { useStore } from '../context/StoreContext';

/**
 * BrandIntro v4 — luxurious cinematic intro, GPU-only (transform/opacity).
 *  - Two navy-gold curtains split open from the center seam, revealing the
 *    stage underneath (no backdrop-filter, no layout animations).
 *  - The NEW SHOES wordmark rises letter by letter with a moving gold sheen,
 *    a thin rule draws out, the shoe photo settles in with a slow Ken-Burns
 *    push and a light sweep, then tagline + chips fade up.
 *  - Exit: curtains close briefly then the whole stage lifts away like a
 *    curtain (handled by App phase timing + .bi-leaving CSS).
 *  - Replays on every full page load (gate lives in App, no storage).
 *  - Click / tap / Esc / Space / Enter = skip with the same exit.
 *  - Reduced motion: collapses to a 700ms fade.
 */

const DURATION_MS = 4200;
const INTRO_SHOE = '/intro/shoe.webp';

// Preload at module scope so the photo is ready before first paint.
if (typeof window !== 'undefined') {
  const img = new Image();
  img.src = INTRO_SHOE;
  img.fetchPriority = 'high';
}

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
      {/* Stage (revealed when the curtains split) */}
      <div className="bi-stage" aria-hidden="true">
        <div className="bi-glow" />
        <span className="bi-orb bi-orb-a" />
        <span className="bi-orb bi-orb-b" />
        <span className="bi-dust" style={{ left: '16%', top: '24%', width: 4, height: 4 }} />
        <span className="bi-dust bi-dust-2" style={{ left: '82%', top: '32%', width: 3, height: 3 }} />
        <span className="bi-dust bi-dust-3" style={{ left: '70%', top: '72%', width: 5, height: 5 }} />
        <span className="bi-dust bi-dust-4" style={{ left: '24%', top: '68%', width: 3, height: 3 }} />
      </div>

      {/* Split curtains */}
      <div aria-hidden="true" className="bi-curtain bi-curtain-r" />
      <div aria-hidden="true" className="bi-curtain bi-curtain-l" />
      <div aria-hidden="true" className="bi-seam" />

      <div className="bi-inner">
        <p className="bi-eyebrow" dir="ltr">
          <span className="bi-eyebrow-line" />
          <span>Premium Footwear · Egypt</span>
          <span className="bi-eyebrow-line" />
        </p>

        <h1 dir="ltr" className="bi-word" aria-label="New Shoes">
          {'NEW SHOES'.split('').map((ch, i) =>
            ch === ' ' ? (
              <span key={i} className="bi-space" aria-hidden="true" />
            ) : (
              <span key={i} className="bi-letter" style={{ animationDelay: `${0.55 + i * 0.07}s` }}>
                <span className="bi-letter-inner">{ch}</span>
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
          <div aria-hidden="true" className="bi-shoe-halo" />
          <div aria-hidden="true" className="bi-shoe-card">
            <img
              src={INTRO_SHOE}
              alt=""
              aria-hidden="true"
              draggable={false}
              decoding="async"
              fetchPriority="high"
              className="bi-shoe"
            />
            <div aria-hidden="true" className="bi-shine" />
          </div>
          <div aria-hidden="true" className="bi-shoe-shadow" />
        </div>

        <p className="bi-tagline">{tagline}</p>

        <div className="bi-chips">
          {['دفع عند الاستلام', 'شحن لكل المحافظات', 'استبدال المقاس مجاناً'].map((t) => (
            <span key={t}>{t}</span>
          ))}
        </div>

        <div className="bi-footer">
          <div className="bi-bar" dir="ltr" aria-hidden="true">
            <div className="bi-fill" />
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
    </div>
  );
};
