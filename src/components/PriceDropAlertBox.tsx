import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  BellRing,
  Check,
  ChevronDown,
  LogIn,
  Mail,
  Trash2,
  TrendingDown,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatEGP, type Product } from '../types/store';

interface PriceDropAlertBoxProps {
  product: Product;
  compact?: boolean;
}

export const PriceDropAlertBox: React.FC<PriceDropAlertBoxProps> = ({
  product,
  compact = false,
}) => {
  const {
    user,
    signInWithGoogle,
    getPriceAlertForProduct,
    upsertPriceAlert,
    removePriceAlert,
  } = useStore();

  const existingAlert = getPriceAlertForProduct(product.id);
  const [expanded, setExpanded] = useState(false);
  const [editing, setEditing] = useState(false);
  const [email, setEmail] = useState('');
  const [targetPriceInput, setTargetPriceInput] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [removing, setRemoving] = useState(false);

  useEffect(() => {
    setExpanded(false);
    setEditing(false);
  }, [product.id]);

  useEffect(() => {
    if (existingAlert) {
      setEmail(existingAlert.email || user?.email || '');
      setTargetPriceInput(
        existingAlert.targetPrice > 0 ? String(existingAlert.targetPrice) : ''
      );
    } else if (user?.email) {
      setEmail((prev) => prev || user.email || '');
      setTargetPriceInput('');
    }
  }, [existingAlert, user?.email]);

  const priceDroppedLive =
    Boolean(existingAlert) && product.price < (existingAlert?.initialPrice || 0);
  const discountSaved = existingAlert
    ? Math.max(0, existingAlert.initialPrice - product.price)
    : 0;

  const preset10 = Math.max(50, Math.round((product.price * 0.9) / 10) * 10);
  const preset20 = Math.max(50, Math.round((product.price * 0.8) / 10) * 10);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const numericTarget = targetPriceInput.trim() ? Number(targetPriceInput) : 0;
    setSubmitting(true);
    const ok = await upsertPriceAlert({
      product,
      email,
      targetPrice: Number.isFinite(numericTarget) && numericTarget > 0 ? numericTarget : 0,
    });
    setSubmitting(false);
    if (ok) {
      setExpanded(false);
      setEditing(false);
    }
  };

  const handleRemove = async () => {
    if (!existingAlert) return;
    setRemoving(true);
    await removePriceAlert(existingAlert.id);
    setRemoving(false);
    setEditing(false);
    setExpanded(false);
  };

  const showForm = expanded || editing;

  return (
    <div
      className={`rounded-xl border transition-colors ${
        existingAlert
          ? priceDroppedLive || existingAlert.status === 'notified'
            ? 'border-emerald-300/80 dark:border-emerald-700/70 bg-emerald-50/70 dark:bg-emerald-950/30'
            : 'border-[#1D3A72]/25 dark:border-[#E6C08A]/30 bg-[#E5EEF9]/50 dark:bg-[#1A2845]/40'
          : 'border-zinc-200/90 dark:border-zinc-800 bg-white/60 dark:bg-zinc-900/50'
      }`}
    >
      {/* Header / Trigger Row */}
      {!existingAlert ? (
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          className={`w-full flex items-center justify-between gap-3 text-right cursor-pointer ${
            compact ? 'px-3.5 py-2.5' : 'px-4 py-3'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-8 h-8 rounded-lg bg-[#1D3A72]/10 dark:bg-[#E6C08A]/15 text-[#1D3A72] dark:text-[#E6C08A] flex items-center justify-center shrink-0">
              <TrendingDown className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <p className="text-xs font-bold text-[#0F172A] dark:text-zinc-100">
                تنبيه انخفاض السعر
              </p>
              <p className="text-[11px] text-zinc-600 dark:text-zinc-400 truncate">
                أبلغني بالبريد الإلكتروني فور عمل خصم على هذا الحذاء
              </p>
            </div>
          </div>
          <ChevronDown
            className={`w-4 h-4 text-zinc-500 shrink-0 transition-transform ${
              expanded ? 'rotate-180' : ''
            }`}
          />
        </button>
      ) : (
        <div className={compact ? 'p-3 space-y-2' : 'p-4 space-y-2.5'}>
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-start gap-2.5 min-w-0">
              <span
                className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                  priceDroppedLive || existingAlert.status === 'notified'
                    ? 'bg-emerald-600 text-white'
                    : 'bg-[#1D3A72] dark:bg-[#E6C08A] text-white dark:text-[#0B101B]'
                }`}
              >
                {priceDroppedLive || existingAlert.status === 'notified' ? (
                  <Check className="w-4 h-4" />
                ) : (
                  <BellRing className="w-4 h-4" />
                )}
              </span>

              <div className="space-y-0.5 min-w-0">
                <p className="text-xs font-bold text-[#0F172A] dark:text-zinc-100">
                  {priceDroppedLive
                    ? `انخفض السعر الآن! وفّر ${formatEGP(discountSaved)}`
                    : existingAlert.status === 'notified'
                      ? 'تم إشعارك بانخفاض السعر'
                      : 'تنبيه انخفاض السعر مفعّل'}
                </p>
                <p className="text-[11px] text-zinc-600 dark:text-zinc-300 break-all">
                  البريد: <span className="font-mono-num font-medium">{existingAlert.email}</span>
                  {existingAlert.targetPrice > 0 ? (
                    <>
                      {' · '}السعر المستهدف:{' '}
                      <strong className="font-mono-num">{formatEGP(existingAlert.targetPrice)}</strong>
                    </>
                  ) : (
                    ' · عند أي خصم'
                  )}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setEditing((prev) => !prev)}
                className="text-[11px] font-semibold text-[#1D3A72] dark:text-[#E6C08A] hover:underline px-1.5 py-1 cursor-pointer"
              >
                {editing ? 'إغلاق' : existingAlert.status === 'notified' ? 'إعادة التفعيل' : 'تعديل'}
              </button>
              <button
                type="button"
                disabled={removing}
                onClick={() => void handleRemove()}
                aria-label="إلغاء تنبيه السعر"
                title="إلغاء تنبيه السعر"
                className="p-1 text-zinc-400 hover:text-red-600 dark:hover:text-red-400 cursor-pointer disabled:opacity-50"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Expandable Subscription / Edit Form */}
      <AnimatePresence initial={false}>
        {showForm && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div
              className={`border-t border-zinc-200/80 dark:border-zinc-800 space-y-3 ${
                compact ? 'p-3' : 'p-4'
              }`}
            >
              {!user ? (
                <div className="space-y-2.5">
                  <p className="text-xs text-zinc-600 dark:text-zinc-300 leading-relaxed">
                    سجّل الدخول بحساب جوجل لحفظ تنبيه انخفاض السعر وتلقي إشعار بريدي وفوري فور
                    إضافة خصم على هذا المنتج.
                  </p>
                  <button
                    type="button"
                    onClick={() => void signInWithGoogle()}
                    className="w-full py-2.5 px-4 bg-brown-cta text-white dark:text-[#0B101B] text-xs font-semibold rounded-lg inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <LogIn className="w-3.5 h-3.5" />
                    <span>سجّل الدخول بجوجل لتفعيل التنبيه</span>
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-3">
                  <div className="space-y-1">
                    <label
                      htmlFor={`price-alert-email-${product.id}`}
                      className="text-[11px] font-semibold text-zinc-700 dark:text-zinc-300 flex items-center gap-1.5"
                    >
                      <Mail className="w-3 h-3 text-[#1D3A72] dark:text-[#E6C08A]" />
                      <span>البريد الإلكتروني لاستلام التنبيه</span>
                    </label>
                    <input
                      id={`price-alert-email-${product.id}`}
                      type="email"
                      required
                      maxLength={160}
                      dir="ltr"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="name@example.com"
                      className="w-full px-3 py-2 bg-white dark:bg-zinc-950 text-[#0F172A] dark:text-zinc-100 border border-zinc-300 dark:border-zinc-700 rounded-lg text-xs text-right font-mono-num focus:outline-none focus:border-[#1D3A72] dark:focus:border-[#E6C08A]"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <label
                        htmlFor={`price-alert-target-${product.id}`}
                        className="text-[11px] font-semibold text-zinc-700 dark:text-zinc-300"
                      >
                        السعر المستهدف (اختياري)
                      </label>
                      <span className="text-[10px] text-zinc-500 dark:text-zinc-400 font-mono-num">
                        السعر الحالي: {formatEGP(product.price)}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setTargetPriceInput('')}
                        className={`px-2.5 py-1 rounded-md text-[11px] font-medium border transition-colors cursor-pointer ${
                          targetPriceInput === ''
                            ? 'bg-[#1D3A72] text-white dark:bg-[#E6C08A] dark:text-[#0B101B] border-transparent'
                            : 'bg-white dark:bg-zinc-900 border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300'
                        }`}
                      >
                        عند أي خصم
                      </button>
                      {preset10 < product.price && (
                        <button
                          type="button"
                          onClick={() => setTargetPriceInput(String(preset10))}
                          className={`px-2.5 py-1 rounded-md text-[11px] font-mono-num font-medium border transition-colors cursor-pointer ${
                            targetPriceInput === String(preset10)
                              ? 'bg-[#1D3A72] text-white dark:bg-[#E6C08A] dark:text-[#0B101B] border-transparent'
                              : 'bg-white dark:bg-zinc-900 border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300'
                          }`}
                        >
                          -10% ({preset10.toLocaleString('en-US')})
                        </button>
                      )}
                      {preset20 < product.price && (
                        <button
                          type="button"
                          onClick={() => setTargetPriceInput(String(preset20))}
                          className={`px-2.5 py-1 rounded-md text-[11px] font-mono-num font-medium border transition-colors cursor-pointer ${
                            targetPriceInput === String(preset20)
                              ? 'bg-[#1D3A72] text-white dark:bg-[#E6C08A] dark:text-[#0B101B] border-transparent'
                              : 'bg-white dark:bg-zinc-900 border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300'
                          }`}
                        >
                          -20% ({preset20.toLocaleString('en-US')})
                        </button>
                      )}
                    </div>

                    <input
                      id={`price-alert-target-${product.id}`}
                      type="number"
                      min={1}
                      max={Math.max(1, product.price - 1)}
                      dir="ltr"
                      value={targetPriceInput}
                      onChange={(e) => setTargetPriceInput(e.target.value)}
                      placeholder="اتركه فارغاً للتنبيه عند أي انخفاض في السعر"
                      className="w-full px-3 py-2 bg-white dark:bg-zinc-950 text-[#0F172A] dark:text-zinc-100 border border-zinc-300 dark:border-zinc-700 rounded-lg text-xs text-right font-mono-num focus:outline-none focus:border-[#1D3A72] dark:focus:border-[#E6C08A]"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full py-2.5 px-4 bg-brown-cta text-white dark:text-[#0B101B] text-xs font-semibold rounded-lg disabled:opacity-60 inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <BellRing className="w-3.5 h-3.5" />
                    <span>
                      {submitting
                        ? 'جاري تفعيل التنبيه...'
                        : existingAlert
                          ? 'تحديث تنبيه انخفاض السعر'
                          : 'تفعيل التنبيه البريدي'}
                    </span>
                  </button>
                </form>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
