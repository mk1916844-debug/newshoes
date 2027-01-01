import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  Check,
  Cloud,
  Heart,
  LogIn,
  MessageCircle,
  ShoppingBag,
  Trash2,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { buildWhatsAppLink } from '../services/storeService';
import {
  ALL_EU_SIZES,
  CATEGORY_LABELS,
  formatEGP,
  getTotalStock,
  type Product,
} from '../types/store';
import { ShoeImage } from './ShoeImage';

interface WishlistDrawerProps {
  onSelectProduct: (product: Product) => void;
  onBrowseCatalog: () => void;
}

export const WishlistDrawer: React.FC<WishlistDrawerProps> = ({
  onSelectProduct,
  onBrowseCatalog,
}) => {
  const {
    products,
    wishlist,
    wishlistOpen,
    setWishlistOpen,
    toggleWishlist,
    clearWishlist,
    addToCart,
    user,
    signInWithGoogle,
    settings,
  } = useStore();

  const [pickingSizeForId, setPickingSizeForId] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);

  const savedProducts = useMemo(
    () =>
      wishlist
        .map((id) => products.find((p) => p.id === id))
        .filter((p): p is Product => Boolean(p)),
    [wishlist, products]
  );

  const totalValue = useMemo(
    () => savedProducts.reduce((sum, item) => sum + item.price, 0),
    [savedProducts]
  );

  const shareWhatsAppUrl = useMemo(() => {
    const storeName = settings.storeName || 'New Shoes';
    const lines = [
      `قائمة رغباتي في متجر ${storeName}:`,
      '',
      ...savedProducts.map(
        (p, idx) => `${idx + 1}. ${p.name} — ${formatEGP(p.price)}`
      ),
      '',
      'أرغب في الاستفسار عن المقاسات المتوفرة لهذه الموديلات.',
    ];
    return buildWhatsAppLink(settings.whatsappNumber, lines.join('\n'));
  }, [savedProducts, settings.storeName, settings.whatsappNumber]);

  const handleMoveToCart = (product: Product, size: string) => {
    const maxStock = Number(product.sizes?.[size] || 0);
    if (maxStock <= 0) return;
    addToCart(
      {
        productId: product.id,
        name: product.name,
        price: product.price,
        imageUrl: product.imageUrl,
        size,
        color: product.colors?.[0] || 'الافتراضي',
        quantity: 1,
        maxStock,
      },
      { openDrawer: false }
    );
    setPickingSizeForId(null);
  };

  return (
    <AnimatePresence>
      {wishlistOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-50 flex justify-end bg-[#140B06]/50 backdrop-blur-[4px]"
          role="dialog"
          aria-modal="true"
          aria-label="قائمة الرغبات"
          onClick={() => {
            setWishlistOpen(false);
            setConfirmClear(false);
          }}
        >
          <motion.div
            initial={{ x: '-100%' }}
            animate={{ x: 0 }}
            exit={{ x: '-100%' }}
            transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
            className="w-full max-w-md glass-modal h-full flex flex-col border-r border-white/65 dark:border-[#E6C08A]/25 shadow-2xl will-change-transform"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="px-6 py-4 border-b border-[#1D3A72]/15 dark:border-[#E6C08A]/15 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <Heart className="w-5 h-5 text-[#1D3A72] dark:text-[#E6C08A] fill-current shrink-0" />
                <div className="min-w-0">
                  <h2 className="font-display text-lg font-bold text-[#0F172A] dark:text-zinc-100 leading-tight">
                    قائمة الرغبات
                  </h2>
                  <p className="text-[11px] text-zinc-600 dark:text-zinc-400 font-mono-num">
                    {savedProducts.length} {savedProducts.length === 1 ? 'حذاء محفوظ' : 'أحذية محفوظة'}
                  </p>
                </div>
              </div>

              <motion.button
                type="button"
                whileHover={{ rotate: 90, scale: 1.08 }}
                whileTap={{ scale: 0.9 }}
                transition={{ duration: 0.2 }}
                onClick={() => {
                  setWishlistOpen(false);
                  setConfirmClear(false);
                }}
                aria-label="إغلاق قائمة الرغبات"
                className="p-2 rounded-xl text-zinc-600 dark:text-zinc-400 hover:bg-white/50 dark:hover:bg-white/10 hover:text-[#0F172A] dark:hover:text-zinc-100 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </motion.button>
            </div>

            {/* Cloud Sync Status Banner */}
            <div className="px-6 py-3 bg-white/35 dark:bg-black/20 border-b border-[#1D3A72]/12 dark:border-[#E6C08A]/15">
              {user ? (
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400 font-medium">
                    <Cloud className="w-3.5 h-3.5 shrink-0" />
                    <span>محفوظة ومزامنة سحابياً في حسابك</span>
                  </span>
                  <span className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate max-w-[140px] font-mono-num">
                    {user.email}
                  </span>
                </div>
              ) : (
                <div className="flex items-center justify-between gap-3">
                  <p className="text-[11px] text-zinc-700 dark:text-zinc-300 leading-relaxed">
                    سجّل دخولك بحساب جوجل لحفظ قائمة رغباتك سحابياً والعودة إليها من أي جهاز.
                  </p>
                  <button
                    type="button"
                    onClick={() => void signInWithGoogle()}
                    className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 bg-brown-cta text-white dark:text-[#0B101B] text-[11px] font-semibold rounded-lg whitespace-nowrap cursor-pointer"
                  >
                    <LogIn className="w-3.5 h-3.5" />
                    <span>حفظ بحسابي</span>
                  </button>
                </div>
              )}
            </div>

            {/* Saved Shoes List */}
            <div className="flex-1 overflow-y-auto px-6 py-5 space-y-3.5">
              {savedProducts.length === 0 ? (
                <motion.div
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="h-full flex flex-col items-center justify-center text-center space-y-4 py-16"
                >
                  <div className="w-14 h-14 rounded-2xl glass-chip flex items-center justify-center text-[#1D3A72] dark:text-[#E6C08A]">
                    <Heart className="w-7 h-7" />
                  </div>
                  <div className="space-y-1.5 max-w-xs">
                    <p className="font-display font-bold text-[#0F172A] dark:text-zinc-100">
                      قائمة رغباتك فارغة حالياً
                    </p>
                    <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
                      اضغط على أيقونة القلب بجانب أي حذاء يعجبك لحفظه هنا والرجوع إليه في أي وقت.
                    </p>
                  </div>
                  <motion.button
                    type="button"
                    whileHover={{ scale: 1.03, y: -1 }}
                    whileTap={{ scale: 0.97 }}
                    onClick={() => {
                      setWishlistOpen(false);
                      onBrowseCatalog();
                    }}
                    className="btn-shine px-5 py-2.5 bg-brown-cta text-white dark:text-[#0B101B] text-sm font-medium rounded-xl transition-all cursor-pointer"
                  >
                    استكشف التشكيلة
                  </motion.button>
                </motion.div>
              ) : (
                <AnimatePresence initial={false}>
                  {savedProducts.map((product) => {
                    const totalStock = getTotalStock(product.sizes);
                    const availableSizes = ALL_EU_SIZES.filter(
                      (sz) => Number(product.sizes?.[sz] || 0) > 0
                    );
                    const isPickingSize = pickingSizeForId === product.id;
                    const discountPct =
                      product.oldPrice > product.price
                        ? Math.round(((product.oldPrice - product.price) / product.oldPrice) * 100)
                        : 0;

                    return (
                      <motion.div
                        key={product.id}
                        layout
                        initial={{ opacity: 0, x: -16 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: -24 }}
                        transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                        className="p-3.5 rounded-xl glass-chip space-y-3"
                      >
                        <div className="flex gap-3.5">
                          <button
                            type="button"
                            onClick={() => {
                              setWishlistOpen(false);
                              onSelectProduct(product);
                            }}
                            className="w-20 h-20 rounded-lg bg-[#EEF3FB] dark:bg-zinc-900 border border-white/60 dark:border-[#E6C08A]/20 overflow-hidden shrink-0 cursor-pointer"
                          >
                            <ShoeImage
                              src={product.imageUrl}
                              alt={product.name}
                              className="w-full h-full object-cover"
                            />
                          </button>

                          <div className="flex-1 min-w-0 space-y-1.5">
                            <div className="flex items-start justify-between gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  setWishlistOpen(false);
                                  onSelectProduct(product);
                                }}
                                className="text-right text-sm font-bold text-[#0F172A] dark:text-zinc-100 hover:text-[#1D3A72] dark:hover:text-[#E6C08A] line-clamp-1 cursor-pointer"
                              >
                                {product.name}
                              </button>
                              <button
                                type="button"
                                onClick={() => void toggleWishlist(product.id)}
                                aria-label="إزالة من قائمة الرغبات"
                                title="إزالة من قائمة الرغبات"
                                className="text-zinc-500 hover:text-red-600 dark:hover:text-red-400 transition-colors cursor-pointer p-0.5 shrink-0"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>

                            <p className="text-[11px] text-zinc-600 dark:text-zinc-400">
                              {CATEGORY_LABELS[product.category]} ·{' '}
                              {totalStock > 0
                                ? `${availableSizes.length} مقاسات متوفرة`
                                : 'نفد من المخزون'}
                            </p>

                            <div className="flex items-baseline gap-2 font-mono-num">
                              <span className="text-sm font-bold text-[#0F172A] dark:text-zinc-50">
                                {formatEGP(product.price)}
                              </span>
                              {product.oldPrice > product.price && (
                                <>
                                  <span className="text-xs text-zinc-400 line-through">
                                    {formatEGP(product.oldPrice)}
                                  </span>
                                  <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400">
                                    -{discountPct}%
                                  </span>
                                </>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Quick Size Picker or Action Bar */}
                        {isPickingSize && availableSizes.length > 0 ? (
                          <div className="pt-2.5 border-t border-[#1D3A72]/12 dark:border-[#E6C08A]/15 space-y-2">
                            <div className="flex items-center justify-between text-[11px]">
                              <span className="font-semibold text-[#0F172A] dark:text-zinc-200">
                                اختر المقاس للإضافة إلى السلة:
                              </span>
                              <button
                                type="button"
                                onClick={() => setPickingSizeForId(null)}
                                className="text-zinc-500 hover:text-[#0F172A] dark:hover:text-white cursor-pointer"
                              >
                                إلغاء
                              </button>
                            </div>
                            <div className="flex flex-wrap gap-1.5 font-mono-num">
                              {availableSizes.map((sz) => (
                                <button
                                  key={sz}
                                  type="button"
                                  onClick={() => handleMoveToCart(product, sz)}
                                  className="px-2.5 py-1 rounded-md text-xs font-semibold bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-[#0F172A] dark:text-zinc-100 hover:bg-[#1D3A72] hover:text-white dark:hover:bg-[#E6C08A] dark:hover:text-[#0B101B] transition-colors cursor-pointer"
                                >
                                  {sz}
                                </button>
                              ))}
                            </div>
                          </div>
                        ) : (
                          <div className="pt-2.5 border-t border-[#1D3A72]/12 dark:border-[#E6C08A]/15 flex items-center justify-between gap-2">
                            {availableSizes.length > 0 ? (
                              <button
                                type="button"
                                onClick={() => setPickingSizeForId(product.id)}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-brown-cta text-white dark:text-[#0B101B] text-xs font-semibold rounded-lg whitespace-nowrap cursor-pointer"
                              >
                                <ShoppingBag className="w-3.5 h-3.5" />
                                <span>أضف إلى السلة</span>
                              </button>
                            ) : (
                              <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                                غير متوفر حالياً
                              </span>
                            )}

                            <button
                              type="button"
                              onClick={() => {
                                setWishlistOpen(false);
                                onSelectProduct(product);
                              }}
                              className="inline-flex items-center gap-1 text-xs font-semibold text-[#1D3A72] dark:text-[#E6C08A] hover:underline whitespace-nowrap cursor-pointer"
                            >
                              <span>عرض التفاصيل</span>
                              <ArrowLeft className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </motion.div>
                    );
                  })}
                </AnimatePresence>
              )}
            </div>

            {/* Footer */}
            {savedProducts.length > 0 && (
              <div className="border-t border-[#1D3A72]/15 dark:border-[#E6C08A]/15 p-5 space-y-3 bg-white/35 dark:bg-black/25">
                <div className="flex items-center justify-between text-xs text-zinc-600 dark:text-zinc-400">
                  <span>إجمالي قيمة القائمة ({savedProducts.length})</span>
                  <span className="font-mono-num text-sm font-bold text-[#0F172A] dark:text-zinc-100">
                    {formatEGP(totalValue)}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <a
                    href={shareWhatsAppUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 py-2.5 px-3.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-xl transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
                  >
                    <MessageCircle className="w-4 h-4 shrink-0" />
                    <span>استفسر عن القائمة عبر واتساب</span>
                  </a>

                  {confirmClear ? (
                    <button
                      type="button"
                      onClick={() => {
                        void clearWishlist();
                        setConfirmClear(false);
                      }}
                      className="px-3 py-2.5 bg-red-600 hover:bg-red-700 text-white text-xs font-semibold rounded-xl inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>تأكيد المسح</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmClear(true)}
                      aria-label="إفراغ قائمة الرغبات"
                      title="إفراغ قائمة الرغبات"
                      className="px-3 py-2.5 glass-chip rounded-xl text-xs font-medium text-zinc-600 dark:text-zinc-300 hover:text-red-600 dark:hover:text-red-400 whitespace-nowrap cursor-pointer"
                    >
                      إفراغ
                    </button>
                  )}
                </div>
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
