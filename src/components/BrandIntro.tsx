import React, { useEffect, useRef } from 'react';
import { ChevronsLeft, Sparkles } from 'lucide-react';
import { useStore } from '../context/StoreContext';

/**
 * BrandIntro v3 — simple, smooth, correctly centered intro.
 * Lessons from v1/v2 (seen in real screenshots):
 *  - v2's rectangular photo sat on top of decorative rings and looked
 *    broken; v3 presents the shoe as a clean framed photo card.
 *  - The 631KB hero JPG loaded late and popped in; v3 uses a tiny
 *    19KB WebP crop (/public/intro/shoe.webp) preloaded at module scope.
 *  - Skip button overlapped the progress bar; v3 stacks them in flow.
 *  - Only transform/opacity animate (GPU). No intervals, no blur,
 *    no backdrop-filter, no layout-property animations.
 *  - Replays on every full page load (gate lives in App, no storage).
 *  - Total run 3.8s, then a smooth curtain lift into the store.
 *    Click / tap / Esc / Space / Enter = skip with the same exit.
 */

const DURATION_MS = 3800;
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
      <div aria-hidden="true" className="bi-hairline" />
      <span aria-hidden="true" className="bi-dust" style={{ left: '14%', top: '22%', width: 4, height: 4 }} />
      <span aria-hidden="true" className="bi-dust bi-dust-2" style={{ left: '84%', top: '30%', width: 3, height: 3 }} />
      <span aria-hidden="true" className="bi-dust bi-dust-3" style={{ left: '72%', top: '70%', width: 5, height: 5 }} />

      <div className="bi-inner">
        <p className="bi-eyebrow" dir="ltr">
          <Sparkles className="w-3.5 h-3.5 inline-block -mt-0.5" /> Premium Footwear · Egypt
        </p>

        <h1 dir="ltr" className="bi-word" aria-label="New Shoes">
          {'NEW SHOES'.split('').map((ch, i) =>
            ch === ' ' ? (
              <span key={i} className="inline-block w-[0.35em]" aria-hidden="true" />
            ) : (
              <span key={i} className="bi-letter" style={{ animationDelay: `${0.3 + i * 0.06}s` }}>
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
