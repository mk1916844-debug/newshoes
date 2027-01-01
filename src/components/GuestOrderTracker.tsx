import React, { useState } from 'react';
import { motion } from 'motion/react';
import { Loader2, PackageSearch, Search } from 'lucide-react';
import { trackOrderByPhoneAndNumber } from '../services/storeService';
import {
  formatEGP,
  ORDER_STATUS_LABELS,
  PAYMENT_METHOD_LABELS,
  type Order,
  type OrderStatus,
} from '../types/store';
import { validateEgyptianPhone } from '../utils/addressValidator';
import { OrderInvoice } from './OrderInvoice';
import { useStore } from '../context/StoreContext';

const STEPS: OrderStatus[] = ['pending', 'processing', 'shipped', 'delivered'];

export const GuestOrderTracker: React.FC = () => {
  const { settings, showToast } = useStore();
  const [phone, setPhone] = useState('');
  const [orderNumber, setOrderNumber] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [order, setOrder] = useState<Order | null>(null);

  const handleTrack = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setOrder(null);
    const phoneCheck = validateEgyptianPhone(phone);
    if (!phoneCheck.valid) {
      setError(phoneCheck.error || 'يرجى إدخال رقم موبايل مصري صحيح.');
      return;
    }
    if (!orderNumber.trim()) {
      setError('يرجى إدخال رقم الطلب الموجود في رسالة التأكيد.');
      return;
    }
    setLoading(true);
    try {
      const found = await trackOrderByPhoneAndNumber(phoneCheck.normalized || phone, orderNumber);
      if (found) {
        setOrder(found);
        showToast(`تم العثور على طلبك #${found.orderNumber}`);
      } else {
        setError('لم نجد طلباً بهذا الرقم مع رقم الموبايل. تأكد من البيانات وحاول مرة أخرى.');
      }
    } catch {
      setError('تعذّر البحث حالياً. جرّب مرة أخرى بعد لحظات.');
    } finally {
      setLoading(false);
    }
  };

  const currentIndex = order ? STEPS.indexOf(order.status) : -1;

  return (
    <div className="glass-card rounded-2xl p-5 sm:p-6 space-y-4">
      <div className="flex items-center gap-2.5">
        <PackageSearch className="w-5 h-5 text-[#1D3A72] dark:text-[#E6C08A]" />
        <div>
          <h3 className="font-display font-bold text-[#0F172A] dark:text-zinc-100">تتبع طلبك بدون حساب</h3>
          <p className="text-xs text-zinc-600 dark:text-zinc-400">
            اكتب رقم الموبايل ورقم الطلب اللي وصلك في رسالة التأكيد.
          </p>
        </div>
      </div>

      <form onSubmit={(e) => void handleTrack(e)} className="grid grid-cols-1 sm:grid-cols-[1fr_1fr_auto] gap-2.5">
        <input
          type="tel"
          inputMode="tel"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          placeholder="رقم الموبايل (مثال: 01012345678)"
          aria-label="رقم موبايل الطلب"
          className="w-full px-3 py-2.5 glass-chip rounded-xl text-sm text-[#0F172A] dark:text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-[#1D3A72] dark:focus:border-[#E6C08A] font-mono-num"
        />
        <input
          type="text"
          value={orderNumber}
          onChange={(e) => setOrderNumber(e.target.value.toUpperCase())}
          placeholder="رقم الطلب (مثال: NS-260101-1234)"
          aria-label="رقم الطلب"
          className="w-full px-3 py-2.5 glass-chip rounded-xl text-sm text-[#0F172A] dark:text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-[#1D3A72] dark:focus:border-[#E6C08A] font-mono-num"
        />
        <button
          type="submit"
          disabled={loading}
          className="btn-shine inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-brown-cta text-white dark:text-[#0B101B] text-sm font-semibold rounded-xl transition-all whitespace-nowrap cursor-pointer disabled:opacity-60"
        >
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
          <span>تتبع</span>
        </button>
      </form>

      {error && <p className="text-xs text-red-600 dark:text-red-400">{error}</p>}

      {order && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
          className="space-y-4 rounded-xl border border-[#1D3A72]/15 dark:border-[#E6C08A]/20 bg-white/50 dark:bg-black/20 p-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-0.5">
              <p className="font-mono-num font-bold text-[#0F172A] dark:text-zinc-100">#{order.orderNumber}</p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                {PAYMENT_METHOD_LABELS[order.paymentMethod]} · {order.governorate}
              </p>
            </div>
            <div className="text-left space-y-0.5">
              <p className={`text-xs font-bold ${order.status === 'cancelled' ? 'text-red-600 dark:text-red-400' : order.status === 'delivered' ? 'text-emerald-700 dark:text-emerald-400' : 'text-[#1D3A72] dark:text-blue-400'}`}>
                الحالة: {ORDER_STATUS_LABELS[order.status]}
              </p>
              <p className="font-mono-num font-bold text-[#0F172A] dark:text-zinc-100">{formatEGP(order.total)}</p>
            </div>
          </div>

          {order.status !== 'cancelled' && (
            <div className="grid grid-cols-4 gap-2">
              {STEPS.map((step, idx) => {
                const done = currentIndex >= idx;
                return (
                  <div key={step} className="space-y-1.5">
                    <div className={`h-1.5 rounded-full ${done ? 'bg-[#1D3A72] dark:bg-blue-500' : 'bg-zinc-200 dark:bg-zinc-800'}`} />
                    <span className={`block text-[11px] sm:text-xs ${done ? 'text-[#0F172A] dark:text-zinc-100 font-medium' : 'text-zinc-400 dark:text-zinc-500'}`}>
                      {ORDER_STATUS_LABELS[step]}
                    </span>
                  </div>
                );
              })}
            </div>
          )}

          <div className="divide-y divide-zinc-100 dark:divide-zinc-800 text-sm">
            {order.items.map((item, idx) => (
              <div key={`${item.productId}-${idx}`} className="py-2 flex items-center justify-between gap-3">
                <span className="font-medium text-[#0F172A] dark:text-zinc-100">
                  {item.name}
                  <span className="text-xs text-zinc-500 dark:text-zinc-400 mr-2">
                    (مقاس <span className="font-mono-num">{item.size}</span> · {item.color} × <span className="font-mono-num">{item.quantity}</span>)
                  </span>
                </span>
                <span className="font-mono-num">{formatEGP(item.price * item.quantity)}</span>
              </div>
            ))}
          </div>

          <OrderInvoice order={order} settings={settings} />
        </motion.div>
      )}
    </div>
  );
};
