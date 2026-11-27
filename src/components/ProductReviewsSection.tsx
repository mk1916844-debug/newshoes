import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  BadgeCheck,
  Check,
  MessageSquare,
  Ruler,
  Star,
  Trash2,
  UserCheck,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import {
  addProductReview,
  deleteProductReview,
  formatArabicDate,
  getMillis,
} from '../services/storeService';
import {
  FIT_FEEDBACK_LABELS,
  RATING_LABELS,
  type Order,
  type Product,
  type Review,
  type ShoeFitFeedback,
} from '../types/store';

interface ProductReviewsSectionProps {
  product: Product;
  reviews: Review[];
  verifiedOrder?: Order;
}

type ReviewSort = 'newest' | 'highest' | 'lowest';

export const ProductReviewsSection: React.FC<ProductReviewsSectionProps> = ({
  product,
  reviews,
  verifiedOrder,
}) => {
  const { user, adminSession, isUsingSeedPreview, signInWithGoogle, showToast } = useStore();

  const [reviewRating, setReviewRating] = useState(5);
  const [hoverRating, setHoverRating] = useState<number | null>(null);
  const [reviewTitle, setReviewTitle] = useState('');
  const [fitFeedback, setFitFeedback] = useState<ShoeFitFeedback>('true_to_size');
  const [reviewComment, setReviewComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  const [starFilter, setStarFilter] = useState<number | 'all'>('all');
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [sortBy, setSortBy] = useState<ReviewSort>('newest');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const myExistingReview = useMemo(
    () => (user ? reviews.find((r) => r.userId === user.uid) : undefined),
    [reviews, user]
  );

  const purchasedItem = useMemo(
    () => verifiedOrder?.items.find((item) => item.productId === product.id),
    [verifiedOrder, product.id]
  );

  useEffect(() => {
    if (myExistingReview) {
      setReviewRating(myExistingReview.rating);
      setReviewTitle(myExistingReview.title || '');
      setFitFeedback(myExistingReview.fitFeedback || 'true_to_size');
      setReviewComment(myExistingReview.comment);
    } else {
      setReviewRating(5);
      setReviewTitle('');
      setFitFeedback('true_to_size');
      setReviewComment('');
    }
    setStarFilter('all');
    setVerifiedOnly(false);
    setConfirmDeleteId(null);
  }, [myExistingReview, product.id]);

  const { avgRating, totalReviews, verifiedCount, starDistribution, fitStats } = useMemo(() => {
    const counts: Record<number, number> = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
    const fits: Record<ShoeFitFeedback, number> = {
      runs_small: 0,
      true_to_size: 0,
      runs_large: 0,
    };

    if (reviews.length > 0) {
      let verified = 0;
      reviews.forEach((r) => {
        const star = Math.min(5, Math.max(1, Math.round(r.rating)));
        counts[star] = (counts[star] || 0) + 1;
        if (r.verifiedPurchase) verified += 1;
        if (r.fitFeedback && r.fitFeedback in fits) {
          fits[r.fitFeedback] += 1;
        }
      });
      const sum = reviews.reduce((acc, r) => acc + r.rating, 0);
      const totalFitVotes = fits.runs_small + fits.true_to_size + fits.runs_large;
      return {
        avgRating: Number((sum / reviews.length).toFixed(1)),
        totalReviews: reviews.length,
        verifiedCount: verified,
        starDistribution: counts,
        fitStats: {
          total: totalFitVotes,
          counts: fits,
          truePct: totalFitVotes > 0 ? Math.round((fits.true_to_size / totalFitVotes) * 100) : 0,
          smallPct: totalFitVotes > 0 ? Math.round((fits.runs_small / totalFitVotes) * 100) : 0,
          largePct: totalFitVotes > 0 ? Math.round((fits.runs_large / totalFitVotes) * 100) : 0,
        },
      };
    }

    return {
      avgRating: Number(product.ratingAvg || 0),
      totalReviews: Number(product.reviewCount || 0),
      verifiedCount: 0,
      starDistribution: counts,
      fitStats: { total: 0, counts: fits, truePct: 0, smallPct: 0, largePct: 0 },
    };
  }, [reviews, product.ratingAvg, product.reviewCount]);

  const displayedReviews = useMemo(() => {
    const filtered = reviews.filter((r) => {
      if (starFilter !== 'all' && Math.round(r.rating) !== starFilter) return false;
      if (verifiedOnly && !r.verifiedPurchase) return false;
      return true;
    });
    return [...filtered].sort((a, b) => {
      if (sortBy === 'highest') {
        return b.rating - a.rating || getMillis(b.createdAt) - getMillis(a.createdAt);
      }
      if (sortBy === 'lowest') {
        return a.rating - b.rating || getMillis(b.createdAt) - getMillis(a.createdAt);
      }
      return getMillis(b.createdAt) - getMillis(a.createdAt);
    });
  }, [reviews, starFilter, verifiedOnly, sortBy]);

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      await signInWithGoogle();
      return;
    }
    if (isUsingSeedPreview) {
      showToast('يجب تفعيل المنتجات في قاعدة البيانات أولاً لحفظ التقييمات', 'info');
      return;
    }
    if (reviewComment.trim().length < 2) {
      showToast('يرجى كتابة تعليق لا يقل عن حرفين', 'info');
      return;
    }
    setSubmittingReview(true);
    try {
      await addProductReview(
        product.id,
        verifiedOrder?.id || null,
        user.uid,
        user.displayName || 'عميل New Shoes',
        reviewRating,
        reviewComment.trim(),
        {
          title: reviewTitle.trim(),
          fitFeedback,
          purchasedSize: purchasedItem?.size || '',
        }
      );
      showToast(
        myExistingReview
          ? 'تم تحديث تقييمك وتعليقك بنجاح'
          : verifiedOrder
            ? 'شكراً لك، تم نشر تقييمك الموثّق بنجاح'
            : 'شكراً لك، تم نشر تقييمك وتعليقك بنجاح'
      );
    } catch {
      showToast('تعذر حفظ التقييم حالياً. تأكد من اتصالك بالإنترنت وحاول مرة أخرى.', 'error');
    } finally {
      setSubmittingReview(false);
    }
  };

  const handleDeleteReview = async (review: Review) => {
    setDeletingId(review.id);
    try {
      await deleteProductReview(product.id, review.id);
      setConfirmDeleteId(null);
      showToast('تم حذف التقييم وتحديث متوسط النجوم', 'info');
    } catch {
      showToast('تعذر حذف التقييم حالياً.', 'error');
    } finally {
      setDeletingId(null);
    }
  };

  const activeStarValue = hoverRating ?? reviewRating;

  return (
    <section
      id="reviews-section"
      className="border-t border-[#1D3A72]/15 dark:border-[#E6C08A]/20 pt-12 space-y-8"
    >
      {/* Section Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div>
          <h2 className="font-display text-xl sm:text-2xl font-bold text-[#0F172A] dark:text-zinc-50">
            تقييمات وتعليقات العملاء
          </h2>
          <p className="text-sm text-zinc-600 dark:text-zinc-400 mt-1">
            شارك تجربتك بالنجوم والتعليق حول خامة الحذاء وراحته ومقاسه لمساعدة باقي المشترين.
          </p>
        </div>
        <div className="flex items-center gap-3 text-xs text-zinc-600 dark:text-zinc-400 font-mono-num">
          <span>{totalReviews} تقييم</span>
          {verifiedCount > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-medium">
                <BadgeCheck className="w-3.5 h-3.5" />
                {verifiedCount} مشتري موثّق
              </span>
            </>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Start Column: Rating Summary, Fit Consensus & Interactive Review Composer */}
        <div className="lg:col-span-5 space-y-6">
          {/* Aggregate Score + Interactive Star Distribution Bars */}
          <div className="glass-card rounded-2xl p-6 space-y-5">
            <div className="flex items-center gap-5">
              <div className="text-center shrink-0 min-w-[84px]">
                <p className="font-mono-num text-4xl font-bold text-[#0F172A] dark:text-white">
                  {totalReviews > 0 ? avgRating.toFixed(1) : '—'}
                </p>
                <div className="flex items-center justify-center gap-0.5 mt-1">
                  {[1, 2, 3, 4, 5].map((s) => (
                    <Star
                      key={s}
                      className={`w-3.5 h-3.5 ${
                        s <= Math.round(avgRating)
                          ? 'fill-amber-400 text-amber-400'
                          : 'text-zinc-300 dark:text-zinc-700'
                      }`}
                    />
                  ))}
                </div>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1 font-mono-num">
                  {totalReviews} تقييم
                </p>
              </div>

              <div className="flex-1 space-y-1.5">
                {[5, 4, 3, 2, 1].map((star) => {
                  const count = starDistribution[star] || 0;
                  const pct = reviews.length > 0 ? Math.round((count / reviews.length) * 100) : 0;
                  const isFiltered = starFilter === star;
                  return (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setStarFilter(isFiltered ? 'all' : star)}
                      title={`عرض التقييمات ذات ${star} نجوم`}
                      className={`w-full flex items-center gap-2 text-xs font-mono-num rounded-md px-1.5 py-0.5 transition-colors cursor-pointer ${
                        isFiltered
                          ? 'bg-amber-100/80 dark:bg-amber-950/50 text-[#0F172A] dark:text-amber-300'
                          : 'hover:bg-white/40 dark:hover:bg-white/5'
                      }`}
                    >
                      <span className="w-6 text-right text-zinc-600 dark:text-zinc-400 shrink-0">
                        {star}★
                      </span>
                      <div className="flex-1 h-2 bg-zinc-200/75 dark:bg-zinc-800/80 rounded-full overflow-hidden">
                        <div
                          style={{ width: `${pct}%` }}
                          className="h-full bg-amber-400 rounded-full transition-all duration-300"
                        />
                      </div>
                      <span className="w-7 text-left text-zinc-500 dark:text-zinc-400 shrink-0">
                        {count}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Shoe Fit Consensus Indicator */}
            {fitStats.total > 0 && (
              <div className="pt-4 border-t border-[#1D3A72]/12 dark:border-[#E6C08A]/15 space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-[#0F172A] dark:text-zinc-100">
                    <Ruler className="w-3.5 h-3.5 text-[#1D3A72] dark:text-[#E6C08A]" />
                    <span>تقييم المقاس من العملاء</span>
                  </span>
                  <span className="font-mono-num text-zinc-600 dark:text-zinc-400">
                    {fitStats.truePct}% أكدوا أنه مضبوط تماماً
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2 text-[11px]">
                  <div className="space-y-1">
                    <div className="flex justify-between text-zinc-500 dark:text-zinc-400">
                      <span>أصغر</span>
                      <span className="font-mono-num">{fitStats.smallPct}%</span>
                    </div>
                    <div className="h-1.5 bg-zinc-200/75 dark:bg-zinc-800 rounded-full overflow-hidden">
                      <div
                        style={{ width: `${fitStats.smallPct}%` }}
                        className="h-full bg-zinc-400 dark:bg-zinc-500 rounded-full"
                      />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <div className="flex justify-between text-[#0F172A] dark:text-zinc-100 font-medium">
                      <span>مضبوط</span>
                      <span className="font-mono-num">{fitStats.truePct}%</span>
                    </div>
                    <div className="h-1.5 bg-zinc-200/75 dark:bg-zinc-800 rounded-full overflow-hidden">
                      <div
                        style={{ width: `${fitStats.truePct}%` }}
                        className="h-full bg-[#1D3A72] dark:bg-[#E6C08A] rounded-full"
                      />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <div className="flex justify-between text-zinc-500 dark:text-zinc-400">
                      <span>أكبر</span>
                      <span className="font-mono-num">{fitStats.largePct}%</span>
                    </div>
                    <div className="h-1.5 bg-zinc-200/75 dark:bg-zinc-800 rounded-full overflow-hidden">
                      <div
                        style={{ width: `${fitStats.largePct}%` }}
                        className="h-full bg-zinc-400 dark:bg-zinc-500 rounded-full"
                      />
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Write / Edit Review Form (Open to all signed-in customers; Verified Buyer badge awarded automatically) */}
          <div className="glass-card rounded-2xl p-6 space-y-4">
            <h3 className="font-display text-base font-bold text-[#0F172A] dark:text-zinc-100">
              {myExistingReview ? 'تعديل تقييمك وتعليقك' : 'أضف تقييمك وتعليقك على هذا الحذاء'}
            </h3>

            {!user ? (
              <div className="space-y-3">
                <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
                  سجّل الدخول بحساب جوجل لتقييم الحذاء بالنجوم وكتابة رأيك في الخامة والمقاس، ويحصل
                  المشترون عبر الموقع تلقائياً على شارة «مشتري موثّق».
                </p>
                <motion.button
                  type="button"
                  whileHover={{ scale: 1.02, y: -1 }}
                  whileTap={{ scale: 0.97 }}
                  onClick={() => void signInWithGoogle()}
                  className="btn-shine px-5 py-2.5 bg-brown-cta text-white dark:text-[#0B101B] text-xs sm:text-sm font-semibold rounded-xl transition-colors cursor-pointer"
                >
                  تسجيل الدخول بحساب جوجل للمشاركة
                </motion.button>
              </div>
            ) : (
              <form onSubmit={handleReviewSubmit} className="space-y-4">
                {verifiedOrder ? (
                  <div className="flex flex-wrap items-center gap-2 text-xs text-emerald-700 dark:text-emerald-400 font-medium bg-emerald-50/75 dark:bg-emerald-950/35 border border-emerald-200/80 dark:border-emerald-800/50 rounded-xl px-3.5 py-2.5">
                    <BadgeCheck className="w-4 h-4 shrink-0" />
                    <span>
                      مشتري موثّق · طلب{' '}
                      <strong className="font-mono-num">#{verifiedOrder.orderNumber}</strong>
                      {purchasedItem?.size && (
                        <>
                          {' '}
                          · مقاس <strong className="font-mono-num">{purchasedItem.size}</strong>
                        </>
                      )}
                    </span>
                  </div>
                ) : (
                  <div className="flex items-start gap-2.5 text-xs text-zinc-600 dark:text-zinc-300 glass-chip rounded-xl px-3.5 py-2.5 leading-relaxed">
                    <UserCheck className="w-4 h-4 text-[#1D3A72] dark:text-[#E6C08A] shrink-0 mt-0.5" />
                    <span>
                      تشارك رأيك باسم{' '}
                      <strong className="text-[#0F172A] dark:text-zinc-100">
                        {user.displayName || 'عميل New Shoes'}
                      </strong>
                      . يحصل المشترون عبر الموقع تلقائياً على شارة «مشتري موثّق».
                    </span>
                  </div>
                )}

                {/* Interactive Star Picker with Hover Preview & Arabic Rating Label */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                      تقييمك بالنجوم *
                    </label>
                    <span className="text-xs font-semibold text-amber-600 dark:text-amber-400">
                      {activeStarValue} / 5 · {RATING_LABELS[activeStarValue]}
                    </span>
                  </div>
                  <div
                    className="flex items-center gap-1"
                    onMouseLeave={() => setHoverRating(null)}
                  >
                    {[1, 2, 3, 4, 5].map((star) => (
                      <motion.button
                        key={star}
                        type="button"
                        whileHover={{ scale: 1.16 }}
                        whileTap={{ scale: 0.9 }}
                        transition={{ type: 'spring', stiffness: 450, damping: 22 }}
                        onMouseEnter={() => setHoverRating(star)}
                        onClick={() => setReviewRating(star)}
                        aria-label={`تقييم ${star} من 5 (${RATING_LABELS[star]})`}
                        className="p-1 cursor-pointer"
                      >
                        <Star
                          className={`w-7 h-7 transition-colors ${
                            star <= activeStarValue
                              ? 'fill-amber-400 text-amber-400'
                              : 'text-zinc-300 dark:text-zinc-600'
                          }`}
                        />
                      </motion.button>
                    ))}
                  </div>
                </div>

                {/* Sizing Fit Feedback Selector */}
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block">
                    كيف كان المقاس؟
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {(['runs_small', 'true_to_size', 'runs_large'] as ShoeFitFeedback[]).map((fit) => {
                      const active = fitFeedback === fit;
                      return (
                        <button
                          key={fit}
                          type="button"
                          onClick={() => setFitFeedback(fit)}
                          className={`py-2 px-2 text-[11px] font-medium rounded-xl border transition-colors cursor-pointer ${
                            active
                              ? 'border-[#1D3A72] dark:border-[#E6C08A] bg-brown-cta text-white dark:text-[#0B101B]'
                              : 'glass-chip text-zinc-700 dark:text-zinc-200 hover:border-[#1D3A72] dark:hover:border-[#E6C08A]'
                          }`}
                        >
                          {fit === 'runs_small'
                            ? 'أصغر قليلاً'
                            : fit === 'true_to_size'
                              ? 'مضبوط تماماً'
                              : 'أكبر قليلاً'}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Optional Short Review Headline */}
                <div className="space-y-1.5">
                  <label
                    htmlFor="review-title"
                    className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block"
                  >
                    عنوان مختصر للتعليق (اختياري)
                  </label>
                  <input
                    id="review-title"
                    type="text"
                    maxLength={100}
                    value={reviewTitle}
                    onChange={(e) => setReviewTitle(e.target.value)}
                    placeholder="مثال: خامة فخمة ومريح جداً في المشي الطويل"
                    className="w-full px-3.5 py-2.5 glass-chip rounded-xl text-sm text-[#0F172A] dark:text-zinc-100 placeholder:text-zinc-500 dark:placeholder:text-zinc-400 focus:outline-none focus:border-[#1D3A72] dark:focus:border-[#E6C08A]"
                  />
                </div>

                {/* Full Text Comment */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor="review-comment"
                      className="text-xs font-semibold text-zinc-700 dark:text-zinc-300"
                    >
                      تعليقك ورأيك في الخامة والراحة *
                    </label>
                    <span className="text-[11px] font-mono-num text-zinc-500 dark:text-zinc-400">
                      {reviewComment.length}/500
                    </span>
                  </div>
                  <textarea
                    id="review-comment"
                    rows={3}
                    maxLength={500}
                    required
                    value={reviewComment}
                    onChange={(e) => setReviewComment(e.target.value)}
                    placeholder="اكتب تجربتك الحقيقية مع الحذاء لتساعد باقي العملاء في الاختيار..."
                    className="w-full p-3 glass-chip rounded-xl text-sm text-[#0F172A] dark:text-zinc-100 placeholder:text-zinc-500 dark:placeholder:text-zinc-400 focus:outline-none focus:border-[#1D3A72] dark:focus:border-[#E6C08A]"
                  />
                </div>

                <motion.button
                  type="submit"
                  disabled={submittingReview}
                  whileHover={{ scale: 1.02, y: -1 }}
                  whileTap={{ scale: 0.97 }}
                  className="btn-shine inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-brown-cta text-white dark:text-[#0B101B] text-sm font-semibold rounded-xl disabled:opacity-50 transition-colors cursor-pointer"
                >
                  <Check className="w-4 h-4" />
                  <span>
                    {submittingReview
                      ? 'جاري الحفظ...'
                      : myExistingReview
                        ? 'تحديث التقييم والتعليق'
                        : verifiedOrder
                          ? 'نشر التقييم الموثّق'
                          : 'نشر التقييم والتعليق'}
                  </span>
                </motion.button>
              </form>
            )}
          </div>
        </div>

        {/* End Column: Filter Bar + Customer Reviews Feed */}
        <div className="lg:col-span-7 space-y-4">
          {/* Interactive Filter & Sort Toolbar */}
          {reviews.length > 0 && (
            <div className="glass-card rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setStarFilter('all');
                    setVerifiedOnly(false);
                  }}
                  className={`px-2.5 py-1 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
                    starFilter === 'all' && !verifiedOnly
                      ? 'bg-brown-cta text-white dark:text-[#0B101B]'
                      : 'text-zinc-700 dark:text-zinc-300 hover:bg-white/40 dark:hover:bg-white/10'
                  }`}
                >
                  الكل ({reviews.length})
                </button>

                {verifiedCount > 0 && (
                  <button
                    type="button"
                    onClick={() => setVerifiedOnly((prev) => !prev)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
                      verifiedOnly
                        ? 'bg-emerald-600 text-white'
                        : 'text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50/70 dark:hover:bg-emerald-950/40'
                    }`}
                  >
                    <BadgeCheck className="w-3.5 h-3.5" />
                    <span>موثّق ({verifiedCount})</span>
                  </button>
                )}

                {[5, 4, 3, 2, 1].map((s) => {
                  const count = starDistribution[s] || 0;
                  if (count === 0) return null;
                  const active = starFilter === s;
                  return (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setStarFilter(active ? 'all' : s)}
                      className={`px-2.5 py-1 text-xs font-mono-num font-medium rounded-lg transition-colors cursor-pointer ${
                        active
                          ? 'bg-amber-500 text-white'
                          : 'text-zinc-700 dark:text-zinc-300 hover:bg-white/40 dark:hover:bg-white/10'
                      }`}
                    >
                      {s}★ ({count})
                    </button>
                  );
                })}
              </div>

              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as ReviewSort)}
                aria-label="ترتيب التقييمات"
                className="glass-chip rounded-xl px-2.5 py-1.5 text-xs font-medium text-[#0F172A] dark:text-zinc-100 focus:outline-none focus:border-[#1D3A72] cursor-pointer"
              >
                <option value="newest">الأحدث أولاً</option>
                <option value="highest">الأعلى تقييماً</option>
                <option value="lowest">الأقل تقييماً</option>
              </select>
            </div>
          )}

          {/* Reviews Feed */}
          {reviews.length === 0 ? (
            <div className="glass-card rounded-2xl p-10 text-center space-y-2.5">
              <MessageSquare className="w-8 h-8 text-zinc-400 dark:text-zinc-500 mx-auto" />
              <p className="font-display text-sm font-bold text-[#0F172A] dark:text-zinc-100">
                لا توجد تقييمات أو تعليقات لهذا الحذاء بعد
              </p>
              <p className="text-xs text-zinc-600 dark:text-zinc-400 max-w-md mx-auto leading-relaxed">
                كن أول من يقيّم هذا الحذاء ويشارك رأيه في الخامة والمقاس لمساعدة الآخرين في الاختيار.
              </p>
            </div>
          ) : displayedReviews.length === 0 ? (
            <div className="glass-card rounded-2xl p-8 text-center space-y-2">
              <p className="text-sm text-zinc-600 dark:text-zinc-400">
                لا توجد تقييمات مطابقة للفلاتر المختارة حالياً.
              </p>
              <button
                type="button"
                onClick={() => {
                  setStarFilter('all');
                  setVerifiedOnly(false);
                }}
                className="text-xs font-semibold text-[#1D3A72] dark:text-[#E6C08A] hover:underline cursor-pointer"
              >
                عرض جميع التقييمات
              </button>
            </div>
          ) : (
            displayedReviews.map((rev) => {
              const canDelete = Boolean(
                user && (rev.userId === user.uid || adminSession.authenticated)
              );
              const isMine = Boolean(user && rev.userId === user.uid);
              return (
                <motion.article
                  key={rev.id}
                  initial={{ opacity: 0, y: 10 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.1 }}
                  transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                  className="glass-card rounded-2xl p-5 space-y-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-sm">
                        <span className="font-semibold text-[#0F172A] dark:text-zinc-100">
                          {rev.userName}
                        </span>
                        {isMine && (
                          <span className="text-[11px] font-semibold text-[#1D3A72] dark:text-[#E6C08A]">
                            (تقييمك)
                          </span>
                        )}
                        {rev.verifiedPurchase && (
                          <>
                            <span className="text-zinc-400 dark:text-zinc-600" aria-hidden="true">
                              ·
                            </span>
                            <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                              <BadgeCheck className="w-3.5 h-3.5" />
                              مشتري موثّق
                            </span>
                          </>
                        )}
                        <span className="text-zinc-400 dark:text-zinc-600" aria-hidden="true">
                          ·
                        </span>
                        <span className="text-xs text-zinc-500 dark:text-zinc-400">
                          {formatArabicDate(rev.createdAt)}
                        </span>
                      </div>

                      {(rev.purchasedSize || rev.fitFeedback) && (
                        <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-600 dark:text-zinc-400">
                          {rev.purchasedSize && (
                            <span>
                              المقاس المشترى:{' '}
                              <strong className="font-mono-num text-[#0F172A] dark:text-zinc-200">
                                {rev.purchasedSize}
                              </strong>
                            </span>
                          )}
                          {rev.purchasedSize && rev.fitFeedback && (
                            <span aria-hidden="true">·</span>
                          )}
                          {rev.fitFeedback && (
                            <span>تقييم المقاس: {FIT_FEEDBACK_LABELS[rev.fitFeedback]}</span>
                          )}
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-2.5 shrink-0">
                      <div
                        className="flex items-center gap-0.5"
                        aria-label={`التقييم ${rev.rating} من 5`}
                      >
                        {[1, 2, 3, 4, 5].map((s) => (
                          <Star
                            key={s}
                            className={`w-3.5 h-3.5 ${
                              s <= rev.rating
                                ? 'fill-amber-400 text-amber-400'
                                : 'text-zinc-300 dark:text-zinc-700'
                            }`}
                          />
                        ))}
                      </div>

                      {canDelete && (
                        <button
                          type="button"
                          onClick={() =>
                            setConfirmDeleteId(confirmDeleteId === rev.id ? null : rev.id)
                          }
                          aria-label="حذف التعليق"
                          className="p-1 text-zinc-500 hover:text-red-600 dark:hover:text-red-400 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  {rev.title && (
                    <h4 className="font-display text-sm font-bold text-[#0F172A] dark:text-zinc-100">
                      {rev.title}
                    </h4>
                  )}

                  <p className="text-sm text-zinc-700 dark:text-zinc-300 leading-relaxed whitespace-pre-line">
                    {rev.comment}
                  </p>

                  {confirmDeleteId === rev.id && (
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[#1D3A72]/12 dark:border-[#E6C08A]/15 text-xs">
                      <span className="text-red-700 dark:text-red-400 font-medium">
                        هل تريد حذف هذا التقييم نهائياً؟
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={deletingId === rev.id}
                          onClick={() => void handleDeleteReview(rev)}
                          className="px-3 py-1 bg-red-600 text-white font-semibold rounded-lg hover:bg-red-700 cursor-pointer disabled:opacity-50"
                        >
                          {deletingId === rev.id ? 'جاري الحذف...' : 'تأكيد الحذف'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-2.5 py-1 glass-chip text-zinc-700 dark:text-zinc-200 rounded-lg cursor-pointer"
                        >
                          إلغاء
                        </button>
                      </div>
                    </div>
                  )}
                </motion.article>
              );
            })
          )}
        </div>
      </div>
    </section>
  );
};
