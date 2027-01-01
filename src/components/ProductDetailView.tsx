import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  Bell,
  Check,
  Heart,
  LogIn,
  MessageCircle,
  Ruler,
  Scale,
  ShoppingBag,
  Sparkles,
  Star,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { buildWhatsAppLink, createStockAlert } from '../services/storeService';
import {
  ALL_EU_SIZES,
  CATEGORY_LABELS,
  formatEGP,
  getTotalStock,
  type Product,
  type ShoeCategory,
} from '../types/store';
import { CustomerReviews, type CustomerReviewsStats } from './CustomerReviews';
import { PriceDropAlertBox } from './PriceDropAlertBox';
import { ProductCard } from './ProductCard';
import { ProductGalleryCarousel } from './ProductGalleryCarousel';
import { RecentlyViewedSection } from './RecentlyViewedSection';

interface ProductDetailViewProps {
  product: Product;
  onBack: () => void;
  onSelectProduct: (product: Product) => void;
  onQuickView?: (product: Product) => void;
  compareIds?: string[];
  onToggleCompare?: (product: Product) => void;
  recentlyViewedProducts?: Product[];
  onClearRecentlyViewed?: () => void;
  onBrowseCategory?: (category: ShoeCategory) => void;
  onOpenSizeGuide: () => void;
  onOpenShowroom3D?: (productId?: string) => void;
}

