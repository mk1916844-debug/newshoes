import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useMotionValue, useSpring } from 'motion/react';
import {
  Box,
  ChevronLeft,
  ChevronRight,
  Image as ImageIcon,
  Maximize2,
  Pause,
  Play,
  RotateCcw,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { ShoeCategory } from '../types/store';
import { Shoe3DStage } from './Shoe3DStage';
import { ShoeImage } from './ShoeImage';

export interface GalleryAngleSlide {
  id: string;
  label: string;
  caption: string;
  angleDeg: string;
  src: string;
  /** CSS transform applied to the inner image to represent distinct camera angles when derived from studio photography */
  imageStyle: React.CSSProperties;
  /** Subtle default 3D stage resting orientation for this angle */
  restRotateX: number;
  restRotateY: number;
}

interface ProductGalleryCarouselProps {
  imageUrl: string;
  model3dUrl?: string;
  /** Optional additional real product photos; when provided, they are used directly for extra angles */
  galleryImages?: string[];
  productName: string;
  material?: string;
  selectedColor?: string;
  category?: ShoeCategory;
  theme?: 'light' | 'dark';
  onOpenShowroom3D?: () => void;
  /** Forwarded ref to the active visual frame for Fly-to-Cart animation origin */
  stageRef?: React.RefObject<HTMLDivElement | null>;
}

const EASE_OUT_EXPO: [number, number, number, number] = [0.22, 1, 0.36, 1];
const ORBIT_SPRING = { stiffness: 260, damping: 26, mass: 0.55 };

export const ProductGalleryCarousel: React.FC<ProductGalleryCarouselProps> = ({
  imageUrl,
  model3dUrl,
  galleryImages,
  productName,
  material,
  selectedColor,
  category = 'sneakers',
  theme = 'light',
  onOpenShowroom3D,
  stageRef,
}) => {
  const [viewMode, setViewMode] = useState<'photos' | '3d'>('photos');
  const [activeIndex, setActiveIndex] = useState(0);
  const [isAutoPlay, setIsAutoPlay] = useState(false);
  const [isZoomed, setIsZoomed] = useState(false);
  const [isLightboxOpen, setIsLightboxOpen] = useState(false);
  const [isPointerHovering, setIsPointerHovering] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);

  const stageContainerRef = useRef<HTMLDivElement>(null);
  const rectRef = useRef<DOMRect | null>(null);
  const dragStartRef = useRef<{ x: number; y: number; active: boolean }>({
    x: 0,
    y: 0,
    active: false,
  });

  // Motion values for 60-120fps GPU-only 3D tilt/orbit & specular sheen (zero React re-renders on pointermove)
  const rawRotateX = useMotionValue(0);
  const rawRotateY = useMotionValue(0);
  const rawPanX = useMotionValue(0);
  const rawPanY = useMotionValue(0);
  const glareX = useMotionValue(0);
  const glareY = useMotionValue(0);
  const glareOpacity = useMotionValue(0);

  const rotateX = useSpring(rawRotateX, ORBIT_SPRING);
  const rotateY = useSpring(rawRotateY, ORBIT_SPRING);
  const panX = useSpring(rawPanX, ORBIT_SPRING);
  const panY = useSpring(rawPanY, ORBIT_SPRING);

  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (!mq) return;
    setPrefersReducedMotion(mq.matches);
    const handler = (e: MediaQueryListEvent) => setPrefersReducedMotion(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  const slides: GalleryAngleSlide[] = useMemo(() => {
    const extras = (galleryImages || []).filter(
      (url) => typeof url === 'string' && url.trim().length > 0 && url !== imageUrl
    );

    const primarySrc = imageUrl;

    if (extras.length >= 2) {
      const customSlides: GalleryAngleSlide[] = [
        {
          id: 'angle-hero',
          label: 'المنظور الرئيسي',
          caption: 'عرض الاستوديو بزاوية ثلاثية الأرباع',
          angleDeg: '0°',
          src: primarySrc,
          imageStyle: { transform: 'scale(1.01)' },
          restRotateX: 0,
          restRotateY: 0,
        },
        ...extras.slice(0, 4).map((url, idx) => ({
          id: `angle-extra-${idx + 1}`,
          label:
            idx === 0
              ? 'الزاوية الجانبية'
              : idx === 1
                ? 'تفاصيل الخامة'
                : idx === 2
                  ? 'الكعب والنعل'
                  : `زاوية ${idx + 2}`,
          caption: `لقطة حقيقية للموديل (${idx + 2})`,
          angleDeg: `${(idx + 1) * 72}°`,
          src: url,
          imageStyle: { transform: 'scale(1.01)' },
          restRotateX: idx % 2 === 0 ? 2 : -2,
          restRotateY: idx % 2 === 0 ? -4 : 4,
        })),
      ];
      return customSlides;
    }

    return [
      {
        id: 'angle-hero',
        label: 'المنظور الرئيسي',
        caption: 'عرض استوديو ثلاثي الأرباع بتفاصيل متكاملة',
        angleDeg: '0°',
        src: primarySrc,
        imageStyle: {
          objectPosition: '50% 52%',
          transform: 'scale(1.02)',
        },
        restRotateX: 1.5,
        restRotateY: -3,
      },
      {
        id: 'angle-profile',
        label: 'الجانب المقابل',
        caption: 'معاينة خط التصميم الجانبي وتوازن النعل',
        angleDeg: '90°',
        src: extras[0] || primarySrc,
        imageStyle: extras[0]
          ? { objectPosition: '50% 50%', transform: 'scale(1.02)' }
          : {
              objectPosition: '50% 54%',
              transform: 'scaleX(-1) scale(1.08)',
            },
        restRotateX: 1,
        restRotateY: 5,
      },
      {
        id: 'angle-macro',
        label: 'تفاصيل الخامة',
        caption: material ? `تقريب دقيق لخامة: ${material}` : 'تقريب عالي الدقة للغرز والخامة العلوية',
        angleDeg: '165°',
        src: primarySrc,
        imageStyle: {
          objectPosition: '58% 42%',
          transform: 'scale(1.42)',
        },
        restRotateX: -2,
        restRotateY: -4,
      },
      {
        id: 'angle-sole',
        label: 'الكعب والنعل',
        caption: 'تركيز على ثبات الكعب وارتفاع النعل السفلي',
        angleDeg: '240°',
        src: primarySrc,
        imageStyle: {
          objectPosition: '32% 72%',
          transform: 'scale(1.36) scaleX(-1)',
        },
        restRotateX: 3,
        restRotateY: 4,
      },
      {
        id: 'angle-top',
        label: 'منظور علوي 3D',
        caption: 'إسقاط مجسّم يُبرز انسيابية المقدمة واللّسان',
        angleDeg: '315°',
        src: primarySrc,
        imageStyle: {
          objectPosition: '50% 34%',
          transform: 'scale(1.22)',
        },
        restRotateX: 7,
        restRotateY: -5,
      },
    ];
  }, [imageUrl, galleryImages, material]);

  const totalSlides = slides.length;
  const activeSlide = slides[activeIndex] || slides[0];

  // Reset gallery cleanly when switching to a different product
  useEffect(() => {
    setActiveIndex(0);
    setIsZoomed(false);
    setIsAutoPlay(false);
    setIsLightboxOpen(false);
  }, [imageUrl]);

  // Apply gentle resting 3D orientation when active slide changes
  useEffect(() => {
    if (prefersReducedMotion) {
      rawRotateX.set(0);
      rawRotateY.set(0);
      rawPanX.set(0);
      rawPanY.set(0);
      return;
    }
    rawRotateX.set(activeSlide.restRotateX);
    rawRotateY.set(activeSlide.restRotateY);
    rawPanX.set(0);
    rawPanY.set(0);
  }, [activeSlide, prefersReducedMotion, rawRotateX, rawRotateY, rawPanX, rawPanY]);

  const goToIndex = useCallback(
    (nextIndex: number) => {
      const normalized = ((nextIndex % totalSlides) + totalSlides) % totalSlides;
      setActiveIndex(normalized);
      setIsZoomed(false);
    },
    [totalSlides]
  );

  const goNext = useCallback(() => goToIndex(activeIndex + 1), [activeIndex, goToIndex]);
  const goPrev = useCallback(() => goToIndex(activeIndex - 1), [activeIndex, goToIndex]);

  // Auto-orbit through angles when enabled (pauses while hovering, dragging, zoomed, or reduced motion)
  useEffect(() => {
    if (!isAutoPlay || isPointerHovering || isDragging || isZoomed || prefersReducedMotion) {
      return;
    }
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % totalSlides);
    }, 3200);
    return () => window.clearInterval(timer);
  }, [isAutoPlay, isPointerHovering, isDragging, isZoomed, prefersReducedMotion, totalSlides]);

  // Keyboard navigation in lightbox
  useEffect(() => {
    if (!isLightboxOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsLightboxOpen(false);
      if (e.key === 'ArrowLeft') goNext();
      if (e.key === 'ArrowRight') goPrev();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isLightboxOpen, goNext, goPrev]);

  const handleStageKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      goNext();
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      goPrev();
    }
  };

  const handlePointerEnter = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'touch') return;
    setIsPointerHovering(true);
    rectRef.current = stageContainerRef.current?.getBoundingClientRect() || null;
    if (!prefersReducedMotion) {
      glareOpacity.set(1);
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button')) return;
    rectRef.current = stageContainerRef.current?.getBoundingClientRect() || null;
    dragStartRef.current = { x: e.clientX, y: e.clientY, active: true };
    setIsDragging(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = rectRef.current || stageContainerRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) return;

    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;

    if (isZoomed) {
      rawPanX.set(-nx * rect.width * 0.36);
      rawPanY.set(-ny * rect.height * 0.36);
      rawRotateX.set(0);
      rawRotateY.set(0);
      return;
    }

    if (prefersReducedMotion) return;

    if (dragStartRef.current.active) {
      const dx = e.clientX - dragStartRef.current.x;
      const dy = e.clientY - dragStartRef.current.y;
      const clampedY = Math.max(-22, Math.min(22, dx * 0.16));
      const clampedX = Math.max(-14, Math.min(14, -dy * 0.12));
      rawRotateY.set(clampedY);
      rawRotateX.set(clampedX);
      glareX.set(nx * rect.width * 0.6);
      glareY.set(ny * rect.height * 0.6);
      return;
    }

    if (e.pointerType !== 'touch') {
      rawRotateX.set(activeSlide.restRotateX - ny * 14);
      rawRotateY.set(activeSlide.restRotateY + nx * 18);
      glareX.set(nx * rect.width * 0.62);
      glareY.set(ny * rect.height * 0.62);
    }
  };

  const finalizeDrag = (clientX?: number) => {
    if (dragStartRef.current.active && typeof clientX === 'number' && !isZoomed) {
      const deltaX = clientX - dragStartRef.current.x;
      if (Math.abs(deltaX) > 48) {
        // RTL-natural swipe: drag right -> next, drag left -> prev
        if (deltaX > 0) {
          goNext();
        } else {
          goPrev();
        }
      }
    }
    dragStartRef.current.active = false;
    setIsDragging(false);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    finalizeDrag(e.clientX);
  };

  const handlePointerLeave = () => {
    finalizeDrag();
    setIsPointerHovering(false);
    rectRef.current = null;
    rawRotateX.set(prefersReducedMotion ? 0 : activeSlide.restRotateX);
    rawRotateY.set(prefersReducedMotion ? 0 : activeSlide.restRotateY);
    rawPanX.set(0);
    rawPanY.set(0);
    glareOpacity.set(0);
  };

  const handleResetView = () => {
    setIsZoomed(false);
    setActiveIndex(0);
    rawRotateX.set(prefersReducedMotion ? 0 : slides[0].restRotateX);
    rawRotateY.set(prefersReducedMotion ? 0 : slides[0].restRotateY);
    rawPanX.set(0);
    rawPanY.set(0);
  };

  // Compute signed shortest circular offset (-2, -1, 0, +1, +2) for true 3D coverflow geometry
  const getRelativeOffset = (index: number) => {
    let diff = index - activeIndex;
    if (diff > totalSlides / 2) diff -= totalSlides;
    if (diff < -totalSlides / 2) diff += totalSlides;
    return diff;
  };

  return (
    <div className="space-y-4">
      {/* Main 3D Perspective Carousel Stage */}
      <div className="glass-card rounded-2xl p-3 sm:p-4 space-y-3.5">
        {/* Clean Unboxed Header Row with Real 3D WebGL Mode Switcher */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-1">
          <div className="flex items-center gap-1 p-1 rounded-xl bg-white/75 dark:bg-[#0D1526]/85 border border-[#1D3A72]/14 dark:border-[#E6C08A]/20">
            <button
              type="button"
              onClick={() => setViewMode('photos')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                viewMode === 'photos'
                  ? 'bg-[#1D3A72] text-white dark:bg-[#E6C08A] dark:text-[#0B101B]'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-[#0F172A] dark:hover:text-white'
              }`}
            >
              <ImageIcon className="w-3.5 h-3.5" />
              <span>صور الاستوديو</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('3d')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                viewMode === '3d'
                  ? 'bg-[#1D3A72] text-white dark:bg-[#E6C08A] dark:text-[#0B101B]'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-[#0F172A] dark:hover:text-white'
              }`}
            >
              <Box className="w-3.5 h-3.5" />
              <span>تشريح الخامة 3D</span>
            </button>
          </div>

          {viewMode === 'photos' ? (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setIsAutoPlay((prev) => !prev)}
                disabled={prefersReducedMotion}
                title={isAutoPlay ? 'إيقاف العرض التلقائي' : 'تشغيل التدوير التلقائي للزوايا'}
                aria-label={isAutoPlay ? 'إيقاف العرض التلقائي' : 'تشغيل التدوير التلقائي للزوايا'}
                className={`h-8 px-2.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-40 whitespace-nowrap shrink-0 ${
                  isAutoPlay
                    ? 'bg-[#1D3A72] text-white dark:bg-[#E6C08A] dark:text-[#0B101B]'
                    : 'glass-chip text-[#0F172A] dark:text-zinc-200 hover:border-[#1D3A72] dark:hover:border-[#E6C08A]'
                }`}
              >
                {isAutoPlay ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                <span className="hidden sm:inline">{isAutoPlay ? 'إيقاف' : 'تدوير'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setIsZoomed((prev) => {
                    const next = !prev;
                    if (!next) {
                      rawPanX.set(0);
                      rawPanY.set(0);
                    }
                    return next;
                  });
                }}
                title={isZoomed ? 'إلغاء التكبير' : 'تكبير لفحص الخامة'}
                aria-label={isZoomed ? 'إلغاء التكبير' : 'تكبير لفحص الخامة'}
                className={`h-8 w-8 rounded-lg inline-flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
                  isZoomed
                    ? 'bg-[#1D3A72] text-white dark:bg-[#E6C08A] dark:text-[#0B101B]'
                    : 'glass-chip text-[#0F172A] dark:text-zinc-200 hover:border-[#1D3A72] dark:hover:border-[#E6C08A]'
                }`}
              >
                {isZoomed ? <ZoomOut className="w-4 h-4" /> : <ZoomIn className="w-4 h-4" />}
              </button>

              <button
                type="button"
                onClick={handleResetView}
                title="إعادة ضبط الزاوية"
                aria-label="إعادة ضبط الزاوية"
                className="h-8 w-8 rounded-lg glass-chip text-[#0F172A] dark:text-zinc-200 hover:border-[#1D3A72] dark:hover:border-[#E6C08A] inline-flex items-center justify-center transition-colors cursor-pointer shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                onClick={() => setIsLightboxOpen(true)}
                title="عرض بملء الشاشة"
                aria-label="عرض بملء الشاشة"
                className="h-8 w-8 rounded-lg glass-chip text-[#0F172A] dark:text-zinc-200 hover:border-[#1D3A72] dark:hover:border-[#E6C08A] inline-flex items-center justify-center transition-colors cursor-pointer shrink-0"
              >
                <Maximize2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <span className="text-[11px] text-zinc-600 dark:text-zinc-400">
              اسحب 360° · اضغط على أي طبقة للتعرف على الخامة
            </span>
          )}
        </div>

        {viewMode === '3d' ? (
          <div ref={stageRef}>
            <Shoe3DStage
              category={category}
              colorLabel={selectedColor}
              title={productName}
              subtitle={material ? `خامة: ${material}` : undefined}
              referenceImageUrl={imageUrl}
              model3dUrl={model3dUrl}
              theme={theme}
              variant="pdp"
              defaultTab="layers"
              defaultCollapsed={false}
              onOpenShowroom={onOpenShowroom3D}
            />
          </div>
        ) : (
          <>
        {/* 3D Spatial Viewport */}
        <div
          ref={stageContainerRef}
          tabIndex={0}
          role="region"
          aria-roledescription="carousel"
          aria-label={`معرض ثلاثي الأبعاد لحذاء ${productName}`}
          onKeyDown={handleStageKeyDown}
          onPointerEnter={handlePointerEnter}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerLeave={handlePointerLeave}
          className={`relative aspect-[4/3] w-full rounded-xl overflow-hidden select-none touch-pan-y focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D3A72] dark:focus-visible:ring-[#E6C08A] bg-gradient-to-b from-[#EDF2FA] via-[#F7F9FD] to-[#E5ECF7] dark:from-[#0C1322] dark:via-[#121D33] dark:to-[#0A101C] ${
            isZoomed ? 'cursor-zoom-out' : isDragging ? 'cursor-grabbing' : 'cursor-grab'
          }`}
          style={{ perspective: '1250px' }}
        >
          {/* Subtle Architectural Studio Floor Grid & Contact Elliptical Shadow */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-6 bottom-3 h-10 rounded-[100%] bg-[radial-gradient(ellipse_at_center,rgba(15,23,42,0.18)_0%,rgba(15,23,42,0.05)_52%,transparent_76%)] dark:bg-[radial-gradient(ellipse_at_center,rgba(0,0,0,0.58)_0%,rgba(230,192,138,0.08)_55%,transparent_78%)]"
          />

          {/* 3D Coverflow Plane Stack */}
          <div
            className="relative w-full h-full flex items-center justify-center"
            style={{ transformStyle: 'preserve-3d' }}
          >
            {slides.map((slide, index) => {
              const offset = getRelativeOffset(index);
              const isActive = offset === 0;
              const isAdjacent = Math.abs(offset) === 1;
              const isVisible = Math.abs(offset) <= 1;

              // In RTL layout, negative offset sits to the right, positive offset to the left
              const translateXPercent = offset * -54;
              const translateZPx = isActive ? 28 : isAdjacent ? -160 : -280;
              const coverflowRotateY = offset * 34;
              const cardScale = isActive ? 1 : isAdjacent ? 0.76 : 0.62;
              const cardOpacity = isActive ? 1 : isAdjacent ? 0.56 : 0;

              return (
                <motion.div
                  key={slide.id}
                  initial={false}
                  animate={{
                    x: `${translateXPercent}%`,
                    z: translateZPx,
                    rotateY: prefersReducedMotion ? 0 : coverflowRotateY,
                    scale: cardScale,
                    opacity: cardOpacity,
                  }}
                  transition={{
                    duration: prefersReducedMotion ? 0.15 : 0.42,
                    ease: EASE_OUT_EXPO,
                  }}
                  onClick={() => {
                    if (!isActive && isAdjacent) {
                      goToIndex(index);
                    }
                  }}
                  aria-hidden={!isVisible}
                  className={`absolute w-[84%] sm:w-[78%] h-[82%] sm:h-[84%] rounded-2xl ${
                    isActive
                      ? 'z-20'
                      : isAdjacent
                        ? 'z-10 cursor-pointer hover:opacity-80'
                        : 'z-0 pointer-events-none'
                  }`}
                  style={{ transformStyle: 'preserve-3d' }}
                >
                  {isActive ? (
                    <motion.div
                      ref={stageRef}
                      style={{
                        rotateX: isZoomed ? 0 : rotateX,
                        rotateY: isZoomed ? 0 : rotateY,
                        transformStyle: 'preserve-3d',
                      }}
                      className="relative w-full h-full rounded-2xl overflow-hidden border border-[#1D3A72]/15 dark:border-[#E6C08A]/25 shadow-[0_22px_50px_-14px_rgba(15,23,42,0.28)] dark:shadow-[0_26px_60px_-14px_rgba(0,0,0,0.75)] bg-[#F3F6FC] dark:bg-[#0F172A] will-change-transform"
                    >
                      <motion.div
                        style={{
                          x: isZoomed ? panX : 0,
                          y: isZoomed ? panY : 0,
                          scale: isZoomed ? 1.65 : 1,
                        }}
                        transition={{ duration: 0.28, ease: EASE_OUT_EXPO }}
                        className="w-full h-full will-change-transform"
                      >
                        <div className="w-full h-full" style={slide.imageStyle}>
                          <ShoeImage
                            src={slide.src}
                            alt={`${productName} — ${slide.label}`}
                            className="w-full h-full object-cover pointer-events-none"
                          />
                        </div>
                      </motion.div>

                      {/* Dynamic Specular Studio Reflection */}
                      {!isZoomed && !prefersReducedMotion && (
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-0 overflow-hidden rounded-2xl"
                        >
                          <motion.div
                            style={{
                              x: glareX,
                              y: glareY,
                              opacity: glareOpacity,
                              background:
                                'radial-gradient(circle, rgba(255,252,245,0.34) 0%, rgba(230,192,138,0.12) 42%, transparent 68%)',
                            }}
                            className="absolute -inset-1/2 mix-blend-overlay dark:mix-blend-soft-light transition-opacity duration-200"
                          />
                        </div>
                      )}

                      {/* Subtle Bottom Legibility Scrim with Angle Caption */}
                      <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#0B101B]/78 via-[#0B101B]/32 to-transparent px-4 py-3 flex items-end justify-between gap-2 text-white">
                        <div className="min-w-0">
                          <p className="text-xs font-semibold truncate">{slide.label}</p>
                          <p className="text-[11px] text-white/80 truncate">{slide.caption}</p>
                        </div>
                        <span className="font-mono-num text-[11px] text-[#E6C08A] font-semibold shrink-0">
                          {activeIndex + 1} / {totalSlides}
                        </span>
                      </div>
                    </motion.div>
                  ) : (
                    <div className="w-full h-full rounded-2xl overflow-hidden border border-[#1D3A72]/12 dark:border-white/10 shadow-lg bg-[#EEF3FB] dark:bg-[#0E1626]">
                      <div className="w-full h-full" style={slide.imageStyle}>
                        <ShoeImage
                          src={slide.src}
                          alt={`${productName} — ${slide.label}`}
                          className="w-full h-full object-cover pointer-events-none"
                        />
                      </div>
                    </div>
                  )}
                </motion.div>
              );
            })}
          </div>

          {/* Previous / Next Carousel Navigation Arrows */}
          <button
            type="button"
            onClick={goPrev}
            aria-label="الزاوية السابقة"
            className="absolute right-2.5 top-1/2 -translate-y-1/2 z-30 w-10 h-10 rounded-full bg-white/88 dark:bg-[#0F172A]/88 border border-[#1D3A72]/15 dark:border-[#E6C08A]/25 text-[#0F172A] dark:text-zinc-100 hover:bg-white dark:hover:bg-[#1B2B4B] shadow-md flex items-center justify-center transition-colors cursor-pointer"
          >
            <ChevronRight className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={goNext}
            aria-label="الزاوية التالية"
            className="absolute left-2.5 top-1/2 -translate-y-1/2 z-30 w-10 h-10 rounded-full bg-white/88 dark:bg-[#0F172A]/88 border border-[#1D3A72]/15 dark:border-[#E6C08A]/25 text-[#0F172A] dark:text-zinc-100 hover:bg-white dark:hover:bg-[#1B2B4B] shadow-md flex items-center justify-center transition-colors cursor-pointer"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
        </div>

        {/* Interactive Angle Selector Thumbnails */}
        <div className="grid grid-cols-5 gap-2">
          {slides.map((slide, index) => {
            const isActive = index === activeIndex;
            return (
              <button
                key={slide.id}
                type="button"
                onClick={() => goToIndex(index)}
                aria-pressed={isActive}
                className={`group relative rounded-xl p-1 text-right transition-all cursor-pointer border ${
                  isActive
                    ? 'border-[#1D3A72] dark:border-[#E6C08A] bg-[#1D3A72]/8 dark:bg-[#E6C08A]/10 shadow-sm'
                    : 'border-[#1D3A72]/10 dark:border-white/10 bg-white/50 dark:bg-white/[0.03] hover:border-[#1D3A72]/40 dark:hover:border-[#E6C08A]/45'
                }`}
              >
                <div className="aspect-[4/3] w-full rounded-lg overflow-hidden bg-[#EEF3FB] dark:bg-zinc-900">
                  <div className="w-full h-full" style={slide.imageStyle}>
                    <ShoeImage
                      src={slide.src}
                      alt={slide.label}
                      className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-105"
                    />
                  </div>
                </div>
                <span
                  className={`mt-1.5 block text-[10px] sm:text-[11px] font-medium text-center truncate px-0.5 ${
                    isActive
                      ? 'text-[#1D3A72] dark:text-[#E6C08A] font-bold'
                      : 'text-zinc-600 dark:text-zinc-400'
                  }`}
                >
                  {slide.label}
                </span>
              </button>
            );
          })}
        </div>

        {/* Quiet Single-Line Interaction Hint */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-1 pt-0.5 text-[11px] text-zinc-500 dark:text-zinc-400">
          <span>اسحب الصورة أو حرّك المؤشر لاستعراض الحذاء بزوايا ثلاثية الأبعاد</span>
          {selectedColor && (
            <span className="text-zinc-600 dark:text-zinc-300 font-medium truncate">
              اللون المعروض: {selectedColor}
            </span>
          )}
        </div>
          </>
        )}
      </div>

      {/* Fullscreen 3D Lightbox Modal */}
      <AnimatePresence>
        {isLightboxOpen && (
          <motion.div
            key="gallery-3d-lightbox"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={() => setIsLightboxOpen(false)}
            className="fixed inset-0 z-50 bg-[#070B14]/88 flex items-center justify-center p-4 sm:p-8"
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label={`معاينة مكبرة لحذاء ${productName}`}
              initial={{ opacity: 0, scale: 0.95, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              transition={{ duration: 0.2, ease: EASE_OUT_EXPO }}
              onClick={(e) => e.stopPropagation()}
              className="relative w-full max-w-4xl rounded-3xl overflow-hidden bg-[#0E1626] border border-[#E6C08A]/25 shadow-2xl"
            >
              {/* Lightbox Header */}
              <div className="flex items-center justify-between gap-3 px-5 py-3.5 border-b border-white/10 text-white">
                <div className="min-w-0 flex items-center gap-2 text-xs sm:text-sm">
                  <span className="font-bold truncate">{productName}</span>
                  <span className="text-white/40" aria-hidden="true">
                    ·
                  </span>
                  <span className="text-[#E6C08A] font-medium whitespace-nowrap">
                    {activeSlide.label} ({activeSlide.angleDeg})
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setIsLightboxOpen(false)}
                  aria-label="إغلاق المعاينة المكبرة"
                  className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Lightbox Image Stage */}
              <div className="relative aspect-[16/10] w-full bg-[#090F1C] overflow-hidden flex items-center justify-center">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={activeSlide.id}
                    initial={{ opacity: 0, scale: 0.97 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 1.02 }}
                    transition={{ duration: 0.2, ease: EASE_OUT_EXPO }}
                    className="w-full h-full"
                  >
                    <div className="w-full h-full" style={activeSlide.imageStyle}>
                      <ShoeImage
                        src={activeSlide.src}
                        alt={`${productName} — ${activeSlide.label}`}
                        className="w-full h-full object-cover"
                      />
                    </div>
                  </motion.div>
                </AnimatePresence>

                <button
                  type="button"
                  onClick={goPrev}
                  aria-label="الزاوية السابقة"
                  className="absolute right-4 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-[#0B101B]/80 hover:bg-[#1D3A72] border border-white/15 text-white flex items-center justify-center transition-colors cursor-pointer"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>

                <button
                  type="button"
                  onClick={goNext}
                  aria-label="الزاوية التالية"
                  className="absolute left-4 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-[#0B101B]/80 hover:bg-[#1D3A72] border border-white/15 text-white flex items-center justify-center transition-colors cursor-pointer"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
              </div>

              {/* Lightbox Footer Angle Switcher */}
              <div className="px-5 py-3.5 bg-[#0B101B] border-t border-white/10 flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-zinc-300">{activeSlide.caption}</p>
                <div className="flex items-center gap-1.5">
                  {slides.map((slide, index) => (
                    <button
                      key={slide.id}
                      type="button"
                      onClick={() => goToIndex(index)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                        index === activeIndex
                          ? 'bg-[#E6C08A] text-[#0B101B] font-bold'
                          : 'bg-white/10 text-zinc-300 hover:bg-white/20'
                      }`}
                    >
                      {slide.label}
                    </button>
                  ))}
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
