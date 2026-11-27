import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  Check,
  Heart,
  Ruler,
  Scale,
  ShoppingBag,
  Star,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import {
  ALL_EU_SIZES,
  CATEGORY_LABELS,
  formatEGP,
  getTotalStock,
  type Product,
} from '../types/store';
import { PriceDropAlertBox } from './PriceDropAlertBox';
import { ShoeImage } from './ShoeImage';

interface ProductQuickViewModalProps {
  product: Product | null;
  onClose: () => void;
  onViewFullProduct: (product: Product) => void;
  onOpenSizeGuide: () => void;
  isCompared?: boolean;
  onToggleCompare?: (product: Product) => void;
}

export const ProductQuickViewModal: React.FC<ProductQuickViewModalProps> = ({
  product,
  onClose,
  onViewFullProduct,
  onOpenSizeGuide,
  isCompared = false,
  onToggleCompare,
}) => {
  const { wishlist, toggleWishlist, addToCart, showToast } = useStore();
  const [selectedColor, setSelectedColor] = useState('');
  const [selectedSize, setSelectedSize] = useState('');
  const [sizeError, setSizeError] = useState(false);

  useEffect(() => {
    if (!product) return;
    setSelectedColor(product.colors?.[0] || 'الافتراضي');
    const firstAvailable = ALL_EU_SIZES.find((sz) => Number(product.sizes?.[sz] || 0) > 0) || '';
    setSelectedSize(firstAvailable);
    setSizeError(false);
  }, [product]);

  useEffect(() => {
    if (!product) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [product, onClose]);

  if (!product) return null;

  const isSaved = wishlist.includes(product.id);
  const totalStock = getTotalStock(product.sizes);
  const selectedSizeStock = selectedSize ? Number(product.sizes?.[selectedSize] || 0) : 0;
  const ratingAvg = Number(product.ratingAvg || 0);
  const reviewCount = Number(product.reviewCount || 0);

  const handleAdd = () => {
    if (!selectedSize || selectedSizeStock <= 0) {
      setSizeError(true);
      showToast('اختر مقاساً متوفراً أولاً قبل الإضافة للسلة', 'info');
      return;
    }
    setSizeError(false);
    addToCart(
      {
        productId: product.id,
        name: product.name,
        price: product.price,
        imageUrl: product.imageUrl,
        size: selectedSize,
        color: selectedColor,
        quantity: 1,
        maxStock: selectedSizeStock,
      },
      { openDrawer: true }
    );
    onClose();
  };

  return (
    <AnimatePresence>
      <motion.div
        key="quick-view-backdrop"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.18 }}
        className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0B101B]/60 backdrop-blur-[4px]"
        role="dialog"
        aria-modal="true"
        aria-label={`معاينة سريعة: ${product.name}`}
        onClick={onClose}
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 8 }}
          transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
          onClick={(e) => e.stopPropagation()}
          className="relative w-full max-w-3xl max-h-[90vh] overflow-y-auto glass-modal rounded-2xl border border-white/60 dark:border-[#E6C08A]/25 shadow-2xl"
        >
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق المعاينة السريعة"
            className="absolute top-3.5 left-3.5 z-10 w-9 h-9 rounded-full glass-chip flex items-center justify-center text-zinc-700 dark:text-zinc-200 hover:brightness-110 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>

          <div className="grid grid-cols-1 md:grid-cols-12">
            {/* Image Column */}
            <div className="md:col-span-5 bg-zinc-100/80 dark:bg-zinc-900/70 flex flex-col justify-between">
              <div className="aspect-[4/3] md:aspect-auto md:h-full relative overflow-hidden">
                <ShoeImage
                  src={product.imageUrl}
                  alt={product.name}
                  className="w-full h-full object-cover"
                />
              </div>
            </div>

            {/* Details & Fast Purchase Controls */}
            <div className="md:col-span-7 p-6 space-y-5">
              <div className="space-y-2 border-b border-zinc-200/80 dark:border-zinc-800 pb-4">
                <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
                  <span>{CATEGORY_LABELS[product.category]}</span>
                  {product.sku && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-num">{product.sku}</span>
                    </>
                  )}
                  <span aria-hidden="true">·</span>
                  <span>{totalStock > 0 ? 'متوفر الآن' : 'نفد المخزون'}</span>
                </div>

                <h2 className="font-display text-xl sm:text-2xl font-extrabold text-[#0F172A] dark:text-zinc-50 leading-snug">
                  {product.name}
                </h2>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <div className="flex items-baseline gap-2.5 font-mono-num">
                    <span className="text-xl font-bold text-[#0F172A] dark:text-white">
                      {formatEGP(product.price)}
                    </span>
                    {product.oldPrice > product.price && (
                      <span className="text-sm text-zinc-400 line-through">
                        {formatEGP(product.oldPrice)}
                      </span>
                    )}
                  </div>

                  {reviewCount > 0 && (
                    <div className="inline-flex items-center gap-1 text-xs font-mono-num text-zinc-600 dark:text-zinc-300">
                      <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                      <strong className="text-[#0F172A] dark:text-white">
                        {ratingAvg.toFixed(1)}
                      </strong>
                      <span>({reviewCount})</span>
                    </div>
                  )}
                </div>
              </div>

              <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-300 leading-relaxed line-clamp-2">
                {product.description}
              </p>

              {/* Colors */}
              {product.colors && product.colors.length > 0 && (
                <div className="space-y-2">
                  <span className="text-xs font-semibold text-zinc-600 dark:text-zinc-400 block">
                    اللون: <strong className="text-[#0F172A] dark:text-zinc-100">{selectedColor}</strong>
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {product.colors.map((color) => {
                      const active = selectedColor === color;
                      return (
                        <button
                          key={color}
                          type="button"
                          onClick={() => setSelectedColor(color)}
                          className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
                            active
                              ? 'border-[#1D3A72] dark:border-[#E6C08A] bg-brown-cta text-white dark:text-[#0B101B]'
                              : 'bg-white dark:bg-zinc-900 border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200 hover:border-zinc-500'
                          }`}
                        >
                          {color}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* EU Sizes */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-zinc-600 dark:text-zinc-400">
                    المقاس الأوروبي (EU)
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenSizeGuide();
                    }}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#1D3A72] dark:text-[#E6C08A] hover:underline cursor-pointer"
                  >
                    <Ruler className="w-3.5 h-3.5" />
                    <span>دليل المقاسات</span>
                  </button>
                </div>

                <div className="grid grid-cols-5 gap-1.5 font-mono-num">
                  {ALL_EU_SIZES.map((sz) => {
                    const qty = Number(product.sizes?.[sz] || 0);
                    const available = qty > 0;
                    const active = selectedSize === sz;
                    return (
                      <button
                        key={sz}
                        type="button"
                        disabled={!available}
                        onClick={() => {
                          setSelectedSize(sz);
                          setSizeError(false);
                        }}
                        className={`py-2 text-xs font-semibold rounded-lg border transition-colors ${
                          !available
                            ? 'border-dashed border-zinc-200 dark:border-zinc-800 text-zinc-400 dark:text-zinc-600 line-through cursor-not-allowed'
                            : active
                              ? 'border-[#1D3A72] dark:border-[#E6C08A] bg-brown-cta text-white dark:text-[#0B101B] cursor-pointer'
                              : 'bg-white dark:bg-zinc-900 border-zinc-300 dark:border-zinc-700 text-[#0F172A] dark:text-zinc-100 hover:border-[#1D3A72] cursor-pointer'
                        }`}
                      >
                        {sz}
                      </button>
                    );
                  })}
                </div>

                {selectedSize && selectedSizeStock > 0 && (
                  <p className="text-xs text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
                    <Check className="w-3.5 h-3.5" />
                    <span>
                      متوفر مقاس <strong className="font-mono-num">{selectedSize}</strong> (
                      <span className="font-mono-num">{selectedSizeStock}</span> قطعة)
                    </span>
                  </p>
                )}

                {sizeError && (
                  <p className="text-xs text-red-600 dark:text-red-400">
                    اختر مقاساً متوفراً للإضافة للسلة.
                  </p>
                )}
              </div>

              {/* Actions */}
              <div className="space-y-2.5 pt-1">
                <button
                  type="button"
                  disabled={totalStock <= 0}
                  onClick={handleAdd}
                  className="btn-shine w-full py-3 px-4 bg-brown-cta text-white dark:text-[#0B101B] text-sm font-semibold rounded-xl disabled:opacity-50 inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
                >
                  <ShoppingBag className="w-4 h-4" />
                  <span>{totalStock > 0 ? 'أضف إلى السلة فوراً' : 'نفد من المخزون'}</span>
                </button>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void toggleWishlist(product.id)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 glass-chip rounded-lg text-xs font-medium text-[#0F172A] dark:text-zinc-100 whitespace-nowrap cursor-pointer"
                    >
                      <Heart
                        className={`w-3.5 h-3.5 ${
                          isSaved ? 'fill-current text-[#1D3A72] dark:text-[#E6C08A]' : ''
                        }`}
                      />
                      <span>{isSaved ? 'في المفضلة' : 'مفضلة'}</span>
                    </button>

                    {onToggleCompare && (
                      <button
                        type="button"
                        onClick={() => onToggleCompare(product)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                          isCompared
                            ? 'bg-[#1D3A72] text-white dark:bg-[#E6C08A] dark:text-[#0B101B]'
                            : 'glass-chip text-[#0F172A] dark:text-zinc-100'
                        }`}
                      >
                        <Scale className="w-3.5 h-3.5" />
                        <span>{isCompared ? 'ضمن المقارنة' : 'مقارنة'}</span>
                      </button>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onViewFullProduct(product);
                    }}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#1D3A72] dark:text-[#E6C08A] hover:underline whitespace-nowrap cursor-pointer"
                  >
                    <span>التفاصيل الكاملة و3D</span>
                    <ArrowLeft className="w-3.5 h-3.5" />
                  </button>
                </div>

                <PriceDropAlertBox product={product} compact />
              </div>
            </div>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
};
