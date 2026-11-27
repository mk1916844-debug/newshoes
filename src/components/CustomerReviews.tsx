import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  AlertCircle,
  BadgeCheck,
  Check,
  Edit3,
  LogIn,
  MessageSquare,
  RotateCcw,
  Ruler,
  Search,
  Star,
  ThumbsUp,
  Trash2,
  UserCheck,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import {
  addProductReview,
  deleteProductReview,
  formatArabicDate,
  getMillis,
  subscribeProductReviews,
} from '../services/storeService';
import {
  ALL_EU_SIZES,
  FIT_FEEDBACK_LABELS,
  RATING_LABELS,
  type Order,
  type Product,
  type Review,
  type ShoeFitFeedback,
} from '../types/store';

export interface CustomerReviewsStats {
  avgRating: number;
  totalReviews: number;
}

interface CustomerReviewsProps {
  product: Product;
  verifiedOrder?: Order;
  onStatsChange?: (stats: CustomerReviewsStats) => void;
}

type ReviewSortOption = 'newest' | 'highest' | 'lowest';

function getInitials(name: string): string {
  const cleaned = (name || '').trim();
  if (!cleaned) return 'ع';
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return cleaned.slice(0, 2).toUpperCase();
}

export const CustomerReviews: React.FC<CustomerReviewsProps> = ({
  product,
  verifiedOrder,
  onStatsChange,
}) => {
  const { user, adminSession, isUsingSeedPreview, signInWithGoogle, showToast } = useStore();

  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [retryKey, setRetryKey] = useState(0);

  // Composer state
  const [rating, setRating] = useState(5);
  const [hoverRating, setHoverRating] = useState<number | null>(null);
  const [title, setTitle] = useState('');
  const [fitFeedback, setFitFeedback] = useState<ShoeFitFeedback>('true_to_size');
  const [triedSize, setTriedSize] = useState('');
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [justSavedMessage, setJustSavedMessage] = useState('');

  // List filter & search state
  const [starFilter, setStarFilter] = useState<number | 'all'>('all');
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<ReviewSortOption>('newest');

  // Inline delete confirmation state
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const composerRef = useRef<HTMLDivElement>(null);
  const commentInputRef = useRef<HTMLTextAreaElement>(null);

  // Real-time Firestore listener on products/{productId}/reviews
  useEffect(() => {
    setLoading(true);
    setLoadError(false);
    const unsub = subscribeProductReviews(
      product.id,
      (list) => {
        setReviews(list);
        setLoading(false);
        setLoadError(false);
      },
      () => {
        setReviews([]);
        setLoading(false);
        setLoadError(true);
      }
    );
    return () => unsub();
  }, [product.id, retryKey]);

  const myExistingReview = useMemo(
    () => (user ? reviews.find((r) => r.userId === user.uid) : undefined),
    [reviews, user]
  );

  const purchasedItem = useMemo(
    () => verifiedOrder?.items.find((item) => item.productId === product.id),
    [verifiedOrder, product.id]
  );

  // Sync composer fields when product changes or user's existing review loads
  useEffect(() => {
    if (myExistingReview) {
      setRating(myExistingReview.rating);
      setTitle(myExistingReview.title || '');
      setFitFeedback(myExistingReview.fitFeedback || 'true_to_size');
      setTriedSize(myExistingReview.purchasedSize || purchasedItem?.size || '');
      setComment(myExistingReview.comment);
    } else {
      setRating(5);
      setTitle('');
      setFitFeedback('true_to_size');
      setTriedSize(purchasedItem?.size || '');
      setComment('');
    }
    setConfirmDeleteId(null);
  }, [myExistingReview, product.id, purchasedItem?.size]);

  useEffect(() => {
    setStarFilter('all');
    setVerifiedOnly(false);
    setSearchQuery('');
    setSortBy('newest');
    setJustSavedMessage('');
  }, [product.id]);

  // Aggregate metrics derived from live Firestore reviews
  const stats = useMemo(() => {
    const starCounts: Record<number, number> = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
    const fitCounts: Record<ShoeFitFeedback, number> = {
      runs_small: 0,
      true_to_size: 0,
      runs_large: 0,
    };

    if (reviews.length > 0) {
      let verifiedCount = 0;
      let recommendedCount = 0;
      let sum = 0;

      for (const r of reviews) {
        const rounded = Math.min(5, Math.max(1, Math.round(r.rating)));
        starCounts[rounded] = (starCounts[rounded] || 0) + 1;
        sum += r.rating;
        if (r.rating >= 4) recommendedCount += 1;
        if (r.verifiedPurchase) verifiedCount += 1;
        if (r.fitFeedback && r.fitFeedback in fitCounts) {
          fitCounts[r.fitFeedback] += 1;
        }
      }

      const fitTotal = fitCounts.runs_small + fitCounts.true_to_size + fitCounts.runs_large;
      return {
        avgRating: Number((sum / reviews.length).toFixed(1)),
        totalReviews: reviews.length,
        verifiedCount,
        recommendPct: Math.round((recommendedCount / reviews.length) * 100),
        starCounts,
        fit: {
          total: fitTotal,
          smallPct: fitTotal > 0 ? Math.round((fitCounts.runs_small / fitTotal) * 100) : 0,
          truePct: fitTotal > 0 ? Math.round((fitCounts.true_to_size / fitTotal) * 100) : 0,
          largePct: fitTotal > 0 ? Math.round((fitCounts.runs_large / fitTotal) * 100) : 0,
        },
      };
    }

    return {
      avgRating: Number(product.ratingAvg || 0),
      totalReviews: Number(product.reviewCount || 0),
      verifiedCount: 0,
      recommendPct: 0,
      starCounts,
      fit: { total: 0, smallPct: 0, truePct: 0, largePct: 0 },
    };
  }, [reviews, product.ratingAvg, product.reviewCount]);

  useEffect(() => {
    onStatsChange?.({
      avgRating: stats.avgRating,
      totalReviews: stats.totalReviews,
    });
  }, [stats.avgRating, stats.totalReviews, onStatsChange]);

  const filteredReviews = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = reviews.filter((r) => {
      if (starFilter !== 'all' && Math.round(r.rating) !== starFilter) return false;
      if (verifiedOnly && !r.verifiedPurchase) return false;
      if (q) {
        const haystack = `${r.userName} ${r.title || ''} ${r.comment}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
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
  }, [reviews, starFilter, verifiedOnly, searchQuery, sortBy]);

  const focusComposer = () => {
    composerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    window.setTimeout(() => {
      commentInputRef.current?.focus();
    }, 360);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setJustSavedMessage('');

    if (!user) {
      await signInWithGoogle();
      return;
    }
    if (isUsingSeedPreview) {
      showToast('يجب حفظ المنتجات في قاعدة بيانات Firebase أولاً لتفعيل التقييمات.', 'info');
      return;
    }

    const cleanComment = comment.trim().slice(0, 500);
    if (cleanComment.length < 2) {
      showToast('يرجى كتابة تعليق لا يقل عن حرفين.', 'info');
      commentInputRef.current?.focus();
      return;
    }

    setSubmitting(true);
    try {
      await addProductReview(
        product.id,
        verifiedOrder?.id || null,
        user.uid,
        (user.displayName || 'عميل New Shoes').slice(0, 100),
        rating,
        cleanComment,
        {
          title: title.trim().slice(0, 100),
          fitFeedback,
          purchasedSize: (purchasedItem?.size || triedSize).trim().slice(0, 10),
        }
      );

      const confirmation = myExistingReview
        ? 'تم تحديث تقييمك وحفظه في قاعدة البيانات بنجاح.'
        : verifiedOrder
          ? 'شكراً لك! تم نشر تقييمك الموثّق وحفظه بنجاح.'
          : 'شكراً لك! تم نشر تقييمك وحفظه في قاعدة البيانات بنجاح.';

      setJustSavedMessage(confirmation);
      showToast(confirmation);
    } catch {
      showToast('تعذر حفظ التقييم حالياً. تأكد من اتصالك بالإنترنت وحاول مرة أخرى.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (review: Review) => {
    setDeletingId(review.id);
    try {
      await deleteProductReview(product.id, review.id);
      setConfirmDeleteId(null);
      setJustSavedMessage('');
      showToast('تم حذف التقييم وتحديث متوسط النجوم بنجاح', 'info');
    } catch {
      showToast('تعذر حذف التقييم حالياً. حاول مرة أخرى.', 'error');
    } finally {
      setDeletingId(null);
    }
  };

  const activeStar = hoverRating ?? rating;
  const hasActiveFilters = starFilter !== 'all' || verifiedOnly || searchQuery.trim().length > 0;

  return (
    <section
      id="reviews-section"
      aria-labelledby="customer-reviews-heading"
      className="border-t border-[#1D3A72]/15 dark:border-[#E6C08A]/20 pt-12 space-y-8"
    >
      {/* Editorial Section Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <h2
            id="customer-reviews-heading"
            className="font-display text-xl sm:text-2xl font-extrabold text-[#0F172A] dark:text-zinc-50 text-balance"
          >
            تقييمات وآراء العملاء
          </h2>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            تجارب حقيقية لعملاء {product.name} حول جودة الخامة، الراحة اليومية، ودقة المقاس.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs text-zinc-600 dark:text-zinc-400 font-mono-num">
          <span>{stats.totalReviews} تقييم</span>
          {stats.verifiedCount > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-medium">
                <BadgeCheck className="w-3.5 h-3.5" />
                <span>{stats.verifiedCount} مشتري موثّق</span>
              </span>
            </>
          )}
          {stats.totalReviews > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 text-[#1D3A72] dark:text-[#E6C08A] font-medium">
                <ThumbsUp className="w-3.5 h-3.5" />
                <span>{stats.recommendPct}% يوصون به</span>
              </span>
            </>
          )}
        </div>
      </div>

      {/* Main Split Layout: Rating Summary + Composer | Live Customer Reviews Feed */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Right Column (Start in RTL): Summary Card + Add/Edit Review Form */}
        <div className="lg:col-span-5 space-y-6">
          {/* Aggregate Score, Star Breakdown & Sizing Fit Meter */}
          <div className="glass-card rounded-2xl p-6 space-y-5">
            <div className="flex items-center gap-5">
              <div className="text-center shrink-0 min-w-[90px] pl-4 border-l border-zinc-200/80 dark:border-zinc-800">
                <p className="font-mono-num text-4xl font-extrabold text-[#0F172A] dark:text-white leading-none">
                  {stats.totalReviews > 0 ? stats.avgRating.toFixed(1) : '—'}
                </p>
                <div
                  className="flex items-center justify-center gap-0.5 mt-2"
                  aria-label={`متوسط التقييم ${stats.avgRating} من 5`}
                >
                  {[1, 2, 3, 4, 5].map((s) => (
                    <Star
                      key={s}
                      className={`w-3.5 h-3.5 ${
                        s <= Math.round(stats.avgRating)
                          ? 'fill-amber-400 text-amber-400'
                          : 'text-zinc-300 dark:text-zinc-700'
                      }`}
                    />
                  ))}
                </div>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1.5 font-mono-num">
                  من 5 ({stats.totalReviews})
                </p>
              </div>

              <div className="flex-1 space-y-1.5">
                {[5, 4, 3, 2, 1].map((star) => {
                  const count = stats.starCounts[star] || 0;
                  const pct = reviews.length > 0 ? Math.round((count / reviews.length) * 100) : 0;
                  const isActive = starFilter === star;
                  return (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setStarFilter(isActive ? 'all' : star)}
                      title={`تصفية التقييمات ذات ${star} نجوم`}
                      className={`w-full flex items-center gap-2.5 text-xs font-mono-num rounded-lg px-2 py-1 transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-amber-100/80 dark:bg-amber-950/50 text-[#0F172A] dark:text-amber-300'
                          : 'hover:bg-zinc-100/80 dark:hover:bg-zinc-800/60'
                      }`}
                    >
                      <span className="w-7 text-right text-zinc-700 dark:text-zinc-300 shrink-0 whitespace-nowrap">
                        {star} ★
                      </span>
                      <div className="flex-1 h-2 bg-zinc-200/80 dark:bg-zinc-800 rounded-full overflow-hidden">
                        <div
                          style={{ width: `${pct}%` }}
                          className="h-full bg-amber-400 rounded-full transition-all duration-300"
                        />
                      </div>
                      <span className="w-8 text-left text-zinc-500 dark:text-zinc-400 shrink-0">
                        {count}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Customer Fit Consensus */}
            {stats.fit.total > 0 && (
              <div className="pt-4 border-t border-zinc-200/70 dark:border-zinc-800 space-y-2.5">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-[#0F172A] dark:text-zinc-100">
                    <Ruler className="w-3.5 h-3.5 text-[#1D3A72] dark:text-[#E6C08A]" />
                    <span>توافق المقاس حسب آراء العملاء</span>
                  </span>
                  <span className="font-mono-num text-zinc-600 dark:text-zinc-400">
                    {stats.fit.truePct}% مضبوط
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2.5 text-[11px]">
                  <div className="space-y-1">
                    <div className="flex justify-between text-zinc-500 dark:text-zinc-400">
                      <span>أصغر</span>
                      <span className="font-mono-num">{stats.fit.smallPct}%</span>
                    </div>
                    <div className="h-1.5 bg-zinc-200/80 dark:bg-zinc-800 rounded-full overflow-hidden">
                      <div
                        style={{ width: `${stats.fit.smallPct}%` }}
                        className="h-full bg-zinc-400 dark:bg-zinc-500 rounded-full"
                      />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <div className="flex justify-between text-[#0F172A] dark:text-zinc-100 font-semibold">
                      <span>مضبوط</span>
                      <span className="font-mono-num">{stats.fit.truePct}%</span>
                    </div>
                    <div className="h-1.5 bg-zinc-200/80 dark:bg-zinc-800 rounded-full overflow-hidden">
                      <div
                        style={{ width: `${stats.fit.truePct}%` }}
                        className="h-full bg-[#1D3A72] dark:bg-[#E6C08A] rounded-full"
                      />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <div className="flex justify-between text-zinc-500 dark:text-zinc-400">
                      <span>أكبر</span>
                      <span className="font-mono-num">{stats.fit.largePct}%</span>
                    </div>
                    <div className="h-1.5 bg-zinc-200/80 dark:bg-zinc-800 rounded-full overflow-hidden">
                      <div
                        style={{ width: `${stats.fit.largePct}%` }}
                        className="h-full bg-zinc-400 dark:bg-zinc-500 rounded-full"
                      />
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Interactive Review Composer Card */}
          <div ref={composerRef} className="glass-card rounded-2xl p-6 space-y-4">
            <div className="space-y-1">
              <h3 className="font-display text-base font-bold text-[#0F172A] dark:text-zinc-100">
                {myExistingReview ? 'تعديل تقييمك السابق' : 'أضف تقييمك لهذا المنتج'}
              </h3>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                يُحفظ تقييمك مباشرة في المتجر ويُحدّث متوسط النجوم فوراً.
              </p>
            </div>

            {!user ? (
              <div className="space-y-3.5 pt-1">
                <p className="text-xs text-zinc-600 dark:text-zinc-300 leading-relaxed">
                  سجّل الدخول بحساب Google لإضافة تقييمك بالنجوم ومشاركة رأيك في الخامة والمقاس،
                  ويحصل المشترون عبر الموقع تلقائياً على علامة «مشتري موثّق».
                </p>
                <motion.button
                  type="button"
                  whileHover={{ scale: 1.01, y: -1 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={() => void signInWithGoogle()}
                  className="btn-shine w-full py-2.5 px-4 bg-brown-cta text-white dark:text-[#0B101B] text-xs sm:text-sm font-semibold rounded-xl inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
                >
                  <LogIn className="w-4 h-4" />
                  <span>تسجيل الدخول بحساب جوجل لإضافة تقييم</span>
                </motion.button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                {/* Identity / Verified Buyer Strip */}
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
                  <div className="flex items-start gap-2.5 text-xs text-zinc-600 dark:text-zinc-300 bg-zinc-50/80 dark:bg-zinc-900/60 border border-zinc-200/80 dark:border-zinc-800 rounded-xl px-3.5 py-2.5 leading-relaxed">
                    <UserCheck className="w-4 h-4 text-[#1D3A72] dark:text-[#E6C08A] shrink-0 mt-0.5" />
                    <span>
                      النشر باسم{' '}
                      <strong className="text-[#0F172A] dark:text-zinc-100">
                        {user.displayName || 'عميل New Shoes'}
                      </strong>
                    </span>
                  </div>
                )}

                {/* Star Rating Selector */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                      تقييمك بالنجوم *
                    </label>
                    <span className="text-xs font-semibold text-amber-600 dark:text-amber-400 font-mono-num">
                      {activeStar}/5 · {RATING_LABELS[activeStar]}
                    </span>
                  </div>
                  <div
                    className="flex items-center gap-1"
                    role="radiogroup"
                    aria-label="اختر عدد النجوم"
                    onMouseLeave={() => setHoverRating(null)}
                  >
                    {[1, 2, 3, 4, 5].map((star) => (
                      <motion.button
                        key={star}
                        type="button"
                        role="radio"
                        aria-checked={rating === star}
                        aria-label={`تقييم ${star} من 5 (${RATING_LABELS[star]})`}
                        whileHover={{ scale: 1.14 }}
                        whileTap={{ scale: 0.9 }}
                        transition={{ type: 'spring', stiffness: 450, damping: 22 }}
                        onMouseEnter={() => setHoverRating(star)}
                        onClick={() => setRating(star)}
                        className="p-1.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D3A72] dark:focus-visible:ring-[#E6C08A] cursor-pointer"
                      >
                        <Star
                          className={`w-7 h-7 transition-colors ${
                            star <= activeStar
                              ? 'fill-amber-400 text-amber-400'
                              : 'text-zinc-300 dark:text-zinc-600'
                          }`}
                        />
                      </motion.button>
                    ))}
                  </div>
                </div>

                {/* Fit Feedback + Optional Tried Size (for new reviews) */}
                <div className="space-y-2">
                  <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block">
                    انطباعك عن المقاس
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {(['runs_small', 'true_to_size', 'runs_large'] as ShoeFitFeedback[]).map(
                      (fit) => {
                        const active = fitFeedback === fit;
                        return (
                          <button
                            key={fit}
                            type="button"
                            onClick={() => setFitFeedback(fit)}
                            className={`py-2 px-2 text-xs font-medium rounded-xl border transition-colors whitespace-nowrap cursor-pointer ${
                              active
                                ? 'border-[#1D3A72] dark:border-[#E6C08A] bg-brown-cta text-white dark:text-[#0B101B]'
                                : 'bg-white dark:bg-zinc-900 border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200 hover:border-[#1D3A72] dark:hover:border-[#E6C08A]'
                            }`}
                          >
                            {fit === 'runs_small'
                              ? 'أصغر قليلاً'
                              : fit === 'true_to_size'
                                ? 'مضبوط تماماً'
                                : 'أكبر قليلاً'}
                          </button>
                        );
                      }
                    )}
                  </div>
                </div>

                {!myExistingReview && !purchasedItem?.size && (
                  <div className="space-y-1.5">
                    <label
                      htmlFor="review-tried-size"
                      className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block"
                    >
                      المقاس الذي جربته (اختياري)
                    </label>
                    <select
                      id="review-tried-size"
                      value={triedSize}
                      onChange={(e) => setTriedSize(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-white dark:bg-zinc-950 text-[#0F172A] dark:text-zinc-100 border border-zinc-300 dark:border-zinc-700 rounded-xl text-sm font-mono-num focus:outline-none focus:border-[#1D3A72] dark:focus:border-[#E6C08A]"
                    >
                      <option value="">غير محدد</option>
                      {ALL_EU_SIZES.map((sz) => (
                        <option key={sz} value={sz}>
                          مقاس EU {sz}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {/* Short Review Title */}
                <div className="space-y-1.5">
                  <label
                    htmlFor="review-title"
                    className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block"
                  >
                    عنوان مختصر لرأيك (اختياري)
                  </label>
                  <input
                    id="review-title"
                    type="text"
                    maxLength={100}
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="مثال: خامة ممتازة ومريح جداً طوال اليوم"
                    className="w-full px-3.5 py-2.5 bg-white dark:bg-zinc-950 text-[#0F172A] dark:text-zinc-100 border border-zinc-300 dark:border-zinc-700 rounded-xl text-sm placeholder:text-zinc-400 focus:outline-none focus:border-[#1D3A72] dark:focus:border-[#E6C08A]"
                  />
                </div>

                {/* Comment Textarea */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor="review-comment"
                      className="text-xs font-semibold text-zinc-700 dark:text-zinc-300"
                    >
                      تفاصيل تجربتك *
                    </label>
                    <span className="text-[11px] font-mono-num text-zinc-500 dark:text-zinc-400">
                      {comment.length}/500
                    </span>
                  </div>
                  <textarea
                    ref={commentInputRef}
                    id="review-comment"
                    rows={3}
                    maxLength={500}
                    required
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    placeholder="اكتب رأيك بصراحة حول جودة الجلد أو القماش، راحة النعل، وثبات المقاس..."
                    className="w-full p-3.5 bg-white dark:bg-zinc-950 text-[#0F172A] dark:text-zinc-100 border border-zinc-300 dark:border-zinc-700 rounded-xl text-sm placeholder:text-zinc-400 focus:outline-none focus:border-[#1D3A72] dark:focus:border-[#E6C08A]"
                  />
                </div>

                {justSavedMessage && (
                  <div className="flex items-center gap-2 text-xs font-medium text-emerald-700 dark:text-emerald-400 bg-emerald-50/80 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 rounded-xl px-3.5 py-2.5">
                    <Check className="w-4 h-4 shrink-0" />
                    <span>{justSavedMessage}</span>
                  </div>
                )}

                <motion.button
                  type="submit"
                  disabled={submitting}
                  whileHover={{ scale: 1.01, y: -1 }}
                  whileTap={{ scale: 0.98 }}
                  className="btn-shine w-full py-2.5 px-5 bg-brown-cta text-white dark:text-[#0B101B] text-sm font-semibold rounded-xl disabled:opacity-50 transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
                >
                  <Check className="w-4 h-4" />
                  <span>
                    {submitting
                      ? 'جاري الحفظ في Firebase...'
                      : myExistingReview
                        ? 'حفظ تعديلات التقييم'
                        : verifiedOrder
                          ? 'نشر التقييم الموثّق'
                          : 'نشر التقييم الآن'}
                  </span>
                </motion.button>
              </form>
            )}
          </div>
        </div>

        {/* Left Column (End in RTL): Filter/Search Toolbar & Customer Opinions List */}
        <div className="lg:col-span-7 space-y-4">
          {reviews.length > 0 && (
            <div className="glass-card rounded-2xl p-4 space-y-3">
              {/* Filter Tabs + Sort */}
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setStarFilter('all');
                      setVerifiedOnly(false);
                    }}
                    className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      starFilter === 'all' && !verifiedOnly
                        ? 'bg-brown-cta text-white dark:text-[#0B101B]'
                        : 'text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                    }`}
                  >
                    الكل ({reviews.length})
                  </button>

                  {stats.verifiedCount > 0 && (
                    <button
                      type="button"
                      onClick={() => setVerifiedOnly((prev) => !prev)}
                      className={`inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        verifiedOnly
                          ? 'bg-emerald-600 text-white'
                          : 'text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40'
                      }`}
                    >
                      <BadgeCheck className="w-3.5 h-3.5" />
                      <span>موثّق ({stats.verifiedCount})</span>
                    </button>
                  )}

                  {[5, 4, 3, 2, 1].map((s) => {
                    const count = stats.starCounts[s] || 0;
                    if (count === 0) return null;
                    const active = starFilter === s;
                    return (
                      <button
                        key={s}
                        type="button"
                        onClick={() => setStarFilter(active ? 'all' : s)}
                        className={`px-2.5 py-1.5 text-xs font-mono-num font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          active
                            ? 'bg-amber-500 text-white'
                            : 'text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                        }`}
                      >
                        {s}★ ({count})
                      </button>
                    );
                  })}
                </div>

                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as ReviewSortOption)}
                  aria-label="ترتيب التقييمات"
                  className="bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-lg px-3 py-1.5 text-xs font-medium text-[#0F172A] dark:text-zinc-100 focus:outline-none focus:border-[#1D3A72] cursor-pointer"
                >
                  <option value="newest">الأحدث أولاً</option>
                  <option value="highest">الأعلى تقييماً</option>
                  <option value="lowest">الأقل تقييماً</option>
                </select>
              </div>

              {/* Quick Search inside Reviews when there are multiple reviews */}
              {reviews.length >= 2 && (
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-zinc-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="ابحث داخل آراء العملاء (مثلاً: المقاس، الخامة، مريح)..."
                    className="w-full pr-9 pl-3 py-2 bg-white dark:bg-zinc-950 text-[#0F172A] dark:text-zinc-100 border border-zinc-200 dark:border-zinc-800 rounded-xl text-xs placeholder:text-zinc-400 focus:outline-none focus:border-[#1D3A72] dark:focus:border-[#E6C08A]"
                  />
                </div>
              )}
            </div>
          )}

          {/* Loading State */}
          {loading ? (
            <div className="space-y-3" aria-busy="true" aria-label="جاري تحميل التقييمات">
              {[1, 2].map((skeleton) => (
                <div
                  key={skeleton}
                  className="glass-card rounded-2xl p-5 space-y-3 animate-pulse"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-full bg-zinc-200 dark:bg-zinc-800" />
                      <div className="space-y-1.5">
                        <div className="h-3.5 w-28 bg-zinc-200 dark:bg-zinc-800 rounded" />
                        <div className="h-2.5 w-20 bg-zinc-200 dark:bg-zinc-800 rounded" />
                      </div>
                    </div>
                    <div className="h-3.5 w-20 bg-zinc-200 dark:bg-zinc-800 rounded" />
                  </div>
                  <div className="h-3.5 w-3/4 bg-zinc-200 dark:bg-zinc-800 rounded" />
                  <div className="h-3.5 w-1/2 bg-zinc-200 dark:bg-zinc-800 rounded" />
                </div>
              ))}
            </div>
          ) : loadError ? (
            /* Error State */
            <div className="glass-card rounded-2xl p-8 text-center space-y-3">
              <AlertCircle className="w-7 h-7 text-amber-600 dark:text-amber-400 mx-auto" />
              <p className="text-sm font-semibold text-[#0F172A] dark:text-zinc-100">
                تعذر تحميل تقييمات هذا المنتج مؤقتاً
              </p>
              <button
                type="button"
                onClick={() => setRetryKey((k) => k + 1)}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#1D3A72] dark:text-[#E6C08A] glass-chip rounded-lg cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>إعادة المحاولة</span>
              </button>
            </div>
          ) : reviews.length === 0 ? (
            /* Empty State */
            <div className="glass-card rounded-2xl p-10 text-center space-y-3">
              <MessageSquare className="w-8 h-8 text-zinc-400 dark:text-zinc-500 mx-auto" />
              <div className="space-y-1">
                <p className="font-display text-base font-bold text-[#0F172A] dark:text-zinc-100">
                  لا توجد تقييمات لهذا الحذاء بعد
                </p>
                <p className="text-xs text-zinc-600 dark:text-zinc-400 max-w-md mx-auto leading-relaxed">
                  كن أول من يقيّم «{product.name}» ويشارك تجربته حول الجودة والمقاس لمساعدة باقي
                  المتسوقين.
                </p>
              </div>
              <button
                type="button"
                onClick={focusComposer}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#1D3A72] dark:text-[#E6C08A] hover:underline cursor-pointer"
              >
                <span>اكتب أول تقييم الآن</span>
              </button>
            </div>
          ) : filteredReviews.length === 0 ? (
            /* Empty Filtered State */
            <div className="glass-card rounded-2xl p-8 text-center space-y-2.5">
              <p className="text-sm text-zinc-600 dark:text-zinc-400">
                لا توجد تقييمات مطابقة للفلاتر أو كلمة البحث الحالية.
              </p>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={() => {
                    setStarFilter('all');
                    setVerifiedOnly(false);
                    setSearchQuery('');
                  }}
                  className="text-xs font-semibold text-[#1D3A72] dark:text-[#E6C08A] hover:underline cursor-pointer"
                >
                  إعادة ضبط الفلاتر وعرض كل التقييمات
                </button>
              )}
            </div>
          ) : (
            /* Customer Review Cards */
            <div className="space-y-3.5">
              {filteredReviews.map((rev) => {
                const isMine = Boolean(user && rev.userId === user.uid);
                const canDelete = Boolean(
                  user && (rev.userId === user.uid || adminSession.authenticated)
                );

                return (
                  <motion.article
                    key={rev.id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.2 }}
                    className="glass-card rounded-2xl p-5 space-y-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="flex items-start gap-3">
                        <div
                          aria-hidden="true"
                          className="w-9 h-9 rounded-full bg-zinc-100 dark:bg-zinc-800 border border-zinc-200/80 dark:border-zinc-700 text-[#0F172A] dark:text-zinc-100 text-xs font-bold flex items-center justify-center shrink-0"
                        >
                          {getInitials(rev.userName)}
                        </div>

                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm">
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
                                <span className="text-zinc-300 dark:text-zinc-700" aria-hidden="true">
                                  ·
                                </span>
                                <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                                  <BadgeCheck className="w-3.5 h-3.5" />
                                  <span>مشتري موثّق</span>
                                </span>
                              </>
                            )}
                            <span className="text-zinc-300 dark:text-zinc-700" aria-hidden="true">
                              ·
                            </span>
                            <span className="text-xs text-zinc-500 dark:text-zinc-400">
                              {formatArabicDate(rev.createdAt)}
                            </span>
                          </div>

                          {(rev.purchasedSize || rev.fitFeedback) && (
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-zinc-600 dark:text-zinc-400">
                              {rev.purchasedSize && (
                                <span>
                                  المقاس:{' '}
                                  <strong className="font-mono-num text-[#0F172A] dark:text-zinc-200">
                                    EU {rev.purchasedSize}
                                  </strong>
                                </span>
                              )}
                              {rev.purchasedSize && rev.fitFeedback && (
                                <span aria-hidden="true">·</span>
                              )}
                              {rev.fitFeedback && (
                                <span>{FIT_FEEDBACK_LABELS[rev.fitFeedback]}</span>
                              )}
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Star Score & Owner/Admin Controls */}
                      <div className="flex items-center gap-2 shrink-0">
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

                        {isMine && (
                          <button
                            type="button"
                            onClick={focusComposer}
                            aria-label="تعديل تقييمك"
                            title="تعديل تقييمك"
                            className="p-1.5 text-zinc-500 hover:text-[#1D3A72] dark:hover:text-[#E6C08A] transition-colors cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                        )}

                        {canDelete && (
                          <button
                            type="button"
                            onClick={() =>
                              setConfirmDeleteId(confirmDeleteId === rev.id ? null : rev.id)
                            }
                            aria-label="حذف التقييم"
                            title="حذف التقييم"
                            className="p-1.5 text-zinc-500 hover:text-red-600 dark:hover:text-red-400 transition-colors cursor-pointer"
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
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-zinc-200/80 dark:border-zinc-800 text-xs">
                        <span className="text-red-700 dark:text-red-400 font-medium">
                          هل تريد حذف هذا التقييم نهائياً؟
                        </span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            disabled={deletingId === rev.id}
                            onClick={() => void handleDelete(rev)}
                            className="px-3 py-1.5 bg-red-600 text-white font-semibold rounded-lg hover:bg-red-700 cursor-pointer disabled:opacity-50 whitespace-nowrap"
                          >
                            {deletingId === rev.id ? 'جاري الحذف...' : 'تأكيد الحذف'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-3 py-1.5 glass-chip text-zinc-700 dark:text-zinc-200 rounded-lg cursor-pointer whitespace-nowrap"
                          >
                            إلغاء
                          </button>
                        </div>
                      </div>
                    )}
                  </motion.article>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
