import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Headphones,
  MessageCircle,
  MessageSquareWarning,
  PackageSearch,
  Pencil,
  Ruler,
  UserCheck,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { buildWhatsAppLink } from '../services/storeService';
import {
  CATEGORY_LABELS,
  ORDER_STATUS_LABELS,
  type Product,
} from '../types/store';

interface QuickHelpFabProps {
  currentProduct?: Product | null;
  onOpenSizeGuide?: () => void;
  liftAboveMobileBar?: boolean;
}

export const QuickHelpFab: React.FC<QuickHelpFabProps> = ({
  currentProduct = null,
  onOpenSizeGuide,
  liftAboveMobileBar = false,
}) => {
  const { settings, user, userProfile, userOrders } = useStore();
  const [open, setOpen] = useState(false);
  const [editingDetails, setEditingDetails] = useState(false);

  const latestOrder = userOrders[0] || null;

  const defaultName = useMemo(
    () =>
      (
        userProfile?.displayName ||
        user?.displayName ||
        latestOrder?.customerName ||
        ''
      ).trim(),
    [userProfile?.displayName, user?.displayName, latestOrder?.customerName]
  );

  const defaultPhone = useMemo(
    () => (userProfile?.phone || latestOrder?.phone || '').trim(),
    [userProfile?.phone, latestOrder?.phone]
  );

  const defaultOrderNumber = useMemo(
    () => (latestOrder?.orderNumber || '').trim(),
    [latestOrder?.orderNumber]
  );

  const customerEmail = useMemo(
    () => (user?.email || userProfile?.email || latestOrder?.customerEmail || '').trim(),
    [user?.email, userProfile?.email, latestOrder?.customerEmail]
  );

  const customerGovernorate = useMemo(
    () => (userProfile?.governorate || latestOrder?.governorate || '').trim(),
    [userProfile?.governorate, latestOrder?.governorate]
  );

  const [customerName, setCustomerName] = useState(defaultName);
  const [customerPhone, setCustomerPhone] = useState(defaultPhone);
  const [orderNumber, setOrderNumber] = useState(defaultOrderNumber);

  // Sync defaults cleanly when auth / profile / orders hydrate (without overwriting user's manual edits)
  useEffect(() => {
    setCustomerName((prev) => (prev ? prev : defaultName));
  }, [defaultName]);

  useEffect(() => {
    setCustomerPhone((prev) => (prev ? prev : defaultPhone));
  }, [defaultPhone]);

  useEffect(() => {
    setOrderNumber((prev) => (prev ? prev : defaultOrderNumber));
  }, [defaultOrderNumber]);

  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;

    const handleClickOutside = (event: MouseEvent) => {
      if (
        containerRef.current &&
        event.target instanceof Node &&
        !containerRef.current.contains(event.target)
      ) {
        setOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const storeName = settings.storeName || 'New Shoes';

  const matchedOrder = useMemo(() => {
    const clean = orderNumber.trim().replace(/^#/, '');
    if (!clean) return null;
    return (
      userOrders.find(
        (o) => o.orderNumber.trim().replace(/^#/, '').toLowerCase() === clean.toLowerCase()
      ) || null
    );
  }, [orderNumber, userOrders]);

  const buildCustomerHeaderLines = () => {
    const lines: string[] = [];
    if (customerName.trim()) {
      lines.push(`• الاسم: ${customerName.trim()}`);
    }
    if (customerPhone.trim()) {
      lines.push(`• رقم الهاتف: ${customerPhone.trim()}`);
    }
    if (customerEmail) {
      lines.push(`• البريد الإلكتروني: ${customerEmail}`);
    }
    if (customerGovernorate) {
      lines.push(`• المحافظة: ${customerGovernorate}`);
    }
    return lines;
  };

  const whatsappOptions = useMemo(() => {
    const detailLines = buildCustomerHeaderLines();
    const customerBlock =
      detailLines.length > 0
        ? `\n\nبيانات العميل:\n${detailLines.join('\n')}`
        : '';

    // 1. Inquiry about sizes
    const availableSizes = currentProduct
      ? Object.entries(currentProduct.sizes || {})
          .filter(([, qty]) => Number(qty) > 0)
          .map(([size]) => size)
          .join('، ')
      : '';

    const productLines = currentProduct
      ? [
          `• المنتج: ${currentProduct.name}`,
          currentProduct.sku ? `• كود المنتج (SKU): ${currentProduct.sku}` : '',
          `• الفئة: ${CATEGORY_LABELS[currentProduct.category] || currentProduct.category}`,
          availableSizes ? `• المقاسات المتاحة حالياً: ${availableSizes}` : '',
        ]
          .filter(Boolean)
          .join('\n')
      : '';

    const sizeInquiryMessage = [
      `مرحباً فريق ${storeName} 👋`,
      `أرغب في: *استفسار عن المقاسات*`,
      productLines ? `\nتفاصيل الحذاء:\n${productLines}` : '',
      customerBlock,
      `\nسؤالي عن المقاس المناسب هو: `,
    ]
      .filter(Boolean)
      .join('\n');

    // 2. Order Tracking
    const cleanOrderNo = orderNumber.trim().replace(/^#/, '');
    const orderStatusText = matchedOrder
      ? ORDER_STATUS_LABELS[matchedOrder.status]
      : '';

    const trackingMessage = [
      `مرحباً فريق ${storeName} 👋`,
      `أرغب في: *تتبع الطلب*`,
      cleanOrderNo
        ? `• رقم الطلب: #${cleanOrderNo}${orderStatusText ? ` (الحالة الحالية: ${orderStatusText})` : ''}`
        : `• رقم الطلب: (يرجى كتابة رقم الطلب هنا)`,
      customerBlock,
      `\nأرجو إفادتي بآخر تحديث لحالة الشحن وموعد التسليم المتوقع.`,
    ]
      .filter(Boolean)
      .join('\n');

    // 3. General Complaint
    const complaintMessage = [
      `مرحباً فريق ${storeName} 👋`,
      `أرغب في تقديم: *شكوى عامة / طلب دعم*`,
      cleanOrderNo ? `• رقم الطلب ذو الصلة: #${cleanOrderNo}` : '',
      currentProduct ? `• المنتج: ${currentProduct.name}` : '',
      customerBlock,
      `\nتفاصيل الشكوى أو الملاحظة:\n`,
    ]
      .filter(Boolean)
      .join('\n');

    return [
      {
        id: 'sizes',
        title: 'استفسار عن المقاسات',
        subtitle: currentProduct
          ? `استشارة مقاس لحذاء ${currentProduct.name}`
          : 'نساعدك في اختيار المقاس الأنسب لقدمك بدقة',
        icon: Ruler,
        accentClasses:
          'bg-[#1D3A72]/10 text-[#1D3A72] dark:bg-[#E6C08A]/12 dark:text-[#E6C08A]',
        href: buildWhatsAppLink(settings.whatsappNumber, sizeInquiryMessage),
      },
      {
        id: 'tracking',
        title: 'تتبع الطلب',
        subtitle: cleanOrderNo
          ? `متابعة فورية للطلب رقم #${cleanOrderNo}`
          : 'استعلم عن حالة التجهيز وموعد وصول الشحنة',
        icon: PackageSearch,
        accentClasses:
          'bg-emerald-500/12 text-emerald-700 dark:bg-emerald-400/12 dark:text-emerald-300',
        href: buildWhatsAppLink(settings.whatsappNumber, trackingMessage),
      },
      {
        id: 'complaint',
        title: 'شكوى عامة',
        subtitle: 'تواصل مباشر مع خدمة العملاء لحل أي ملاحظة بسرعة',
        icon: MessageSquareWarning,
        accentClasses:
          'bg-amber-500/14 text-amber-800 dark:bg-amber-400/14 dark:text-amber-300',
        href: buildWhatsAppLink(settings.whatsappNumber, complaintMessage),
      },
    ];
  }, [
    storeName,
    settings.whatsappNumber,
    currentProduct,
    customerName,
    customerPhone,
    customerEmail,
    customerGovernorate,
    orderNumber,
    matchedOrder,
  ]);

  const hasPrefilledDetails = Boolean(
    customerName.trim() || customerPhone.trim() || orderNumber.trim()
  );

  return (
    <div
      ref={containerRef}
      className={`fixed right-4 sm:right-5 z-40 flex flex-col items-end ${
        liftAboveMobileBar ? 'bottom-20 lg:bottom-5' : 'bottom-5'
      }`}
    >
      <AnimatePresence>
        {open && (
          <motion.div
            key="quick-help-menu"
            role="dialog"
            aria-label="قائمة المساعدة السريعة عبر واتساب"
            initial={{ opacity: 0, y: 14, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.96 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            className="mb-3 w-[348px] sm:w-[376px] max-w-[calc(100vw-2.5rem)] rounded-3xl overflow-hidden glass-modal border border-[#1D3A72]/15 dark:border-[#E6C08A]/20 shadow-[0_24px_60px_-14px_rgba(15,23,42,0.34)] dark:shadow-[0_26px_64px_-14px_rgba(0,0,0,0.72)] will-change-transform"
          >
            {/* Header */}
            <div className="relative px-5 py-4 bg-gradient-to-l from-[#0F172A] via-[#1D3A72] to-[#0F172A] dark:from-[#0E1626] dark:via-[#1B2B4B] dark:to-[#0E1626] text-white border-b border-[#C59B5F]/30">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-2xl bg-emerald-500/20 border border-emerald-400/35 flex items-center justify-center shrink-0">
                    <Headphones className="w-5 h-5 text-emerald-300" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-black tracking-tight text-white truncate">
                        مساعدة سريعة عبر واتساب
                      </h3>
                      <span
                        className="w-2 h-2 rounded-full bg-emerald-400 shrink-0"
                        aria-hidden="true"
                      />
                    </div>
                    <p className="text-[11px] text-slate-200/85 mt-0.5 truncate">
                      اختر سبب التواصل وسنجهّز رسالتك ببياناتك تلقائياً
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="إغلاق قائمة المساعدة السريعة"
                  className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white/90 transition-colors cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="p-4 space-y-3 max-h-[72vh] overflow-y-auto">
              {/* Pre-filled Customer Context Summary & Editor */}
              <div className="rounded-2xl border border-[#1D3A72]/12 dark:border-white/10 bg-white/70 dark:bg-white/[0.04] p-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <UserCheck className="w-4 h-4 text-[#1D3A72] dark:text-[#E6C08A] shrink-0" />
                    <span className="text-xs font-extrabold text-[#0F172A] dark:text-zinc-100 truncate">
                      {hasPrefilledDetails
                        ? 'بياناتك جاهزة داخل الرسالة'
                        : 'أضف بياناتك لتسريع الرد (اختياري)'}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setEditingDetails((v) => !v)}
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-[#1D3A72] dark:text-[#E6C08A] hover:underline cursor-pointer shrink-0"
                  >
                    {editingDetails ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        تم
                        <ChevronUp className="w-3 h-3" />
                      </>
                    ) : (
                      <>
                        <Pencil className="w-3 h-3" />
                        {hasPrefilledDetails ? 'تعديل' : 'إدخال'}
                        <ChevronDown className="w-3 h-3" />
                      </>
                    )}
                  </button>
                </div>

                {!editingDetails && hasPrefilledDetails && (
                  <div className="mt-2 flex flex-wrap gap-1.5 text-[11px]">
                    {customerName.trim() && (
                      <span className="px-2 py-0.5 rounded-lg bg-[#1D3A72]/8 dark:bg-white/8 text-[#0F172A] dark:text-zinc-200 font-semibold">
                        {customerName.trim()}
                      </span>
                    )}
                    {customerPhone.trim() && (
                      <span
                        dir="ltr"
                        className="px-2 py-0.5 rounded-lg bg-[#1D3A72]/8 dark:bg-white/8 text-[#0F172A] dark:text-zinc-200 font-semibold"
                      >
                        {customerPhone.trim()}
                      </span>
                    )}
                    {orderNumber.trim() && (
                      <span className="px-2 py-0.5 rounded-lg bg-emerald-500/12 text-emerald-800 dark:text-emerald-300 font-bold">
                        طلب #{orderNumber.trim().replace(/^#/, '')}
                      </span>
                    )}
                  </div>
                )}

                {editingDetails && (
                  <div className="mt-3 space-y-2.5">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <div>
                        <label
                          htmlFor="quick-help-name"
                          className="block text-[10px] font-bold text-slate-600 dark:text-zinc-400 mb-1"
                        >
                          الاسم
                        </label>
                        <input
                          id="quick-help-name"
                          type="text"
                          value={customerName}
                          onChange={(e) => setCustomerName(e.target.value)}
                          placeholder="اسمك الكامل"
                          className="w-full px-2.5 py-1.5 text-xs rounded-xl bg-white dark:bg-[#0B101B]/80 border border-slate-200 dark:border-white/12 text-[#0F172A] dark:text-zinc-100 placeholder:text-slate-400 focus:outline-none focus:border-[#1D3A72] dark:focus:border-[#E6C08A]"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="quick-help-phone"
                          className="block text-[10px] font-bold text-slate-600 dark:text-zinc-400 mb-1"
                        >
                          رقم الهاتف
                        </label>
                        <input
                          id="quick-help-phone"
                          type="tel"
                          dir="ltr"
                          value={customerPhone}
                          onChange={(e) => setCustomerPhone(e.target.value)}
                          placeholder="01xxxxxxxxx"
                          className="w-full px-2.5 py-1.5 text-xs rounded-xl bg-white dark:bg-[#0B101B]/80 border border-slate-200 dark:border-white/12 text-[#0F172A] dark:text-zinc-100 placeholder:text-slate-400 focus:outline-none focus:border-[#1D3A72] dark:focus:border-[#E6C08A] text-left"
                        />
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="quick-help-order"
                        className="block text-[10px] font-bold text-slate-600 dark:text-zinc-400 mb-1"
                      >
                        رقم الطلب (لتتبع الطلب أو الشكاوى)
                      </label>
                      <input
                        id="quick-help-order"
                        type="text"
                        dir="ltr"
                        value={orderNumber}
                        onChange={(e) => setOrderNumber(e.target.value)}
                        placeholder="NS-2026-..."
                        className="w-full px-2.5 py-1.5 text-xs rounded-xl bg-white dark:bg-[#0B101B]/80 border border-slate-200 dark:border-white/12 text-[#0F172A] dark:text-zinc-100 placeholder:text-slate-400 focus:outline-none focus:border-[#1D3A72] dark:focus:border-[#E6C08A] text-left"
                      />
                    </div>

                    {userOrders.length > 1 && (
                      <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                        <span className="text-[10px] font-semibold text-slate-500 dark:text-zinc-400">
                          طلباتك الأخيرة:
                        </span>
                        {userOrders.slice(0, 3).map((ord) => {
                          const isSelected =
                            orderNumber.trim().replace(/^#/, '') ===
                            ord.orderNumber.trim().replace(/^#/, '');
                          return (
                            <button
                              key={ord.id}
                              type="button"
                              onClick={() => setOrderNumber(ord.orderNumber)}
                              className={`px-2 py-0.5 rounded-lg text-[10px] font-bold transition-colors cursor-pointer ${
                                isSelected
                                  ? 'bg-[#1D3A72] text-white dark:bg-[#E6C08A] dark:text-[#0B101B]'
                                  : 'bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-zinc-300 hover:bg-slate-200 dark:hover:bg-white/15'
                              }`}
                            >
                              #{ord.orderNumber}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                {currentProduct && (
                  <div className="mt-2 pt-2 border-t border-slate-200/70 dark:border-white/10 flex items-center gap-2 text-[11px] text-slate-600 dark:text-zinc-300">
                    <span className="font-bold text-[#1D3A72] dark:text-[#E6C08A] shrink-0">
                      المنتج الحالي:
                    </span>
                    <span className="truncate">{currentProduct.name}</span>
                  </div>
                )}
              </div>

              {/* 3 Pre-filled WhatsApp Options */}
              <div className="space-y-2">
                {whatsappOptions.map((option) => {
                  const Icon = option.icon;
                  return (
                    <a
                      key={option.id}
                      href={option.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => setOpen(false)}
                      className="group flex items-center gap-3 p-3 rounded-2xl bg-white/85 dark:bg-white/[0.045] hover:bg-white dark:hover:bg-white/[0.09] border border-[#1D3A72]/10 dark:border-white/10 hover:border-emerald-500/45 dark:hover:border-emerald-400/40 transition-all duration-150 shadow-sm hover:shadow-md"
                    >
                      <div
                        className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-transform duration-150 group-hover:scale-105 ${option.accentClasses}`}
                      >
                        <Icon className="w-5 h-5" />
                      </div>
                      <div className="flex-1 min-w-0 text-right">
                        <div className="text-sm font-extrabold text-[#0F172A] dark:text-zinc-100 group-hover:text-emerald-700 dark:group-hover:text-emerald-300 transition-colors">
                          {option.title}
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-zinc-400 truncate mt-0.5">
                          {option.subtitle}
                        </p>
                      </div>
                      <div className="w-8 h-8 rounded-xl bg-emerald-500/12 group-hover:bg-emerald-500 text-emerald-700 dark:text-emerald-300 group-hover:text-white flex items-center justify-center shrink-0 transition-colors">
                        <ExternalLink className="w-4 h-4" />
                      </div>
                    </a>
                  );
                })}
              </div>

              {/* Footer Action */}
              {onOpenSizeGuide && (
                <div className="pt-1 flex items-center justify-between gap-2 border-t border-slate-200/70 dark:border-white/10">
                  <button
                    type="button"
                    onClick={() => {
                      setOpen(false);
                      onOpenSizeGuide();
                    }}
                    className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#1D3A72] dark:text-[#E6C08A] hover:underline cursor-pointer py-1"
                  >
                    <Ruler className="w-3.5 h-3.5" />
                    عرض دليل المقاسات التفاعلي
                  </button>
                  <span
                    dir="ltr"
                    className="text-[10px] font-semibold text-slate-400 dark:text-zinc-500"
                  >
                    WhatsApp Support
                  </span>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Global Floating Action Button */}
      <motion.button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        whileHover={{ y: -2 }}
        whileTap={{ scale: 0.96 }}
        transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={open ? 'إغلاق المساعدة السريعة' : 'مساعدة سريعة عبر واتساب'}
        className={`group relative flex items-center gap-2.5 h-13 px-4 sm:px-5 rounded-full cursor-pointer transition-shadow will-change-transform ${
          open
            ? 'bg-[#0F172A] dark:bg-[#1B2A48] text-white border border-[#C59B5F]/45 shadow-[0_14px_34px_-8px_rgba(15,23,42,0.5)]'
            : 'bg-gradient-to-l from-[#0F172A] via-[#1D3A72] to-[#0F172A] dark:from-[#16233D] dark:via-[#22365E] dark:to-[#16233D] text-white border border-[#C59B5F]/45 dark:border-[#E6C08A]/40 shadow-[0_14px_36px_-8px_rgba(15,23,42,0.48)] dark:shadow-[0_16px_40px_-8px_rgba(0,0,0,0.75)] hover:shadow-[0_18px_42px_-8px_rgba(29,58,114,0.58)]'
        }`}
      >
        <span className="relative flex items-center justify-center w-8 h-8 rounded-full bg-emerald-500 text-white shadow-inner shrink-0">
          {open ? (
            <X className="w-4 h-4" />
          ) : (
            <MessageCircle className="w-4 h-4" />
          )}
          {!open && (
            <span
              className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[#E6C08A] ring-2 ring-[#0F172A]"
              aria-hidden="true"
            />
          )}
        </span>
        <span className="hidden sm:inline text-sm font-extrabold tracking-tight text-white">
          {open ? 'إغلاق' : 'مساعدة سريعة'}
        </span>
      </motion.button>
    </div>
  );
};
