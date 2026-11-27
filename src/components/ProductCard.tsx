import React, { useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowLeft, Eye, Heart, Scale, ShoppingBag, Star, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import {
  ALL_EU_SIZES,
  CATEGORY_LABELS,
  formatEGP,
  getTotalStock,
  type Product,
} from '../types/store';
import { ShoeImage } from './ShoeImage';
import { Tilt3DCard } from './Tilt3DCard';

interface ProductCardProps {
  product: Product;
  onSelect: (product: Product) => void;
  onQuickView?: (product: Product) => void;
  isCompared?: boolean;
  onToggleCompare?: (product: Product) => void;
  index?: number;
}

export const ProductCard: React.FC<ProductCardProps> = ({
  product,
  onSelect,
  onQuickView,
  isCompared = false,
  onToggleCompare,
  index = 0,
}) => {
  const { wishlist, toggleWishlist, addToCart } = useStore();
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const cardImageRef = useRef<HTMLDivElement>(null);

  const isSaved = wishlist.includes(product.id);
  const totalStock = getTotalStock(product.sizes);
  const availableSizes = ALL_EU_SIZES.filter((sz) => Number(product.sizes?.[sz] || 0) > 0);
  const availableSizesCount = availableSizes.length;
  const ratingAvg = Number(product.ratingAvg || 0);
  const reviewCount = Number(product.reviewCount || 0);

  const handleQuickAddSize = (size: string) => {
    const sizeStock = Number(product.sizes?.[size] || 0);
    if (sizeStock <= 0) return;
    addToCart(
      {
        productId: product.id,
        name: product.name,
        price: product.price,
        imageUrl: product.imageUrl,
        size,
        color: product.colors?.[0] || 'الافتراضي',
        quantity: 1,
        maxStock: sizeStock,
      },
      {
        sourceElement: cardImageRef.current,
        openDrawer: false,
      }
    );
    setQuickAddOpen(false);
  };

  return (
    <Tilt3DCard
      maxTilt={6}
      liftY={-5}
      revealDelay={Math.min((index % 3) * 0.04, 0.12)}
      innerClassName="group glass-card rounded-2xl overflow-hidden flex flex-col hover:border-[#1D3A72]/40 dark:hover:border-[#E6C08A]/40"
    >
      <article className="flex flex-col flex-1 h-full">
        <div
          ref={cardImageRef}
          className="relative aspect-[4/3] bg-zinc-100/70 dark:bg-zinc-900/60 overflow-hidden"
        >
          <button
            type="button"
            onClick={() => onSelect(product)}
            className="w-full h-full block cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D3A72]"
            aria-label={`عرض تفاصيل ${product.name}`}
          >
            <ShoeImage
              src={product.imageUrl}
              alt={product.name}
              className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-108"
            />
            {/* Specular glass light sweep across studio photo on hover */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 -translate-x-full group-hover:translate-x-full transition-transform duration-700 ease-out bg-gradient-to-r from-transparent via-white/30 to-transparent skew-x-[-20deg]"
            />
          </button>

          <div className="absolute top-3 left-3 flex flex-col gap-1.5 z-10">
            <motion.button
              type="button"
              whileHover={{ scale: 1.12 }}
              whileTap={{ scale: 0.88 }}
              onClick={(e) => {
                e.stopPropagation();
                void toggleWishlist(product.id);
              }}
              aria-label={isSaved ? 'إزالة من المفضلة' : 'حفظ في المفضلة'}
              title={isSaved ? 'إزالة من المفضلة' : 'حفظ في المفضلة'}
              className={`w-9 h-9 rounded-full flex items-center justify-center transition-all cursor-pointer ${
                isSaved
                  ? 'bg-[#142B57] dark:bg-[#E6C08A] border border-[#142B57] dark:border-[#E6C08A] text-white dark:text-[#0B101B] shadow-md'
                  : 'glass-chip text-zinc-700 dark:text-zinc-200 hover:brightness-110'
              }`}
            >
              <motion.span
                key={isSaved ? 'saved' : 'unsaved'}
                initial={{ scale: 0.6 }}
                animate={{ scale: 1 }}
                transition={{ type: 'spring', stiffness: 520, damping: 16 }}
              >
                <Heart className={`w-4 h-4 ${isSaved ? 'fill-current' : ''}`} />
              </motion.span>
            </motion.button>

            {onQuickView && (
              <motion.button
                type="button"
                whileHover={{ scale: 1.12 }}
                whileTap={{ scale: 0.88 }}
                onClick={(e) => {
                  e.stopPropagation();
                  onQuickView(product);
                }}
                aria-label={`معاينة سريعة: ${product.name}`}
                title="معاينة سريعة"
                className="w-9 h-9 rounded-full glass-chip text-zinc-700 dark:text-zinc-200 hover:text-[#1D3A72] dark:hover:text-[#E6C08A] flex items-center justify-center transition-all cursor-pointer"
              >
                <Eye className="w-4 h-4" />
              </motion.button>
            )}

            {onToggleCompare && (
              <motion.button
                type="button"
                whileHover={{ scale: 1.12 }}
                whileTap={{ scale: 0.88 }}
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleCompare(product);
                }}
                aria-label={isCompared ? 'إزالة من المقارنة' : 'إضافة للمقارنة'}
                title={isCompared ? 'مضاف للمقارنة' : 'قارن هذا الحذاء'}
                className={`w-9 h-9 rounded-full flex items-center justify-center transition-all cursor-pointer ${
                  isCompared
                    ? 'bg-[#1D3A72] dark:bg-[#E6C08A] text-white dark:text-[#0B101B] shadow-md'
                    : 'glass-chip text-zinc-700 dark:text-zinc-200 hover:text-[#1D3A72] dark:hover:text-[#E6C08A]'
                }`}
              >
                <Scale className="w-4 h-4" />
              </motion.button>
            )}
          </div>
        </div>

        <div className="p-4 sm:p-5 flex flex-col flex-1 justify-between gap-3">
          <div className="space-y-1.5">
            {/* Zero-pill clean metadata with typographic separator and verified average star rating */}
            <div className="flex items-center justify-between gap-2 text-xs text-zinc-600 dark:text-zinc-400">
              <div className="flex items-center gap-2 min-w-0">
                <span className="whitespace-nowrap">{CATEGORY_LABELS[product.category]}</span>
                {product.sku && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-num text-zinc-700 dark:text-zinc-300 whitespace-nowrap">
                      {product.sku}
                    </span>
                  </>
                )}
                <span aria-hidden="true">·</span>
                <span className="truncate">
                  {totalStock > 0 ? `${availableSizesCount} مقاسات` : 'نفد المخزون'}
                </span>
              </div>

              {reviewCount > 0 ? (
                <div
                  className="inline-flex items-center gap-1 text-[#0F172A] dark:text-zinc-100 font-mono-num shrink-0"
                  title={`متوسط التقييم ${ratingAvg.toFixed(1)} من ${reviewCount} مشتري`}
                >
                  <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                  <span className="font-semibold">{ratingAvg.toFixed(1)}</span>
                  <span className="text-zinc-500 dark:text-zinc-500">({reviewCount})</span>
                </div>
              ) : (
                <div className="inline-flex items-center gap-1 text-zinc-500 dark:text-zinc-500 shrink-0">
                  <Star className="w-3.5 h-3.5" />
                  <span className="text-[11px]">جديد</span>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => onSelect(product)}
              className="text-right block w-full cursor-pointer"
            >
              <h3 className="font-display text-base font-bold text-[#0F172A] dark:text-zinc-100 group-hover:text-[#1D3A72] dark:group-hover:text-[#E6C08A] transition-colors line-clamp-1">
                {product.name}
              </h3>
            </button>
          </div>

          <AnimatePresence mode="wait" initial={false}>
            {quickAddOpen && availableSizes.length > 0 ? (
              <motion.div
                key="quick-sizes"
                initial={{ opacity: 0, y: 6, rotateX: -12 }}
                animate={{ opacity: 1, y: 0, rotateX: 0 }}
                exit={{ opacity: 0, y: -6, rotateX: 12 }}
                transition={{ duration: 0.2 }}
                className="pt-2.5 border-t border-[#1D3A72]/12 dark:border-[#E6C08A]/15 space-y-2"
              >
                <div className="flex items-center justify-between text-[11px] text-zinc-600 dark:text-zinc-400">
                  <span className="font-medium text-[#0F172A] dark:text-zinc-200">
                    اختر المقاس للإضافة الفورية للسلة:
                  </span>
                  <button
                    type="button"
                    onClick={() => setQuickAddOpen(false)}
                    aria-label="إغلاق اختيار المقاس السريع"
                    className="p-0.5 text-zinc-500 hover:text-[#0F172A] dark:hover:text-zinc-100 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5 font-mono-num">
                  {availableSizes.map((sz) => (
                    <motion.button
                      key={sz}
                      type="button"
                      whileHover={{ scale: 1.1, y: -2 }}
                      whileTap={{ scale: 0.9 }}
                      onClick={() => handleQuickAddSize(sz)}
                      className="glass-chip px-2.5 py-1 text-xs font-semibold rounded-md text-[#0F172A] dark:text-zinc-100 hover:bg-[#1D3A72] hover:text-white dark:hover:bg-[#E6C08A] dark:hover:text-[#0B101B] transition-colors cursor-pointer"
                    >
                      {sz}
                    </motion.button>
                  ))}
                </div>
              </motion.div>
            ) : (
              <motion.div
                key="card-footer"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.15 }}
                className="pt-2 border-t border-[#1D3A72]/12 dark:border-[#E6C08A]/15 flex items-center justify-between gap-2"
              >
                <div className="flex items-baseline gap-2 font-mono-num">
                  <span className="text-[15px] font-semibold text-[#0F172A] dark:text-zinc-100">
                    {formatEGP(product.price)}
                  </span>
                  {product.oldPrice > product.price && (
                    <span className="text-xs text-zinc-500 dark:text-zinc-500 line-through">
                      {formatEGP(product.oldPrice)}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {availableSizes.length > 0 && (
                    <motion.button
                      type="button"
                      whileHover={{ scale: 1.07, y: -1 }}
                      whileTap={{ scale: 0.92 }}
                      onClick={() => setQuickAddOpen(true)}
                      title="إضافة سريعة للسلة"
                      className="btn-shine inline-flex items-center gap-1 px-2.5 py-1.5 bg-brown-cta text-white dark:text-[#0B101B] text-[11px] font-semibold rounded-lg transition-all whitespace-nowrap cursor-pointer"
                    >
                      <ShoppingBag className="w-3.5 h-3.5" />
                      <span>أضف للسلة</span>
                    </motion.button>
                  )}

                  <button
                    type="button"
                    onClick={() => onSelect(product)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#1D3A72] dark:text-[#E6C08A] hover:text-[#142B57] dark:hover:text-[#F3D7AB] transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <span>التفاصيل</span>
                    <ArrowLeft className="w-3.5 h-3.5 transition-transform duration-300 group-hover:-translate-x-1" />
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </article>
    </Tilt3DCard>
  );
};
