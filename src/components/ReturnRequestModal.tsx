import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { RotateCcw, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { createReturnRequest } from '../services/storeService';
import {
  ALL_EU_SIZES,
  formatEGP,
  REFUND_METHOD_LABELS,
  RETURN_REASONS,
  type Order,
  type RefundMethod,
  type ReturnRequestType,
} from '../types/store';

interface ReturnRequestModalProps {
  order: Order | null;
  onClose: () => void;
  onCreated: () => void;
}

export const ReturnRequestModal: React.FC<ReturnRequestModalProps> = ({
  order,
  onClose,
  onCreated,
}) => {
  const { user, settings, showToast } = useStore();

  const allowExchange = settings.exchangesEnabled !== false;
  const allowRefund = settings.refundsEnabled !== false;
  const returnShippingFee = Number(settings.returnShippingFee ?? 0);
  const returnWindowDays = Number(settings.returnWindowDays ?? 14);

  const [requestType, setRequestType] = useState<ReturnRequestType>(
    allowExchange ? 'exchange' : 'refund'
  );
  const [selectedIndices, setSelectedIndices] = useState<number[]>([]);
  const [reason, setReason] = useState<string>(RETURN_REASONS[0]);
  const [requestedSize, setRequestedSize] = useState<string>('42');
  const [refundMethod, setRefundMethod] = useState<RefundMethod>('vodafone_cash');
  const [refundAccount, setRefundAccount] = useState<string>('');
  const [customerNotes, setCustomerNotes] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!order) return;
    setRequestType(allowExchange ? 'exchange' : 'refund');
    setSelectedIndices(order.items.map((_, idx) => idx));
    setReason(RETURN_REASONS[0]);
    setRequestedSize(order.items[0]?.size || '42');
    setRefundMethod(
      order.paymentMethod === 'instapay'
        ? 'instapay'
        : order.paymentMethod === 'vodafone_cash'
          ? 'vodafone_cash'
          : 'vodafone_cash'
    );
    setRefundAccount(order.phone || '');
    setCustomerNotes('');
  }, [order, allowExchange]);

  const selectedItems = useMemo(() => {
    if (!order) return [];
    return order.items.filter((_, idx) => selectedIndices.includes(idx));
  }, [order, selectedIndices]);

  const itemsValue = useMemo(
    () => selectedItems.reduce((sum, item) => sum + item.price * item.quantity, 0),
    [selectedItems]
  );

  const estimatedRefund =
    requestType === 'refund' ? Math.max(0, itemsValue - returnShippingFee) : 0;

  const toggleItemIndex = (idx: number) => {
    setSelectedIndices((prev) =>
      prev.includes(idx) ? prev.filter((i) => i !== idx) : [...prev, idx]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!order || !user) return;
    if (selectedItems.length === 0) {
      showToast('يرجى اختيار منتج واحد على الأقل للاسترجاع أو الاستبدال', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const returnNumber = `RET-${Date.now().toString().slice(-6)}`;
      await createReturnRequest({
        returnNumber,
        orderId: order.id,
        orderNumber: order.orderNumber,
        userId: user.uid,
        customerName: order.customerName,
        phone: order.phone,
        requestType,
        reason,
        customerNotes: customerNotes.trim(),
        items: selectedItems,
        requestedSize: requestType === 'exchange' ? requestedSize : '',
        refundMethod: requestType === 'refund' ? refundMethod : 'none',
        refundAccount: requestType === 'refund' ? refundAccount.trim() : '',
        refundAmount: estimatedRefund,
        status: 'pending',
        adminNotes: '',
        stockRestored: false,
      });
      showToast(`تم إرسال طلب المرتجع رقم ${returnNumber} بنجاح`);
      onCreated();
      onClose();
    } catch {
      showToast('تعذر إرسال طلب المرتجع حالياً. يرجى المحاولة مرة أخرى.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const inputClass =
    'w-full px-3.5 py-2.5 glass-chip text-[#0F172A] dark:text-zinc-100 rounded-xl text-sm focus:outline-none focus:border-[#1D3A72] dark:focus:border-[#E6C08A]';

  return (
    <AnimatePresence>
      {order && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.22 }}
          className="fixed inset-0 z-50 bg-[#140B06]/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto perspective-stage"
          role="dialog"
          aria-modal="true"
          aria-labelledby="return-modal-title"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.92, y: 24, rotateX: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0, rotateX: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 12, rotateX: -8 }}
            transition={{ type: 'spring', stiffness: 320, damping: 26 }}
            onClick={(e) => e.stopPropagation()}
            className="glass-modal rounded-2xl w-full max-w-xl max-h-[90vh] overflow-y-auto p-6 space-y-5 shadow-2xl my-auto"
          >
            <div className="flex items-start justify-between gap-4 border-b border-[#1D3A72]/15 dark:border-[#E6C08A]/15 pb-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <RotateCcw className="w-5 h-5 text-[#1D3A72] dark:text-[#E6C08A]" />
                  <h2
                    id="return-modal-title"
                    className="font-display text-lg font-bold text-[#0F172A] dark:text-zinc-100"
                  >
                    طلب استرجاع أو استبدال
                  </h2>
                </div>
                <p className="text-xs text-zinc-600 dark:text-zinc-400 font-mono-num">
                  الطلب #{order.orderNumber} · نافذة الاسترجاع: {returnWindowDays} يوماً
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="إغلاق"
                className="p-1.5 text-zinc-600 hover:text-[#0F172A] dark:text-zinc-400 dark:hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {settings.returnPolicyText && (
              <div className="p-3.5 rounded-lg bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed space-y-1">
                <p>{settings.returnPolicyText}</p>
                <p className="font-medium text-[#0F172A] dark:text-zinc-200">
                  رسوم شحن المرتجع:{' '}
                  <span className="font-mono-num">
                    {returnShippingFee > 0 ? formatEGP(returnShippingFee) : 'مجانية'}
                  </span>
                </p>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-5">
              {/* Request Type */}
              <div className="space-y-2">
                <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block">
                  نوع الطلب *
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {allowExchange && (
                    <button
                      type="button"
                      onClick={() => setRequestType('exchange')}
                      className={`p-3 rounded-lg border text-right transition-colors cursor-pointer ${
                        requestType === 'exchange'
                          ? 'border-[#1D3A72] bg-blue-50/60 dark:bg-blue-950/30 text-[#0F172A] dark:text-zinc-100'
                          : 'border-zinc-300 dark:border-zinc-700 text-zinc-600 dark:text-zinc-400 hover:border-zinc-400'
                      }`}
                    >
                      <span className="block text-sm font-bold">استبدال مقاس / موديل</span>
                      <span className="block text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">
                        تغيير المقاس أو تبديل القطعة بسهولة
                      </span>
                    </button>
                  )}

                  {allowRefund && (
                    <button
                      type="button"
                      onClick={() => setRequestType('refund')}
                      className={`p-3 rounded-lg border text-right transition-colors cursor-pointer ${
                        requestType === 'refund'
                          ? 'border-[#1D3A72] bg-blue-50/60 dark:bg-blue-950/30 text-[#0F172A] dark:text-zinc-100'
                          : 'border-zinc-300 dark:border-zinc-700 text-zinc-600 dark:text-zinc-400 hover:border-zinc-400'
                      }`}
                    >
                      <span className="block text-sm font-bold">استرجاع واسترداد المبلغ</span>
                      <span className="block text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">
                        استرجاع القطعة واسترداد القيمة
                      </span>
                    </button>
                  )}
                </div>
              </div>

              {/* Select Order Items */}
              <div className="space-y-2">
                <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block">
                  اختر القطع المطلوب استرجاعها أو استبدالها *
                </label>
                <div className="divide-y divide-zinc-200 dark:divide-zinc-800 border border-zinc-200 dark:border-zinc-800 rounded-lg overflow-hidden">
                  {order.items.map((item, idx) => {
                    const checked = selectedIndices.includes(idx);
                    return (
                      <label
                        key={`${item.productId}-${item.size}-${idx}`}
                        className="flex items-center justify-between gap-3 p-3 bg-white dark:bg-zinc-950 hover:bg-zinc-50 dark:hover:bg-zinc-900 cursor-pointer"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleItemIndex(idx)}
                            className="w-4 h-4 accent-[#1D3A72]"
                          />
                          <div className="min-w-0">
                            <span className="text-sm font-medium text-[#0F172A] dark:text-zinc-100 block truncate">
                              {item.name}
                            </span>
                            <span className="text-xs text-zinc-500 dark:text-zinc-400">
                              مقاس <span className="font-mono-num">{item.size}</span> · {item.color} ×{' '}
                              <span className="font-mono-num">{item.quantity}</span>
                            </span>
                          </div>
                        </div>
                        <span className="font-mono-num text-xs font-semibold text-zinc-700 dark:text-zinc-300 shrink-0">
                          {formatEGP(item.price * item.quantity)}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>

              {/* Conditional Exchange Size vs Refund Method */}
              {requestType === 'exchange' ? (
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block">
                    المقاس البديل المطلوب (EU)
                  </label>
                  <select
                    value={requestedSize}
                    onChange={(e) => setRequestedSize(e.target.value)}
                    className={`${inputClass} font-mono-num`}
                  >
                    {ALL_EU_SIZES.map((sz) => (
                      <option key={sz} value={sz}>
                        مقاس {sz}
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block">
                      طريقة استرداد المبلغ *
                    </label>
                    <select
                      value={refundMethod}
                      onChange={(e) => setRefundMethod(e.target.value as RefundMethod)}
                      className={inputClass}
                    >
                      {(['vodafone_cash', 'instapay', 'store_credit', 'cash'] as RefundMethod[]).map(
                        (m) => (
                          <option key={m} value={m}>
                            {REFUND_METHOD_LABELS[m]}
                          </option>
                        )
                      )}
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block">
                      رقم المحفظة / حساب إنستاباي
                    </label>
                    <input
                      type="text"
                      maxLength={100}
                      dir="ltr"
                      value={refundAccount}
                      onChange={(e) => setRefundAccount(e.target.value)}
                      placeholder="01xxxxxxxxx"
                      className={`${inputClass} text-right font-mono-num`}
                    />
                  </div>
                </div>
              )}

              {/* Reason & Notes */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block">
                  سبب الاسترجاع أو الاستبدال *
                </label>
                <select
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  className={inputClass}
                >
                  {RETURN_REASONS.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block">
                  ملاحظات إضافية (اختياري)
                </label>
                <textarea
                  rows={2}
                  maxLength={500}
                  value={customerNotes}
                  onChange={(e) => setCustomerNotes(e.target.value)}
                  placeholder="أضف أي تفاصيل تساعدنا في سرعة تنفيذ طلبك..."
                  className={inputClass}
                />
              </div>

              {requestType === 'refund' && (
                <div className="flex items-center justify-between text-sm pt-2 border-t border-zinc-200 dark:border-zinc-800">
                  <span className="text-zinc-600 dark:text-zinc-400">
                    صافي مبلغ الاسترداد المتوقع
                  </span>
                  <span className="font-mono-num font-bold text-[#0F172A] dark:text-zinc-100">
                    {formatEGP(estimatedRefund)}
                  </span>
                </div>
              )}

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2.5 border border-zinc-300 dark:border-zinc-700 rounded-lg text-sm font-medium text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800 cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={submitting || selectedItems.length === 0}
                  className="px-5 py-2.5 bg-brown-cta text-white dark:text-[#0B101B] text-sm font-semibold rounded-lg hover:bg-zinc-800 dark:hover:bg-white transition-colors cursor-pointer disabled:opacity-50"
                >
                  {submitting ? 'جاري الإرسال...' : 'إرسال طلب المرتجع'}
                </button>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
