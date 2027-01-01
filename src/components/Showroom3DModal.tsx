import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  Box,
  Camera,
  ChevronLeft,
  ChevronRight,
  Heart,
  Layers,
  RotateCcw,
  ShoppingBag,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import {
  ALL_EU_SIZES,
  CATEGORY_LABELS,
  formatEGP,
  getTotalStock,
  type Product,
} from '../types/store';
import { Shoe3DStage } from './Shoe3DStage';
import { ShoeImage } from './ShoeImage';

interface Showroom3DModalProps {
  open: boolean;
  initialProductId?: string | null;
  onClose: () => void;
  onSelectProduct: (product: Product) => void;
}

export const Showroom3DModal: React.FC<Showroom3DModalProps> = ({
  open,
  initialProductId,
  onClose,
  onSelectProduct,
}) => {
  const { products, theme, wishlist, toggleWishlist, addToCart, showToast } = useStore();
  const [activeIndex, setActiveIndex] = useState(0);
  const [selectedSize, setSelectedSize] = useState<string>('');
  const [selectedColor, setSelectedColor] = useState<string>('');
  const [stageMode, setStageMode] = useState<'photo' | '3d'>('photo');
  const [isZoomed, setIsZoomed] = useState(false);
  const [zoomOrigin, setZoomOrigin] = useState({ x: 50, y: 50 });
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });
  const [activeSpec, setActiveSpec] = useState<'upper' | 'sole' | 'comfort'>('upper');

  const showcaseProducts = useMemo(() => {
    const featured = products.filter((p) => p.featured);
    const others = products.filter((p) => !p.featured);
    return [...featured, ...others];
  }, [products]);

  useEffect(() => {
    if (!open) return;
    if (initialProductId) {
      const idx = showcaseProducts.findIndex((p) => p.id === initialProductId);
      if (idx >= 0) {
        setActiveIndex(idx);
        return;
      }
    }
    setActiveIndex(0);
  }, [open, initialProductId, showcaseProducts]);

  const activeProduct = showcaseProducts[activeIndex] || showcaseProducts[0] || null;

  useEffect(() => {
    if (!activeProduct) return;
    const firstAvailSize =
      ALL_EU_SIZES.find((sz) => Number(activeProduct.sizes?.[sz] || 0) > 0) || '';
    setSelectedSize(firstAvailSize);
    setSelectedColor(activeProduct.colors?.[0] || '');
    setIsZoomed(false);
    setZoomOrigin({ x: 50, y: 50 });
    setTilt({ rx: 0, ry: 0 });
    setActiveSpec('upper');
  }, [activeProduct?.id]);

  useEffect(() => {
    setIsZoomed(false);
    setZoomOrigin({ x: 50, y: 50 });
    setTilt({ rx: 0, ry: 0 });
  }, [stageMode]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowLeft' && showcaseProducts.length > 1) {
        setActiveIndex((prev) => (prev + 1) % showcaseProducts.length);
      }
      if (e.key === 'ArrowRight' && showcaseProducts.length > 1) {
        setActiveIndex((prev) => (prev - 1 + showcaseProducts.length) % showcaseProducts.length);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose, showcaseProducts.length]);

  if (!open || !activeProduct) return null;

  const totalStock = getTotalStock(activeProduct.sizes);
  const isSaved = wishlist.includes(activeProduct.id);
  const availableSizes = ALL_EU_SIZES.filter((sz) => Number(activeProduct.sizes?.[sz] || 0) > 0);

  const handleQuickAddToCart = () => {
    if (totalStock <= 0) return;
    const sizeToUse = selectedSize || availableSizes[0];
    if (!sizeToUse) {
      showToast('اختر مقاساً متوفراً أولاً', 'info');
      return;
    }
    const maxStock = Number(activeProduct.sizes?.[sizeToUse] || 1);
    addToCart(
      {
        productId: activeProduct.id,
        name: activeProduct.name,
        price: activeProduct.price,
        imageUrl: activeProduct.imageUrl,
        size: sizeToUse,
        color: selectedColor || activeProduct.colors?.[0] || 'الافتراضي',
        quantity: 1,
        maxStock,
      },
      { openDrawer: true }
    );
    onClose();
  };

  return (
    <AnimatePresence>
      <motion.div
        key="showroom-3d-overlay"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.2 }}
        onClick={onClose}
        className="fixed inset-0 z-50 bg-[#060A14]/86 flex items-center justify-center p-2.5 sm:p-5"
      >
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label="استوديو العرض ثلاثي الأبعاد"
          initial={{ opacity: 0, scale: 0.96, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.97, y: 10 }}
          transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
          onClick={(e) => e.stopPropagation()}
          className="relative w-full max-w-[1280px] h-[92vh] max-h-[820px] rounded-3xl overflow-hidden bg-[#F4F7FC] dark:bg-[#0B1120] border border-[#1D3A72]/20 dark:border-[#E6C08A]/25 shadow-2xl flex flex-col"
        >
          {/* Showroom Top Bar */}
          <div className="px-4 sm:px-6 py-3.5 border-b border-[#1D3A72]/12 dark:border-[#E6C08A]/18 flex items-center justify-between gap-3 shrink-0 bg-white dark:bg-[#0F172A]">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-brown-cta text-white dark:text-[#0B101B] flex items-center justify-center shrink-0">
                <Box className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h2 className="font-display text-sm sm:text-base font-extrabold text-[#0F172A] dark:text-zinc-100 truncate">
                  استوديو الفحص والتشريح 3D
                </h2>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                  افحص الصورة الحقيقية بدقة عالية مع تكبير وتأثير عمق 3D، أو انتقل لتشريح الطبقات
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {showcaseProducts.length > 1 && (
                <div className="hidden sm:flex items-center gap-1 text-xs font-mono-num text-zinc-500 dark:text-zinc-400">
                  <button
                    type="button"
                    onClick={() =>
                      setActiveIndex(
                        (prev) => (prev - 1 + showcaseProducts.length) % showcaseProducts.length
                      )
                    }
                    aria-label="الحذاء السابق"
                    className="w-8 h-8 rounded-lg border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 flex items-center justify-center cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                  <span className="px-2 font-semibold text-[#0F172A] dark:text-zinc-100">
                    {activeIndex + 1} / {showcaseProducts.length}
                  </span>
                  <button
                    type="button"
                    onClick={() => setActiveIndex((prev) => (prev + 1) % showcaseProducts.length)}
                    aria-label="الحذاء التالي"
                    className="w-8 h-8 rounded-lg border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 flex items-center justify-center cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                </div>
              )}

              <button
                type="button"
                onClick={onClose}
                aria-label="إغلاق الاستوديو ثلاثي الأبعاد"
                className="w-9 h-9 rounded-xl border border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Main Split: 3D Studio Viewport + Product Specs & Instant Cart Column */}
          <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 overflow-y-auto lg:overflow-hidden">
            {/* Main Stage: Photo-First Interactive Studio + 3D Cutaway Switcher */}
            <div className="lg:col-span-8 p-3 sm:p-4 min-h-[420px] lg:h-full flex flex-col gap-2.5">
              {/* Compact Stage Switcher */}
              <div className="flex flex-wrap items-center justify-between gap-2 shrink-0">
                <div className="inline-flex items-center p-1 rounded-xl bg-white dark:bg-[#0F172A] border border-[#1D3A72]/15 dark:border-[#E6C08A]/20 shadow-sm">
                  <button
                    type="button"
                    onClick={() => setStageMode('photo')}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                      stageMode === 'photo'
                        ? 'bg-[#1D3A72] dark:bg-[#E6C08A] text-white dark:text-[#0B101B]'
                        : 'text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                    }`}
                  >
                    <Camera className="w-3.5 h-3.5" />
                    <span>صورة تفاعلية عالية الدقة</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setStageMode('3d')}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                      stageMode === '3d'
                        ? 'bg-[#1D3A72] dark:bg-[#E6C08A] text-white dark:text-[#0B101B]'
                        : 'text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                    }`}
                  >
                    <Layers className="w-3.5 h-3.5" />
                    <span>عرض 3D (.glb / توضيحي)</span>
                  </button>
                </div>

                {stageMode === 'photo' && (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setIsZoomed((prev) => !prev);
                        setTilt({ rx: 0, ry: 0 });
                      }}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                        isZoomed
                          ? 'bg-[#1D3A72] dark:bg-[#E6C08A] border-[#1D3A72] dark:border-[#E6C08A] text-white dark:text-[#0B101B]'
                          : 'bg-white dark:bg-[#0F172A] border-zinc-200 dark:border-zinc-700 text-[#0F172A] dark:text-zinc-200 hover:border-[#1D3A72]'
                      }`}
                    >
                      {isZoomed ? (
                        <>
                          <ZoomOut className="w-3.5 h-3.5" />
                          <span>إلغاء التكبير</span>
                        </>
                      ) : (
                        <>
                          <ZoomIn className="w-3.5 h-3.5" />
                          <span>تكبير 2× للتفاصيل</span>
                        </>
                      )}
                    </button>
                    {isZoomed && (
                      <button
                        type="button"
                        onClick={() => {
                          setIsZoomed(false);
                          setZoomOrigin({ x: 50, y: 50 });
                          setTilt({ rx: 0, ry: 0 });
                        }}
                        aria-label="إعادة ضبط الصورة"
                        className="w-8 h-8 rounded-lg bg-white dark:bg-[#0F172A] border border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 flex items-center justify-center cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                )}
              </div>

              {stageMode === 'photo' ? (
                <div className="flex-1 min-h-0 flex flex-col gap-2.5">
                  {/* Interactive 3D-Tilt & Zoom Loupe Stage */}
                  <div
                    onMouseMove={(e) => {
                      const rect = e.currentTarget.getBoundingClientRect();
                      const nx = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
                      const ny = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
                      if (isZoomed) {
                        setZoomOrigin({ x: nx * 100, y: ny * 100 });
                      } else {
                        setTilt({
                          rx: (0.5 - ny) * 10,
                          ry: (nx - 0.5) * 12,
                        });
                      }
                    }}
                    onMouseLeave={() => {
                      setTilt({ rx: 0, ry: 0 });
                      if (isZoomed) {
                        setZoomOrigin({ x: 50, y: 50 });
                      }
                    }}
                    onClick={() => {
                      setIsZoomed((prev) => !prev);
                      setTilt({ rx: 0, ry: 0 });
                    }}
                    className={`relative flex-1 min-h-[290px] rounded-2xl overflow-hidden border border-[#1D3A72]/15 dark:border-[#E6C08A]/20 select-none flex items-center justify-center ${
                      theme === 'dark'
                        ? 'bg-gradient-to-b from-[#161E2E] via-[#1E293B] to-[#0F1624]'
                        : 'bg-gradient-to-b from-[#E9EEF5] via-[#F5F7FA] to-[#DDE5EF]'
                    } ${isZoomed ? 'cursor-zoom-out' : 'cursor-zoom-in'}`}
                    style={{ perspective: '1100px' }}
                  >
                    {/* Subtle Studio Floor Spot */}
                    <div
                      aria-hidden="true"
                      className={`pointer-events-none absolute inset-x-[12%] bottom-[8%] h-14 rounded-full blur-2xl ${
                        theme === 'dark' ? 'bg-black/60' : 'bg-[#0F172A]/16'
                      }`}
                    />

                    {/* Real Product Image with smooth 3D tilt or 2.15x loupe pan */}
                    <div
                      className="relative w-full h-full flex items-center justify-center p-4 sm:p-8"
                      style={{
                        transform: isZoomed
                          ? 'scale(2.15)'
                          : `rotateX(${tilt.rx.toFixed(2)}deg) rotateY(${tilt.ry.toFixed(2)}deg) scale(1)`,
                        transformOrigin: isZoomed
                          ? `${zoomOrigin.x.toFixed(1)}% ${zoomOrigin.y.toFixed(1)}%`
                          : '50% 50%',
                        transition: isZoomed
                          ? 'transform 0.22s ease-out, transform-origin 0.08s linear'
                          : 'transform 0.25s cubic-bezier(0.22, 1, 0.36, 1)',
                        willChange: 'transform',
                      }}
                    >
                      <ShoeImage
                        src={activeProduct.imageUrl}
                        alt={activeProduct.name}
                        className="max-h-full max-w-full w-auto h-auto object-contain rounded-2xl shadow-[0_24px_50px_-12px_rgba(15,23,42,0.28)]"
                      />
                    </div>

                    {/* Subtle Corner Hint Pill (stays out of the shoe center) */}
                    <div className="pointer-events-none absolute top-3 right-3 px-2.5 py-1 rounded-lg bg-[#0F172A]/82 text-zinc-100 text-[11px] font-medium border border-white/10">
                      {isZoomed
                        ? 'حرّك المؤشر لتفحص الخامة والخياطة · اضغط للعودة'
                        : 'حرّك لإمالة 3D · اضغط على الصورة للتكبير 2×'}
                    </div>
                  </div>

                  {/* Practical Material & Construction Strip (never overlaps the shoe) */}
                  <div className="shrink-0 rounded-2xl bg-white dark:bg-[#0F172A] border border-[#1D3A72]/12 dark:border-[#E6C08A]/18 px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {(
                          [
                            { id: 'upper', label: 'الخامة العلوية' },
                            { id: 'sole', label: 'النعل والثبات' },
                            { id: 'comfort', label: 'الراحة والمقاس' },
                          ] as const
                        ).map((tab) => (
                          <button
                            key={tab.id}
                            type="button"
                            onClick={() => setActiveSpec(tab.id)}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                              activeSpec === tab.id
                                ? 'bg-[#1D3A72] dark:bg-[#E6C08A] text-white dark:text-[#0B101B]'
                                : 'bg-zinc-100 dark:bg-zinc-800/80 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-200 dark:hover:bg-zinc-700'
                            }`}
                          >
                            {tab.label}
                          </button>
                        ))}
                      </div>
                      <p className="text-xs text-zinc-600 dark:text-zinc-300 leading-snug">
                        {activeSpec === 'upper' &&
                          `مصنوع من ${activeProduct.material || 'خامات منتقاة عالية المتانة'} بتشطيب متقن مناسب لفئة ${CATEGORY_LABELS[activeProduct.category]}.`}
                        {activeSpec === 'sole' &&
                          `نعل مدعّم مصمم لتوازن الحركة وتقليل الانزلاق في الاستخدام اليومي (${selectedColor || activeProduct.colors?.[0] || 'اللون الأساسي'}).`}
                        {activeSpec === 'comfort' &&
                          `تبطين داخلي مريح للقدم مع إمكانية الاستبدال المجاني للمقاس خلال 14 يوماً.`}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => setStageMode('3d')}
                      className="shrink-0 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-[#1D3A72]/25 dark:border-[#E6C08A]/35 text-[#1D3A72] dark:text-[#E6C08A] hover:bg-[#1D3A72]/8 dark:hover:bg-[#E6C08A]/10 text-xs font-bold transition-colors cursor-pointer"
                    >
                      <Layers className="w-3.5 h-3.5" />
                      <span>افتح تشريح 3D</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex-1 min-h-0 flex flex-col">
                  <Shoe3DStage
                    category={activeProduct.category}
                    colorLabel={selectedColor || activeProduct.colors?.[0]}
                    title={activeProduct.name}
                    subtitle={`${CATEGORY_LABELS[activeProduct.category]} · ${activeProduct.material}`}
                    referenceImageUrl={activeProduct.imageUrl}
                    model3dUrl={activeProduct.model3dUrl}
                    theme={theme}
                    variant="showroom"
                    defaultTab="layers"
                    defaultCollapsed={false}
                    className="flex-1 min-h-0"
                  />
                </div>
              )}
            </div>

            {/* Product Details & Direct Order Sidebar */}
            <div className="lg:col-span-4 border-t lg:border-t-0 lg:border-r border-[#1D3A72]/12 dark:border-[#E6C08A]/18 bg-white dark:bg-[#0F172A] p-4 sm:p-5 flex flex-col justify-between gap-5 overflow-y-auto">
              <div className="space-y-4">
                <div className="flex items-start gap-3">
                  <div className="w-16 h-16 rounded-xl overflow-hidden bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shrink-0">
                    <ShoeImage
                      src={activeProduct.imageUrl}
                      alt={activeProduct.name}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-[11px] font-semibold text-[#1D3A72] dark:text-[#E6C08A]">
                      {CATEGORY_LABELS[activeProduct.category]}
                    </p>
                    <h3 className="font-display text-base font-extrabold text-[#0F172A] dark:text-zinc-100 leading-snug">
                      {activeProduct.name}
                    </h3>
                    <div className="flex items-baseline gap-2 mt-1 font-mono-num">
                      <span className="text-lg font-extrabold text-[#0F172A] dark:text-white">
                        {formatEGP(activeProduct.price)}
                      </span>
                      {activeProduct.oldPrice > activeProduct.price && (
                        <span className="text-xs text-zinc-400 line-through">
                          {formatEGP(activeProduct.oldPrice)}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
                  {activeProduct.description}
                </p>

                {/* Product Color Variants */}
                {activeProduct.colors && activeProduct.colors.length > 0 && (
                  <div className="space-y-1.5">
                    <span className="text-xs font-bold text-[#0F172A] dark:text-zinc-200 block">
                      الألوان المتاحة للموديل:
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {activeProduct.colors.map((color) => (
                        <button
                          key={color}
                          type="button"
                          onClick={() => setSelectedColor(color)}
                          className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                            selectedColor === color
                              ? 'border-[#1D3A72] dark:border-[#E6C08A] bg-[#1D3A72]/10 dark:bg-[#E6C08A]/15 text-[#1D3A72] dark:text-[#E6C08A] font-bold'
                              : 'border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-300 hover:border-zinc-400'
                          }`}
                        >
                          {color}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Quick EU Size Picker */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-[#0F172A] dark:text-zinc-200">
                      اختر مقاسك (EU):
                    </span>
                    <span className="text-[11px] text-zinc-500 dark:text-zinc-400 font-mono-num">
                      {totalStock > 0 ? `متوفر ${totalStock} قطعة` : 'نفد المخزون'}
                    </span>
                  </div>
                  <div className="grid grid-cols-5 gap-1.5">
                    {ALL_EU_SIZES.map((sz) => {
                      const stock = Number(activeProduct.sizes?.[sz] || 0);
                      const isSelected = selectedSize === sz;
                      return (
                        <button
                          key={sz}
                          type="button"
                          disabled={stock <= 0}
                          onClick={() => setSelectedSize(sz)}
                          className={`py-1.5 rounded-lg text-xs font-mono-num font-bold border transition-colors ${
                            stock <= 0
                              ? 'border-zinc-200 dark:border-zinc-800 text-zinc-400 dark:text-zinc-600 line-through opacity-50 cursor-not-allowed'
                              : isSelected
                                ? 'bg-[#1D3A72] dark:bg-[#E6C08A] border-[#1D3A72] dark:border-[#E6C08A] text-white dark:text-[#0B101B] cursor-pointer'
                                : 'border-zinc-200 dark:border-zinc-700 text-[#0F172A] dark:text-zinc-200 hover:border-[#1D3A72] dark:hover:border-[#E6C08A] cursor-pointer'
                          }`}
                        >
                          {sz}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    disabled={totalStock <= 0}
                    onClick={handleQuickAddToCart}
                    className="btn-shine flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-brown-cta text-white dark:text-[#0B101B] text-xs sm:text-sm font-bold rounded-xl disabled:opacity-50 cursor-pointer"
                  >
                    <ShoppingBag className="w-4 h-4" />
                    <span>{totalStock > 0 ? 'أضف إلى السلة' : 'غير متوفر'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => void toggleWishlist(activeProduct.id)}
                    aria-label={isSaved ? 'إزالة من قائمة الرغبات' : 'حفظ في قائمة الرغبات'}
                    className={`w-10 h-10 rounded-xl border flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
                      isSaved
                        ? 'bg-red-500 border-red-500 text-white'
                        : 'border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-300 hover:border-red-400'
                    }`}
                  >
                    <Heart className={`w-4 h-4 ${isSaved ? 'fill-current' : ''}`} />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    onSelectProduct(activeProduct);
                    onClose();
                  }}
                  className="w-full inline-flex items-center justify-center gap-1.5 py-2 text-xs font-semibold text-[#1D3A72] dark:text-[#E6C08A] hover:underline cursor-pointer"
                >
                  <span>فتح صفحة تفاصيل الحذاء الكاملة</span>
                  <ArrowLeft className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Catalog Switcher Strip inside Showroom */}
              {showcaseProducts.length > 1 && (
                <div className="pt-3 border-t border-zinc-200 dark:border-zinc-800 space-y-2">
                  <span className="text-[11px] font-bold text-zinc-500 dark:text-zinc-400 block">
                    بدّل بين موديلات المتجر داخل الاستوديو:
                  </span>
                  <div className="flex items-center gap-2 overflow-x-auto pb-1">
                    {showcaseProducts.map((item, idx) => {
                      const active = idx === activeIndex;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => setActiveIndex(idx)}
                          className={`flex items-center gap-2 p-1.5 rounded-xl border text-right shrink-0 transition-all cursor-pointer ${
                            active
                              ? 'border-[#1D3A72] dark:border-[#E6C08A] bg-[#1D3A72]/8 dark:bg-[#E6C08A]/12'
                              : 'border-zinc-200 dark:border-zinc-800 hover:border-zinc-400'
                          }`}
                        >
                          <div className="w-10 h-10 rounded-lg overflow-hidden bg-zinc-100 dark:bg-zinc-900 shrink-0">
                            <ShoeImage
                              src={item.imageUrl}
                              alt={item.name}
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <div className="max-w-[100px]">
                            <p className="text-[11px] font-bold text-[#0F172A] dark:text-zinc-100 truncate">
                              {item.name}
                            </p>
                            <p className="text-[10px] font-mono-num text-zinc-500 dark:text-zinc-400">
                              {formatEGP(item.price)}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
};