export const ProductDetailView: React.FC<ProductDetailViewProps> = ({
  product,
  onBack,
  onSelectProduct,
  onQuickView,
  compareIds = [],
  onToggleCompare,
  recentlyViewedProducts = [],
  onClearRecentlyViewed,
  onBrowseCategory,
  onOpenSizeGuide,
  onOpenShowroom3D,
}) => {
  const {
    products,
    settings,
    theme,
    user,
    userProfile,
    signInWithGoogle,
    wishlist,
    toggleWishlist,
    addToCart,
    getVerifiedOrderForProduct,
    showToast,
  } = useStore();

  const [selectedSize, setSelectedSize] = useState<string>('');
  const [notifySize, setNotifySize] = useState<string>('');
  const [notifyName, setNotifyName] = useState('');
  const [notifyPhone, setNotifyPhone] = useState('');
  const [notifySubmitting, setNotifySubmitting] = useState(false);
  const [notifiedSizes, setNotifiedSizes] = useState<string[]>([]);
  const [selectedColor, setSelectedColor] = useState<string>(product.colors?.[0] || 'الافتراضي');
  const [sizeError, setSizeError] = useState(false);
  const [reviewStats, setReviewStats] = useState<CustomerReviewsStats>({
    avgRating: Number(product.ratingAvg || 0),
    totalReviews: Number(product.reviewCount || 0),
  });
  const productImageRef = useRef<HTMLDivElement>(null);

  const verifiedOrder = user ? getVerifiedOrderForProduct(product.id) : undefined;

  useEffect(() => {
    setSelectedColor(product.colors?.[0] || 'الافتراضي');
    setSelectedSize('');
    setNotifySize('');
    setNotifiedSizes([]);
    setSizeError(false);
    setReviewStats({
      avgRating: Number(product.ratingAvg || 0),
      totalReviews: Number(product.reviewCount || 0),
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [product.id]);

  useEffect(() => {
    if (userProfile) {
      setNotifyName((prev) => prev || userProfile.displayName || '');
      setNotifyPhone((prev) => prev || userProfile.phone || '');
    } else if (user) {
      setNotifyName((prev) => prev || user.displayName || '');
    }
  }, [user, userProfile]);

  const isSaved = wishlist.includes(product.id);
  const totalStock = getTotalStock(product.sizes);
  const selectedSizeStock = selectedSize ? Number(product.sizes?.[selectedSize] || 0) : 0;

  const avgRating = reviewStats.avgRating;
  const totalReviews = reviewStats.totalReviews;

  const { similarProducts, sameCategoryCount } = useMemo(() => {
    const rankCandidate = (a: Product, b: Product) => {
      const stockA = getTotalStock(a.sizes) > 0 ? 1 : 0;
      const stockB = getTotalStock(b.sizes) > 0 ? 1 : 0;
      if (stockB !== stockA) return stockB - stockA;
      const ratingDiff = Number(b.ratingAvg || 0) - Number(a.ratingAvg || 0);
      if (Math.abs(ratingDiff) >= 0.2) return ratingDiff;
      return Math.abs(a.price - product.price) - Math.abs(b.price - product.price);
    };

    const sameCategory = products
      .filter((p) => p.id !== product.id && p.category === product.category)
      .sort(rankCandidate);

    if (sameCategory.length >= 3) {
      return {
        similarProducts: sameCategory.slice(0, 4),
        sameCategoryCount: sameCategory.length,
      };
    }

    const fallbackOthers = products
      .filter((p) => p.id !== product.id && p.category !== product.category)
      .sort(rankCandidate);

    return {
      similarProducts: [...sameCategory, ...fallbackOthers].slice(0, 3),
      sameCategoryCount: sameCategory.length,
    };
  }, [products, product.id, product.category, product.price]);

  const handleAddToCart = () => {
    if (!selectedSize) {
      setSizeError(true);
      showToast('اختر المقاس المناسب أولاً قبل الإضافة للسلة', 'info');
      return;
    }
    if (selectedSizeStock <= 0) {
      showToast('هذا المقاس غير متوفر حالياً', 'error');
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
      {
        sourceElement: productImageRef.current,
        openDrawer: true,
      }
    );
  };

  const handleSubmitStockAlert = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!notifySize) return;
    if (!user) {
      showToast('سجّل الدخول بحساب جوجل أولاً لتصلك إشعارات توفر المقاس', 'info');
      return;
    }
    const cleanPhone = notifyPhone.replace(/\s+/g, '');
    if (notifyName.trim().length < 2 || !/^[0-9+]{8,20}$/.test(cleanPhone)) {
      showToast('يرجى إدخال الاسم ورقم موبايل صحيح (مثال: 01012345678)', 'error');
      return;
    }
    setNotifySubmitting(true);
    try {
      await createStockAlert({
        productId: product.id,
        productName: product.name,
        productSku: product.sku || '',
        size: notifySize,
        userId: user.uid,
        customerName: notifyName.trim(),
        phone: cleanPhone,
        email: user.email || '',
      });
      setNotifiedSizes((prev) => (prev.includes(notifySize) ? prev : [...prev, notifySize]));
      showToast(`تم تسجيل طلب إشعار لمقاس ${notifySize}! سنبلغك فور تجديد المخزون.`);
    } catch {
      showToast('تعذر تسجيل طلب الإشعار حالياً. يرجى المحاولة مرة أخرى.', 'error');
    } finally {
      setNotifySubmitting(false);
    }
  };

  const whatsappUrl = buildWhatsAppLink(
    settings.whatsappNumber,
    `مرحباً ${settings.storeName}، أريد الاستفسار عن حذاء: ${product.name} (${formatEGP(product.price)})${selectedSize ? ` - مقاس ${selectedSize}` : ''}.`
  );

  const isCompared = compareIds.includes(product.id);

  const handleMobileStickyAction = () => {
    if (totalStock <= 0) return;
    if (!selectedSize) {
      setSizeError(true);
      document.getElementById('size-selector')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      showToast('اختر مقاسك أولاً من جدول المقاسات', 'info');
      return;
    }
    handleAddToCart();
  };

  return (
    <div className="py-8 pb-24 lg:py-12 lg:pb-12">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 space-y-16">
        {/* Back Breadcrumb */}
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-sm font-medium text-zinc-600 dark:text-zinc-400 hover:text-[#0F172A] dark:hover:text-white transition-colors cursor-pointer"
        >
          <ArrowRight className="w-4 h-4" />
          <span>العودة إلى التشكيلة</span>
        </button>

        {/* Contiguous PDP Split Module */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
          {/* Sticky 3D Interactive Multi-Angle Product Gallery */}
          <div className="lg:col-span-7 lg:sticky lg:top-28 space-y-6">
            <ProductGalleryCarousel
              imageUrl={product.imageUrl}
              model3dUrl={product.model3dUrl}
              productName={product.name}
              material={product.material}
              selectedColor={selectedColor}
              category={product.category}
              theme={theme}
              onOpenShowroom3D={onOpenShowroom3D ? () => onOpenShowroom3D(product.id) : undefined}
              stageRef={productImageRef}
            />

            <div className="glass-card rounded-2xl p-6 space-y-4">
              <h3 className="font-display text-base font-bold text-[#0F172A] dark:text-zinc-100">
                تفاصيل الحذاء والخامات
              </h3>
              <p className="text-sm text-zinc-700 dark:text-zinc-300 leading-relaxed">
                {product.description}
              </p>
              <div className="pt-4 border-t border-[#1D3A72]/12 dark:border-[#E6C08A]/15 grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                <div>
                  <span className="text-xs text-zinc-600 dark:text-zinc-400 block">
                    الخامة والتصنيع
                  </span>
                  <span className="font-medium text-[#0F172A] dark:text-zinc-100">
                    {product.material}
                  </span>
                </div>
                <div>
                  <span className="text-xs text-zinc-600 dark:text-zinc-400 block">
                    سياسة الاستبدال والشحن
                  </span>
                  <span className="font-medium text-[#0F172A] dark:text-zinc-100">
                    معاينة عند الاستلام · استبدال المقاس خلال 14 يوماً
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Sticky Frosted Glass Purchase Module */}
          <div className="lg:col-span-5 lg:sticky lg:top-28 glass-card rounded-2xl p-6 sm:p-8 space-y-6">
            <div className="space-y-2.5 border-b border-zinc-200 dark:border-zinc-800 pb-5">
              <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
                <span>{CATEGORY_LABELS[product.category]}</span>
                {product.sku && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-num text-zinc-700 dark:text-zinc-300 font-medium">
                      كود المنتج: {product.sku}
                    </span>
                  </>
                )}
                <span aria-hidden="true">·</span>
                <span>{totalStock > 0 ? 'متوفر للشحن الفوري' : 'نفد المخزون'}</span>
              </div>

              <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#0F172A] dark:text-zinc-50">
                {product.name}
              </h1>

              {/* Average Star Rating Summary Row + Quick Scroll to Review Composer */}
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() =>
                    document.getElementById('reviews-section')?.scrollIntoView({ behavior: 'smooth' })
                  }
                  className="inline-flex items-center gap-2 text-xs text-zinc-600 dark:text-zinc-300 hover:text-[#0F172A] dark:hover:text-white cursor-pointer"
                >
                  <span className="inline-flex items-center gap-0.5">
                    {[1, 2, 3, 4, 5].map((s) => (
                      <Star
                        key={s}
                        className={`w-4 h-4 ${
                          s <= Math.round(avgRating)
                            ? 'fill-amber-400 text-amber-400'
                            : 'text-zinc-300 dark:text-zinc-600'
                        }`}
                      />
                    ))}
                  </span>
                  {totalReviews > 0 ? (
                    <span className="font-mono-num">
                      <strong className="text-[#0F172A] dark:text-white">
                        {avgRating.toFixed(1)}
                      </strong>{' '}
                      ({totalReviews} تقييم)
                    </span>
                  ) : (
                    <span>لا توجد تقييمات بعد</span>
                  )}
                </button>

                <span className="text-zinc-300 dark:text-zinc-600 text-xs" aria-hidden="true">
                  ·
                </span>

                <button
                  type="button"
                  onClick={() => {
                    const section = document.getElementById('reviews-section');
                    section?.scrollIntoView({ behavior: 'smooth' });
                    window.setTimeout(() => {
                      document.getElementById('review-comment')?.focus();
                    }, 450);
                  }}
                  className="text-xs font-semibold text-[#1D3A72] dark:text-[#E6C08A] hover:underline cursor-pointer"
                >
                  أضف تقييمك
                </button>
              </div>

              <div className="flex items-baseline gap-3 pt-1 font-mono-num">
                <span className="text-2xl font-bold text-[#0F172A] dark:text-zinc-50">
                  {formatEGP(product.price)}
                </span>
                {product.oldPrice > product.price && (
                  <span className="text-base text-zinc-400 dark:text-zinc-500 line-through">
                    {formatEGP(product.oldPrice)}
                  </span>
                )}
              </div>
            </div>

            {/* Color Selector */}
            {product.colors && product.colors.length > 0 && (
              <div className="space-y-2.5">
                <span className="text-xs font-semibold text-zinc-600 dark:text-zinc-400 block">
                  اللون المختار:{' '}
                  <strong className="text-[#0F172A] dark:text-zinc-100">{selectedColor}</strong>
                </span>
                <div className="flex flex-wrap gap-2">
                  {product.colors.map((color) => {
                    const active = selectedColor === color;
                    return (
                      <button
                        key={color}
                        type="button"
                        onClick={() => setSelectedColor(color)}
                        className={`px-3.5 py-2 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                          active
                            ? 'border-[#0F172A] dark:border-zinc-100 bg-brown-cta text-white dark:text-[#0B101B]'
                            : 'border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-200 hover:border-zinc-500'
                        }`}
                      >
                        {color}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* EU Size Grid with Live Per-Size Stock */}
            <div id="size-selector" className="space-y-3 scroll-mt-28">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-zinc-600 dark:text-zinc-400">
                  اختر المقاس الأوروبي (EU)
                </span>
                <button
                  type="button"
                  onClick={onOpenSizeGuide}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1D3A72] dark:text-blue-400 hover:underline cursor-pointer"
                >
                  <Ruler className="w-3.5 h-3.5" />
                  <span>دليل المقاسات</span>
                </button>
              </div>

              <div className="grid grid-cols-5 gap-2 font-mono-num">
                {ALL_EU_SIZES.map((sz) => {
                  const qty = Number(product.sizes?.[sz] || 0);
                  const available = qty > 0;
                  const active = selectedSize === sz;
                  const isNotifySelected = !available && notifySize === sz;
                  return (
                    <motion.button
                      key={sz}
                      type="button"
                      whileHover={{ scale: 1.04 }}
                      whileTap={{ scale: 0.94 }}
                      onClick={() => {
                        if (available) {
                          setSelectedSize(sz);
                          setNotifySize('');
                          setSizeError(false);
                        } else {
                          setSelectedSize('');
                          setNotifySize((prev) => (prev === sz ? '' : sz));
                          setSizeError(false);
                        }
                      }}
                      title={
                        available
                          ? `مقاس ${sz} — متوفر (${qty})`
                          : `مقاس ${sz} غير متوفر — اضغط لطلب إشعار عند التوفر`
                      }
                      className={`relative py-2.5 text-sm font-medium rounded-xl border transition-all cursor-pointer ${
                        !available
                          ? isNotifySelected
                            ? 'border-amber-500 bg-amber-50/80 dark:bg-amber-950/50 text-amber-800 dark:text-amber-200'
                            : 'border-dashed border-zinc-300 dark:border-zinc-700 bg-white/35 dark:bg-zinc-900/40 text-zinc-500 dark:text-zinc-500 hover:border-amber-400 hover:text-amber-700 dark:hover:text-amber-300'
                          : active
                            ? 'border-[#1D3A72] bg-brown-cta text-white dark:text-[#0B101B] shadow-md'
                            : 'glass-chip text-[#0F172A] dark:text-zinc-100 hover:border-[#1D3A72] dark:hover:border-[#E6C08A]'
                      }`}
                    >
                      <span className={!available ? 'line-through' : ''}>{sz}</span>
                      {!available && (
                        <Bell className="w-2.5 h-2.5 absolute top-1 left-1 opacity-70" />
                      )}
                    </motion.button>
                  );
                })}
              </div>

              <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                المقاسات المشطوبة غير متوفرة حالياً — اضغط على أي مقاس غير متوفر ليصلك إشعار فور تجديده.
              </p>

              {selectedSize && (
                <motion.p
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="text-xs text-zinc-600 dark:text-zinc-300 flex items-center gap-1.5"
                >
                  <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  <span>
                    مقاس <strong className="font-mono-num">{selectedSize}</strong> متوفر (
                    <span className="font-mono-num">{selectedSizeStock}</span> قطعة في المخزون)
                  </span>
                </motion.p>
              )}

              {/* Back-in-Stock Size Notification Inline Form */}
              {notifySize && (
                <motion.div
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="p-4 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/70 space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-0.5">
                      <p className="text-xs font-bold text-amber-950 dark:text-amber-200 flex items-center gap-1.5">
                        <Bell className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                        <span>
                          أبلغني عند توفر مقاس <strong className="font-mono-num">{notifySize}</strong>
                        </span>
                      </p>
                      <p className="text-[11px] text-amber-900/80 dark:text-amber-300/80">
                        اترك بياناتك وسنرسل لك إشعاراً فور توفر هذا المقاس في المخزون.
                      </p>
                    </div>
                  </div>

                  {notifiedSizes.includes(notifySize) ? (
                    <div className="flex items-center gap-2 text-xs font-semibold text-emerald-700 dark:text-emerald-400 bg-white dark:bg-zinc-900 border border-emerald-200 dark:border-emerald-900 rounded-lg px-3 py-2.5">
                      <Check className="w-4 h-4 shrink-0" />
                      <span>
                        تم تسجيل طلبك لمقاس {notifySize} بنجاح! سنقوم بإبلاغك فور توفره.
                      </span>
                    </div>
                  ) : !user ? (
                    <button
                      type="button"
                      onClick={() => void signInWithGoogle()}
                      className="w-full py-2.5 px-4 bg-brown-cta text-white dark:text-[#0B101B] text-xs font-semibold rounded-lg hover:bg-zinc-800 dark:hover:bg-white inline-flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <LogIn className="w-3.5 h-3.5" />
                      <span>سجّل الدخول بجوجل لتفعيل تنبيه توفر المقاس</span>
                    </button>
                  ) : (
                    <form onSubmit={handleSubmitStockAlert} className="space-y-2.5">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <input
                          type="text"
                          required
                          maxLength={120}
                          value={notifyName}
                          onChange={(e) => setNotifyName(e.target.value)}
                          placeholder="اسمك الكامل"
                          className="w-full px-3 py-2 bg-white dark:bg-zinc-900 text-[#0F172A] dark:text-zinc-100 border border-zinc-300 dark:border-zinc-700 rounded-lg text-xs focus:outline-none focus:border-[#1D3A72]"
                        />
                        <input
                          type="tel"
                          required
                          maxLength={30}
                          dir="ltr"
                          value={notifyPhone}
                          onChange={(e) => setNotifyPhone(e.target.value)}
                          placeholder="رقم الواتساب / الموبايل"
                          className="w-full px-3 py-2 bg-white dark:bg-zinc-900 text-[#0F172A] dark:text-zinc-100 border border-zinc-300 dark:border-zinc-700 rounded-lg text-xs text-right font-mono-num focus:outline-none focus:border-[#1D3A72]"
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={notifySubmitting}
                        className="w-full py-2.5 px-4 bg-brown-cta text-white dark:text-[#0B101B] text-xs font-semibold rounded-lg hover:bg-zinc-800 dark:hover:bg-white disabled:opacity-60 transition-colors cursor-pointer"
                      >
                        {notifySubmitting
                          ? 'جاري التسجيل...'
                          : `تأكيد طلب الإشعار لمقاس ${notifySize}`}
                      </button>
                    </form>
                  )}
                </motion.div>
              )}

              {sizeError && (
                <motion.p
                  initial={{ opacity: 0, x: 8 }}
                  animate={{ opacity: 1, x: 0 }}
                  className="text-xs text-red-600 dark:text-red-400 font-medium"
                >
                  يرجى اختيار المقاس قبل إضافة الحذاء إلى السلة.
                </motion.p>
              )}
            </div>

            {/* Primary & Secondary Actions */}
            <div className="space-y-3 pt-2">
              <motion.button
                type="button"
                disabled={totalStock <= 0}
                whileHover={totalStock > 0 ? { scale: 1.02, y: -2 } : undefined}
                whileTap={totalStock > 0 ? { scale: 0.97 } : undefined}
                onClick={handleAddToCart}
                className="btn-shine w-full py-3.5 px-6 bg-brown-cta text-white dark:text-[#0B101B] text-sm font-semibold rounded-xl disabled:opacity-50 disabled:cursor-not-allowed transition-all inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <ShoppingBag className="w-4 h-4" />
                <span>{totalStock > 0 ? 'أضف إلى السلة' : 'نفد من المخزون'}</span>
              </motion.button>

              <div className={`grid gap-2.5 ${onToggleCompare ? 'grid-cols-3' : 'grid-cols-2'}`}>
                <motion.button
                  type="button"
                  whileHover={{ scale: 1.02, y: -1 }}
                  whileTap={{ scale: 0.97 }}
                  onClick={() => void toggleWishlist(product.id)}
                  className="glass-chip py-2.5 px-3 rounded-xl text-xs font-medium text-[#0F172A] dark:text-zinc-100 hover:brightness-105 transition-all inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <Heart className={`w-4 h-4 shrink-0 ${isSaved ? 'fill-current text-[#1D3A72] dark:text-[#E6C08A]' : ''}`} />
                  <span>{isSaved ? 'بالمفضلة' : 'مفضلة'}</span>
                </motion.button>

                {onToggleCompare && (
                  <motion.button
                    type="button"
                    whileHover={{ scale: 1.02, y: -1 }}
                    whileTap={{ scale: 0.97 }}
                    onClick={() => onToggleCompare(product)}
                    className={`py-2.5 px-3 rounded-xl text-xs font-medium transition-all inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer ${
                      isCompared
                        ? 'bg-[#1D3A72] text-white dark:bg-[#E6C08A] dark:text-[#0B101B]'
                        : 'glass-chip text-[#0F172A] dark:text-zinc-100 hover:brightness-105'
                    }`}
                  >
                    <Scale className="w-4 h-4 shrink-0" />
                    <span>{isCompared ? 'في المقارنة' : 'مقارنة'}</span>
                  </motion.button>
                )}

                <motion.a
                  whileHover={{ scale: 1.02, y: -1 }}
                  whileTap={{ scale: 0.97 }}
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="glass-chip py-2.5 px-3 rounded-xl text-xs font-medium text-[#0F172A] dark:text-zinc-100 hover:brightness-105 transition-all inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
                >
                  <MessageCircle className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  <span>واتساب</span>
                </motion.a>
              </div>
            </div>

            {/* Price Drop Email Alert Widget */}
            <PriceDropAlertBox product={product} />

            <div className="pt-4 border-t border-zinc-100 dark:border-zinc-800 text-xs text-zinc-500 dark:text-zinc-400 space-y-1.5">
              <p>
                · شحن مجاني للطلبات فوق{' '}
                <span className="font-mono-num text-[#0F172A] dark:text-zinc-100 font-medium">
                  {formatEGP(settings.freeShippingThreshold)}
                </span>
              </p>
              <p>· الدفع نقداً عند الاستلام أو عبر فودافون كاش / إنستاباي</p>
            </div>
          </div>
        </div>

        {/* Customer Ratings & Reviews Component (Live Firebase Firestore) */}
        <CustomerReviews
          product={product}
          verifiedOrder={verifiedOrder}
          onStatsChange={setReviewStats}
        />

        {/* Similar Products Based on Current Shoe Category */}
        {similarProducts.length > 0 && (
          <section
            id="similar-products-section"
            aria-labelledby="similar-products-heading"
            className="border-t border-[#1D3A72]/15 dark:border-[#E6C08A]/20 pt-12 space-y-6"
          >
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div className="space-y-1.5">
                <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1D3A72] dark:text-[#E6C08A]">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>فئة {CATEGORY_LABELS[product.category]}</span>
                </p>
                <h2
                  id="similar-products-heading"
                  className="font-display text-xl sm:text-2xl font-bold text-[#0F172A] dark:text-zinc-50"
                >
                  منتجات مشابهة
                </h2>
                <p className="text-sm text-zinc-600 dark:text-zinc-400">
                  {sameCategoryCount > 0
                    ? `موديلات مختارة من نفس فئة «${CATEGORY_LABELS[product.category]}» لتكتمل إطلالتك.`
                    : 'موديلات مختارة بعناية من تشكيلة المتجر قد تناسب ذوقك.'}
                </p>
              </div>

              {onBrowseCategory && (
                <button
                  type="button"
                  onClick={() => onBrowseCategory(product.category)}
                  className="glass-chip self-start sm:self-auto inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold text-[#1D3A72] dark:text-[#E6C08A] hover:brightness-105 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>تصفح كل {CATEGORY_LABELS[product.category]}</span>
                  <ArrowLeft className="w-4 h-4" />
                </button>
              )}
            </div>

            <div
              className={`grid grid-cols-1 sm:grid-cols-2 ${
                similarProducts.length >= 4 ? 'lg:grid-cols-4' : 'lg:grid-cols-3'
              } gap-6`}
            >
              {similarProducts.map((p, index) => (
                <ProductCard
                  key={p.id}
                  product={p}
                  index={index}
                  onSelect={onSelectProduct}
                  onQuickView={onQuickView}
                  isCompared={compareIds.includes(p.id)}
                  onToggleCompare={onToggleCompare}
                />
              ))}
            </div>
          </section>
        )}

        {/* Recently Viewed Shoes Strip */}
        <RecentlyViewedSection
          products={recentlyViewedProducts.filter((p) => p.id !== product.id)}
          onSelectProduct={onSelectProduct}
          onQuickView={onQuickView}
          compareIds={compareIds}
          onToggleCompare={onToggleCompare}
          onClearHistory={onClearRecentlyViewed}
          compact
        />
      </div>

      {/* Slim Mobile Sticky Buy Bar (Respects 15% Mobile Sticky Cap) */}
      <div className="lg:hidden fixed bottom-0 inset-x-0 z-30 glass-modal border-t border-[#1D3A72]/15 dark:border-[#E6C08A]/25 px-4 py-2.5 shadow-[0_-8px_24px_-8px_rgba(15,23,42,0.22)]">
        <div className="flex items-center justify-between gap-3 max-w-xl mx-auto">
          <div className="min-w-0">
            <p className="font-mono-num text-base font-extrabold text-[#0F172A] dark:text-white leading-tight">
              {formatEGP(product.price)}
            </p>
            <p className="text-[11px] text-zinc-600 dark:text-zinc-400 truncate">
              {selectedSize ? `مقاس EU ${selectedSize} · ${selectedColor}` : 'اختر المقاس للإضافة'}
            </p>
          </div>

          <button
            type="button"
            disabled={totalStock <= 0}
            onClick={handleMobileStickyAction}
            className="btn-shine shrink-0 px-5 py-2.5 bg-brown-cta text-white dark:text-[#0B101B] text-xs font-bold rounded-xl disabled:opacity-50 inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
          >
            <ShoppingBag className="w-4 h-4" />
            <span>
              {totalStock <= 0
                ? 'نفد المخزون'
                : selectedSize
                  ? 'أضف إلى السلة'
                  : 'اختر المقاس'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
