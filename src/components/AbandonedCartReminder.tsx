import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { MessageCircle, ShoppingBag, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { buildWhatsAppLink, saveAbandonedCart } from '../services/storeService';
import { formatEGP } from '../types/store';

const DISMISS_KEY = 'new_shoes_abandoned_dismissed_v1';
const SHOWN_KEY = 'new_shoes_abandoned_shown_v1';

export const AbandonedCartReminder: React.FC = () => {
  const { cart, cartSubtotal, cartOpen, settings, user, userProfile, showToast } = useStore();
  const [visible, setVisible] = useState(false);
  const savedRef = useRef(false);

  const phone = (userProfile?.phone || '').trim();
  const hasPhone = phone.replace(/[^0-9]/g, '').length >= 10;

  const whatsappUrl = useMemo(() => {
    const storeName = settings.storeName || 'New Shoes';
    const lines = [
      `مرحباً ${storeName}، أكمل طلبي اللي سبته في السلة:`,
      '',
      ...cart.map(
        (item, idx) =>
          `${idx + 1}. ${item.name} — مقاس ${item.size} · ${item.color} × ${item.quantity} (${formatEGP(item.price * item.quantity)})`
      ),
      '',
      `المجموع: ${formatEGP(cartSubtotal)}`,
      userProfile?.displayName ? `الاسم: ${userProfile.displayName}` : '',
      phone ? `الموبايل: ${phone}` : '',
    ].filter(Boolean);
    return buildWhatsAppLink(settings.whatsappNumber, lines.join('\n'));
  }, [cart, cartSubtotal, phone, settings.storeName, settings.whatsappNumber, userProfile?.displayName]);

  useEffect(() => {
    if (!user || !hasPhone || cart.length === 0) return;
    if (savedRef.current) return;
    savedRef.current = true;
    const timer = window.setTimeout(() => {
      void saveAbandonedCart({
        userId: user.uid,
        phone,
        customerName: userProfile?.displayName || user.displayName || 'عميل New Shoes',
        items: cart.map((i) => ({
          productId: i.productId,
          name: i.name,
          price: i.price,
          imageUrl: i.imageUrl,
          size: i.size,
          color: i.color,
          quantity: i.quantity,
        })),
        subtotal: cartSubtotal,
      }).catch(() => undefined);
    }, 1500);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.uid, hasPhone]);

  useEffect(() => {
    if (!user || !hasPhone || cart.length === 0 || cartOpen) return;
    let dismissed = '';
    let shown = '';
    try {
      dismissed = localStorage.getItem(DISMISS_KEY) || '';
      shown = localStorage.getItem(SHOWN_KEY) || '';
    } catch {
      // storage unavailable
    }
    if (dismissed === String(cartSubtotal) || shown === String(cartSubtotal)) return;
    const timer = window.setTimeout(() => {
      setVisible(true);
      try {
        localStorage.setItem(SHOWN_KEY, String(cartSubtotal));
      } catch {
        // ignore
      }
    }, 2500);
    return () => window.clearTimeout(timer);
  }, [user, hasPhone, cart.length, cartOpen, cartSubtotal]);

  useEffect(() => {
    if (cart.length === 0) setVisible(false);
  }, [cart.length]);

  const dismiss = () => {
    setVisible(false);
    try {
      localStorage.setItem(DISMISS_KEY, String(cartSubtotal));
    } catch {
      // ignore
    }
  };

  if (!user || !hasPhone || cart.length === 0) return null;

  return (
    <AnimatePresence>
      {visible && !cartOpen && (
        <motion.div
          initial={{ opacity: 0, y: 24, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 16, scale: 0.97 }}
          transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
          className="fixed bottom-24 sm:bottom-6 inset-x-4 sm:inset-x-auto sm:left-6 z-[60] sm:max-w-sm glass-modal rounded-2xl p-4 shadow-2xl"
          role="status"
        >
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <ShoppingBag className="w-5 h-5" />
            </div>
            <div className="flex-1 min-w-0 space-y-1">
              <p className="font-display font-bold text-sm text-[#0F172A] dark:text-zinc-100">
                لسه في منتجات في سلتك
              </p>
              <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
                عندك {cart.reduce((s, i) => s + i.quantity, 0)} منتج بقيمة{' '}
                <strong className="font-mono-num">{formatEGP(cartSubtotal)}</strong>. كمّل طلبك من واتساب
                في ثواني.
              </p>
            </div>
            <button
              type="button"
              onClick={dismiss}
              aria-label="إغلاق تذكير السلة"
              className="p-1 rounded-lg text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200 cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="flex gap-2 mt-3">
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => {
                showToast('تم تجهيز رسالة إكمال الطلب في واتساب');
                dismiss();
              }}
              className="flex-1 py-2.5 px-3 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl transition-colors inline-flex items-center justify-center gap-1.5"
            >
              <MessageCircle className="w-4 h-4" />
              <span>كمّل طلبي واتساب</span>
            </a>
            <button
              type="button"
              onClick={dismiss}
              className="px-3 py-2.5 glass-chip text-xs font-bold rounded-xl text-[#0F172A] dark:text-zinc-200 cursor-pointer"
            >
              لاحقاً
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
