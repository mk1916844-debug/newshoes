import React, { useEffect } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowLeft, Eye, Scale, Star, Trash2, X } from 'lucide-react';
import {
  ALL_EU_SIZES,
  CATEGORY_LABELS,
  formatEGP,
  getTotalStock,
  type Product,
} from '../types/store';
import { ShoeImage } from './ShoeImage';

interface ProductCompareTrayProps {
  items: Product[];
  onRemove: (productId: string) => void;
  onClear: () => void;
  onOpenModal: () => void;
  liftAboveMobileBar?: boolean;
}

export const ProductCompareTray: React.FC<ProductCompareTrayProps> = ({
  items,
  onRemove,
  onClear,
  onOpenModal,
  liftAboveMobileBar = false,
}) => {
  if (items.length === 0) return null;

  return (
    <AnimatePresence>
      <motion.div
        key="compare-tray"
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 14 }}
        transition={{ duration: 0.2 }}
        className={`fixed left-4 z-40 max-w-[calc(100vw-6rem)] sm:max-w-md glass-modal rounded-2xl border border-[#1D3A72]/20 dark:border-[#E6C08A]/30 shadow-xl px-3.5 py-2.5 flex items-center gap-3 ${
          liftAboveMobileBar ? 'bottom-20 lg:bottom-5' : 'bottom-5'
        }`}
      >
        <div className="flex items-center gap-2 min-w-0">
          <Scale className="w-4 h-4 text-[#1D3A72] dark:text-[#E6C08A] shrink-0" />
          <div className="flex items-center gap-1.5">
            {items.map((item) => (
              <div key={item.id} className="relative group shrink-0">
                <div className="w-10 h-10 rounded-lg overflow-hidden border border-zinc-200 dark:border-zinc-700 bg-zinc-100 dark:bg-zinc-900">
                  <ShoeImage
                    src={item.imageUrl}
                    alt={item.name}
                    className="w-full h-full object-cover"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => onRemove(item.id)}
                  aria-label={`إزالة ${item.name} من المقارنة`}
                  className="absolute -top-1.5 -left-1.5 w-4 h-4 rounded-full bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 flex items-center justify-center cursor-pointer shadow"
                >
                  <X className="w-2.5 h-2.5" />
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            disabled={items.length < 2}
            onClick={onOpenModal}
            className="px-3 py-1.5 bg-brown-cta text-white dark:text-[#0B101B] text-xs font-semibold rounded-lg disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap cursor-pointer"
          >
            {items.length < 2 ? 'اختر حذاءً ثانياً' : `قارن الآن (${items.length})`}
          </button>
          <button
            type="button"
            onClick={onClear}
            aria-label="مسح المقارنة"
            title="مسح المقارنة"
            className="p-1.5 text-zinc-500 hover:text-red-600 dark:hover:text-red-400 transition-colors cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </motion.div>
    </AnimatePresence>
  );
};

interface ProductCompareModalProps {
  open: boolean;
  items: Product[];
  onClose: () => void;
  onRemove: (productId: string) => void;
  onSelectProduct: (product: Product) => void;
  onQuickView: (product: Product) => void;
}

