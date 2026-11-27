import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { MessageCircle, Minus, Plus, ShoppingBag, Tag, Trash2, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { buildWhatsAppLink, validateCouponCode } from '../services/storeService';
import { formatEGP, type Coupon } from '../types/store';
import { ShoeImage } from './ShoeImage';

interface CartDrawerProps {
  appliedCoupon: Coupon | null;
  onApplyCoupon: (coupon: Coupon | null) => void;
  onProceedToCheckout: () => void;
}

export const CartDrawer: React.FC<CartDrawerProps> = ({
  appliedCoupon,
  onApplyCoupon,
  onProceedToCheckout,
}) => {
  const {
    cart,
    cartOpen,
    setCartOpen,
    cartSubtotal,
    settings,
    user,
    userProfile,
    updateCartQty,
    removeFromCart,
    showToast,
  } = useStore();

  const [couponInput, setCouponInput] = useState('');
  const [checkingCoupon, setCheckingCoupon] = useState(false);

  const discountAmount = appliedCoupon
    ? appliedCoupon.type === 'percent'
      ? Math.round((cartSubtotal * appliedCoupon.value) / 100)
      : Math.min(cartSubtotal, appliedCoupon.value)
    : 0;

  const netSubtotal = Math.max(0, cartSubtotal - discountAmount);
  const remainingForFreeShipping = Math.max(0, settings.freeShippingThreshold - netSubtotal);
  const freeShippingProgress =
    settings.freeShippingThreshold > 0
      ? Math.min(100, Math.round((netSubtotal / settings.freeShippingThreshold) * 100))
      : 100;

  const quickWhatsAppOrderUrl = useMemo(() => {
    const storeName = settings.storeName || 'New Shoes';
    const itemLines = cart.map(
      (item, idx) =>
        `${idx + 1}. ${item.name} — مقاس ${item.size} · ${item.color} × ${item.quantity} (${formatEGP(item.price * item.quantity)})`
    );
    const customerLines: string[] = [];
    const knownName = (userProfile?.displayName || user?.displayName || '').trim();
    const knownPhone = (userProfile?.phone || '').trim();
    const knownGov = (userProfile?.governorate || '').trim();
    if (knownName) customerLines.push(`• الاسم: ${knownName}`);
    if (knownPhone) customerLines.push(`• الموبايل: ${knownPhone}`);
    if (knownGov) customerLines.push(`• المحافظة: ${knownGov}`);

    const lines = [
      `مرحباً ${storeName}، أرغب في إتمام هذا الطلب سريعاً:`,
      '',
      'المنتجات:',
      ...itemLines,
      '',
      `المجموع الفرعي: ${formatEGP(cartSubtotal)}`,
      appliedCoupon ? `كود الخصم (${appliedCoupon.code}): - ${formatEGP(discountAmount)}` : '',
      `الإجمالي قبل الشحن: ${formatEGP(netSubtotal)}`,
      remainingForFreeShipping === 0 && settings.freeShippingThreshold > 0
        ? 'الشحن: مؤهل للشحن المجاني'
        : '',
      customerLines.length > 0 ? `\nبيانات العميل:\n${customerLines.join('\n')}` : '',
      '\nيرجى تأكيد التوصيل وتكلفة الشحن.',
    ].filter((line, idx, arr) => line !== '' || (idx > 0 && arr[idx - 1] !== ''));

    return buildWhatsAppLink(settings.whatsappNumber, lines.join('\n'));
  }, [
    cart,
    cartSubtotal,
    appliedCoupon,
    discountAmount,
    netSubtotal,
    remainingForFreeShipping,
    settings.freeShippingThreshold,
    settings.storeName,
    settings.whatsappNumber,
    user?.displayName,
    userProfile?.displayName,
    userProfile?.governorate,
    userProfile?.phone,
  ]);

  const handleCheckCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!couponInput.trim()) return;
    setCheckingCoupon(true);
    try {
      const found = await validateCouponCode(couponInput, cartSubtotal);
      if (found) {
        onApplyCoupon(found);
        showToast(`تم تطبيق كود الخصم ${found.code} بنجاح`);
        setCouponInput('');
      } else {
        showToast('كود الخصم غير صالح أو لم يبلغ الحد الأدنى للطلب', 'error');
      }
    } catch {
      showToast('تعذر التحقق من الكوبون حالياً', 'error');
    } finally {
      setCheckingCoupon(false);
    }
  };

  return (
    <AnimatePresence>
      {cartOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-50 flex justify-end bg-[#140B06]/50 backdrop-blur-[4px]"
          role="dialog"
          aria-modal="true"
          aria-label="سلة التسوق"
          onClick={() => setCartOpen(false)}
        >
          <motion.div
            initial={{ x: '-100%' }}
            animate={{ x: 0 }}
            exit={{ x: '-100%' }}
            transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
            className="w-full max-w-md glass-modal h-full flex flex-col border-r border-white/65 dark:border-[#E6C08A]/25 shadow-2xl will-change-transform"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Drawer Header */}
            <div className="px-6 py-4 border-b border-[#1D3A72]/15 dark:border-[#E6C08A]/15 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShoppingBag className="w-5 h-5 text-[#1D3A72] dark:text-[#E6C08A]" />
                <h2 className="font-display text-lg font-bold text-[#0F172A] dark:text-zinc-100">
                  سلة التسوق
                </h2>
              </div>
              <motion.button
                type="button"
                whileHover={{ rotate: 90, scale: 1.08 }}
                whileTap={{ scale: 0.9 }}
                transition={{ duration: 0.2 }}
                onClick={() => setCartOpen(false)}
                aria-label="إغلاق السلة"
                className="p-2 rounded-xl text-zinc-600 dark:text-zinc-400 hover:bg-white/50 dark:hover:bg-white/10 hover:text-[#0F172A] dark:hover:text-zinc-100 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </motion.button>
            </div>

            {/* Free Shipping Progress */}
            {cart.length > 0 && settings.freeShippingThreshold > 0 && (
              <div className="px-6 py-3 bg-white/35 dark:bg-black/20 border-b border-[#1D3A72]/12 dark:border-[#E6C08A]/15 space-y-2">
                <p className="text-xs text-zinc-700 dark:text-zinc-300">
                  {remainingForFreeShipping > 0 ? (
                    <>
                      أضف منتجات بقيمة{' '}
                      <strong className="font-mono-num text-[#0F172A] dark:text-zinc-100">
                        {formatEGP(remainingForFreeShipping)}
                      </strong>{' '}
                      للحصول على شحن مجاني
                    </>
                  ) : (
                    <strong className="text-emerald-700 dark:text-emerald-400">
                      مبروك! طلبك مؤهل للشحن المجاني
                    </strong>
                  )}
                </p>
                <div className="w-full h-1.5 bg-zinc-200/80 dark:bg-zinc-800/80 rounded-full overflow-hidden">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${freeShippingProgress}%` }}
                    transition={{ type: 'spring', stiffness: 120, damping: 20 }}
                    className="h-full bg-gradient-to-l from-[#1D3A72] to-[#E6C08A]"
                  />
                </div>
              </div>
            )}

            {/* Cart Items */}
            <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
              {cart.length === 0 ? (
                <motion.div
                  initial={{ opacity: 0, scale: 0.94, rotateX: 8 }}
                  animate={{ opacity: 1, scale: 1, rotateX: 0 }}
                  className="h-full flex flex-col items-center justify-center text-center space-y-4 py-16"
                >
                  <ShoppingBag className="w-10 h-10 text-[#6B7EA3] dark:text-[#42557A]" />
                  <div className="space-y-1">
                    <p className="font-display font-bold text-[#0F172A] dark:text-zinc-100">
                      سلتك فارغة حالياً
                    </p>
                    <p className="text-xs text-zinc-600 dark:text-zinc-400">
                      تصفح تشكيلة أحذية New Shoes واختر المقاس المناسب لك.
                    </p>
                  </div>
                  <motion.button
                    type="button"
                    whileHover={{ scale: 1.04, y: -1 }}
                    whileTap={{ scale: 0.96 }}
                    onClick={() => setCartOpen(false)}
                    className="btn-shine px-5 py-2.5 bg-brown-cta text-white dark:text-[#0B101B] text-sm font-medium rounded-xl transition-all cursor-pointer"
                  >
                    متابعة التسوق
                  </motion.button>
                </motion.div>
              ) : (
                <AnimatePresence initial={false}>
                  {cart.map((item) => (
                    <motion.div
                      key={`${item.productId}-${item.size}-${item.color}`}
                      initial={{ opacity: 0, x: -16 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: -24 }}
                      transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                      className="flex gap-4 p-3 rounded-xl glass-chip"
                    >
                      <div className="w-20 h-20 rounded-lg bg-[#EEF3FB] dark:bg-zinc-900 border border-white/60 dark:border-[#E6C08A]/20 overflow-hidden shrink-0">
                        <ShoeImage
                          src={item.imageUrl}
                          alt={item.name}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="flex-1 min-w-0 space-y-1.5">
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="text-sm font-semibold text-[#0F172A] dark:text-zinc-100 line-clamp-1">
                            {item.name}
                          </h3>
                          <button
                            type="button"
                            onClick={() => removeFromCart(item.productId, item.size, item.color)}
                            aria-label="حذف المنتج"
                            className="text-zinc-500 hover:text-red-600 dark:hover:text-red-400 transition-colors cursor-pointer p-0.5"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                        <p className="text-xs text-zinc-600 dark:text-zinc-400">
                          مقاس{' '}
                          <span className="font-mono-num text-[#0F172A] dark:text-zinc-200">
                            {item.size}
                          </span>{' '}
                          · {item.color}
                        </p>
                        <div className="flex items-center justify-between pt-1">
                          <span className="text-sm font-semibold font-mono-num text-[#0F172A] dark:text-zinc-100">
                            {formatEGP(item.price * item.quantity)}
                          </span>
                          <div className="inline-flex items-center glass-chip rounded-lg">
                            <button
                              type="button"
                              onClick={() => updateCartQty(item.productId, item.size, item.color, -1)}
                              aria-label="تقليل الكمية"
                              className="p-1.5 text-zinc-700 dark:text-zinc-300 hover:text-[#0F172A] dark:hover:text-zinc-100 cursor-pointer"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <span className="px-2.5 text-xs font-mono-num font-semibold text-[#0F172A] dark:text-zinc-100">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() => updateCartQty(item.productId, item.size, item.color, 1)}
                              aria-label="زيادة الكمية"
                              className="p-1.5 text-zinc-700 dark:text-zinc-300 hover:text-[#0F172A] dark:hover:text-zinc-100 cursor-pointer"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    </motion.div>
                  ))}
                </AnimatePresence>
              )}
            </div>

            {/* Footer Totals & Checkout CTA */}
            {cart.length > 0 && (
              <div className="border-t border-[#1D3A72]/15 dark:border-[#E6C08A]/15 p-6 space-y-4 bg-white/35 dark:bg-black/25">
                {/* Coupon Input */}
                <form onSubmit={handleCheckCoupon} className="flex gap-2">
                  <div className="relative flex-1">
                    <Tag className="w-4 h-4 text-zinc-500 absolute right-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={couponInput}
                      onChange={(e) => setCouponInput(e.target.value)}
                      placeholder="كود الخصم (مثال: NEW10)"
                      className="w-full pr-9 pl-3 py-2 glass-chip rounded-xl text-xs text-[#0F172A] dark:text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-[#1D3A72] dark:focus:border-[#E6C08A]"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={checkingCoupon}
                    className="px-4 py-2 bg-brown-cta text-white dark:text-[#0B101B] text-xs font-medium rounded-xl transition-all whitespace-nowrap cursor-pointer"
                  >
                    {checkingCoupon ? '...' : 'تطبيق'}
                  </button>
                </form>

                {appliedCoupon && (
                  <motion.div
                    initial={{ opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="flex items-center justify-between text-xs text-emerald-700 dark:text-emerald-300 bg-emerald-50/80 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 rounded-xl px-3 py-2"
                  >
                    <span>
                      تم تفعيل الكوبون <strong className="font-mono-num">{appliedCoupon.code}</strong>
                    </span>
                    <button
                      type="button"
                      onClick={() => onApplyCoupon(null)}
                      className="underline hover:text-emerald-900 dark:hover:text-emerald-200 cursor-pointer"
                    >
                      إزالة
                    </button>
                  </motion.div>
                )}

                <div className="space-y-1.5 text-sm">
                  <div className="flex justify-between text-zinc-600 dark:text-zinc-400">
                    <span>المجموع الفرعي</span>
                    <span className="font-mono-num">{formatEGP(cartSubtotal)}</span>
                  </div>
                  {discountAmount > 0 && (
                    <div className="flex justify-between text-emerald-700 dark:text-emerald-400">
                      <span>الخصم</span>
                      <span className="font-mono-num">- {formatEGP(discountAmount)}</span>
                    </div>
                  )}
                  <div className="flex justify-between font-bold text-[#0F172A] dark:text-zinc-100 pt-2 border-t border-[#1D3A72]/15 dark:border-[#E6C08A]/15">
                    <span>الإجمالي قبل الشحن</span>
                    <span className="font-mono-num">{formatEGP(netSubtotal)}</span>
                  </div>
                </div>

                <div className="space-y-2.5">
                  <motion.button
                    type="button"
                    whileHover={{ scale: 1.01, y: -1 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={() => {
                      setCartOpen(false);
                      onProceedToCheckout();
                    }}
                    className="btn-shine w-full py-3.5 bg-brown-cta text-white dark:text-[#0B101B] text-sm font-semibold rounded-xl transition-all cursor-pointer"
                  >
                    إتمام الطلب (الدفع عند الاستلام)
                  </motion.button>

                  <a
                    href={quickWhatsAppOrderUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-semibold rounded-xl transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap"
                  >
                    <MessageCircle className="w-4 h-4 shrink-0" />
                    <span>اطلب مباشرة عبر واتساب (بدون تسجيل)</span>
                  </a>
                </div>
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