export const ProductCompareModal: React.FC<ProductCompareModalProps> = ({
  open,
  items,
  onClose,
  onRemove,
  onSelectProduct,
  onQuickView,
}) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open || items.length < 2) return null;

  const lowestPrice = Math.min(...items.map((i) => i.price));
  const highestRating = Math.max(...items.map((i) => Number(i.ratingAvg || 0)));

  return (
    <AnimatePresence>
      <motion.div
        key="compare-modal-backdrop"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.18 }}
        className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0B101B]/60 backdrop-blur-[4px]"
        role="dialog"
        aria-modal="true"
        aria-label="مقارنة الأحذية"
        onClick={onClose}
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 8 }}
          transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
          onClick={(e) => e.stopPropagation()}
          className="w-full max-w-4xl max-h-[88vh] flex flex-col glass-modal rounded-2xl border border-white/60 dark:border-[#E6C08A]/25 shadow-2xl overflow-hidden"
        >
          {/* Header */}
          <div className="px-6 py-4 border-b border-zinc-200/80 dark:border-zinc-800 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Scale className="w-5 h-5 text-[#1D3A72] dark:text-[#E6C08A]" />
              <div>
                <h2 className="font-display text-lg font-extrabold text-[#0F172A] dark:text-zinc-50">
                  مقارنة سريعة بين الأحذية
                </h2>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  قارن السعر والخامة والمقاسات المتوفرة لتختار الأنسب لك بسهولة.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق نافذة المقارنة"
              className="p-2 rounded-xl text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Side-by-side comparison table */}
          <div className="flex-1 overflow-auto p-6">
            <table className="w-full border-collapse text-right text-sm min-w-[560px]">
              <thead>
                <tr className="border-b border-zinc-200 dark:border-zinc-800">
                  <th className="py-3 pl-4 text-xs font-semibold text-zinc-500 dark:text-zinc-400 w-36 align-top">
                    المواصفات
                  </th>
                  {items.map((item) => (
                    <th key={item.id} className="py-3 px-3 align-top">
                      <div className="space-y-2.5">
                        <div className="relative aspect-[4/3] rounded-xl overflow-hidden bg-zinc-100 dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800">
                          <ShoeImage
                            src={item.imageUrl}
                            alt={item.name}
                            className="w-full h-full object-cover"
                          />
                          <button
                            type="button"
                            onClick={() => onRemove(item.id)}
                            aria-label={`إزالة ${item.name}`}
                            className="absolute top-2 left-2 w-7 h-7 rounded-full bg-white/90 dark:bg-zinc-900/90 text-zinc-700 dark:text-zinc-200 flex items-center justify-center hover:text-red-600 cursor-pointer shadow"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <div className="space-y-0.5">
                          <p className="text-[11px] font-normal text-zinc-500 dark:text-zinc-400">
                            {CATEGORY_LABELS[item.category]}
                            {item.sku ? ` · ${item.sku}` : ''}
                          </p>
                          <h3 className="font-display text-sm font-bold text-[#0F172A] dark:text-zinc-100 line-clamp-2">
                            {item.name}
                          </h3>
                        </div>
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>

              <tbody className="divide-y divide-zinc-200/70 dark:divide-zinc-800/80 text-xs sm:text-sm">
                {/* Price */}
                <tr>
                  <td className="py-3.5 pl-4 font-semibold text-zinc-600 dark:text-zinc-400">
                    السعر
                  </td>
                  {items.map((item) => {
                    const isLowest = item.price === lowestPrice;
                    return (
                      <td key={item.id} className="py-3.5 px-3 font-mono-num">
                        <div className="flex flex-wrap items-baseline gap-2">
                          <span
                            className={`text-base font-bold ${
                              isLowest
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : 'text-[#0F172A] dark:text-zinc-100'
                            }`}
                          >
                            {formatEGP(item.price)}
                          </span>
                          {item.oldPrice > item.price && (
                            <span className="text-xs text-zinc-400 line-through">
                              {formatEGP(item.oldPrice)}
                            </span>
                          )}
                        </div>
                        {isLowest && (
                          <span className="text-[11px] font-sans text-emerald-700 dark:text-emerald-400 font-medium">
                            الأوفر سعراً
                          </span>
                        )}
                      </td>
                    );
                  })}
                </tr>

                {/* Customer Rating */}
                <tr>
                  <td className="py-3.5 pl-4 font-semibold text-zinc-600 dark:text-zinc-400">
                    تقييم العملاء
                  </td>
                  {items.map((item) => {
                    const avg = Number(item.ratingAvg || 0);
                    const count = Number(item.reviewCount || 0);
                    const isBest = highestRating > 0 && avg === highestRating;
                    return (
                      <td key={item.id} className="py-3.5 px-3 font-mono-num">
                        {count > 0 ? (
                          <div className="space-y-0.5">
                            <div className="inline-flex items-center gap-1">
                              <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                              <strong className="text-[#0F172A] dark:text-zinc-100">
                                {avg.toFixed(1)}
                              </strong>
                              <span className="text-xs text-zinc-500">({count} تقييم)</span>
                            </div>
                            {isBest && (
                              <p className="text-[11px] font-sans text-[#1D3A72] dark:text-[#E6C08A] font-medium">
                                الأعلى تقييماً
                              </p>
                            )}
                          </div>
                        ) : (
                          <span className="text-xs text-zinc-500">جديد (بدون تقييمات بعد)</span>
                        )}
                      </td>
                    );
                  })}
                </tr>

                {/* Material */}
                <tr>
                  <td className="py-3.5 pl-4 font-semibold text-zinc-600 dark:text-zinc-400">
                    الخامة والتصنيع
                  </td>
                  {items.map((item) => (
                    <td key={item.id} className="py-3.5 px-3 text-zinc-700 dark:text-zinc-300">
                      {item.material}
                    </td>
                  ))}
                </tr>

                {/* Colors */}
                <tr>
                  <td className="py-3.5 pl-4 font-semibold text-zinc-600 dark:text-zinc-400">
                    الألوان المتاحة
                  </td>
                  {items.map((item) => (
                    <td key={item.id} className="py-3.5 px-3 text-zinc-700 dark:text-zinc-300">
                      {(item.colors || []).join(' · ') || 'الافتراضي'}
                    </td>
                  ))}
                </tr>

                {/* Available EU Sizes */}
                <tr>
                  <td className="py-3.5 pl-4 font-semibold text-zinc-600 dark:text-zinc-400">
                    المقاسات المتوفرة (EU)
                  </td>
                  {items.map((item) => {
                    const available = ALL_EU_SIZES.filter((sz) => Number(item.sizes?.[sz] || 0) > 0);
                    const total = getTotalStock(item.sizes);
                    return (
                      <td key={item.id} className="py-3.5 px-3 font-mono-num">
                        {available.length > 0 ? (
                          <div className="space-y-1">
                            <p className="text-xs text-[#0F172A] dark:text-zinc-100 font-medium">
                              {available.join(' · ')}
                            </p>
                            <p className="text-[11px] font-sans text-zinc-500">
                              متوفر إجمالاً {total} قطعة
                            </p>
                          </div>
                        ) : (
                          <span className="text-xs font-sans text-red-600 dark:text-red-400">
                            نفد من المخزون
                          </span>
                        )}
                      </td>
                    );
                  })}
                </tr>

                {/* Quick Actions */}
                <tr>
                  <td className="py-4 pl-4 font-semibold text-zinc-600 dark:text-zinc-400">
                    إجراء سريع
                  </td>
                  {items.map((item) => (
                    <td key={item.id} className="py-4 px-3">
                      <div className="flex flex-col gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onQuickView(item);
                          }}
                          className="w-full py-2 px-3 bg-brown-cta text-white dark:text-[#0B101B] text-xs font-semibold rounded-lg inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>معاينة وإضافة للسلة</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onSelectProduct(item);
                          }}
                          className="w-full py-2 px-3 glass-chip text-[#0F172A] dark:text-zinc-100 text-xs font-medium rounded-lg inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
                        >
                          <span>عرض التفاصيل</span>
                          <ArrowLeft className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
};
