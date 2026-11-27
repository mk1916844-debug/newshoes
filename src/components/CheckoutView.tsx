import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  CreditCard,
  ImagePlus,
  LogIn,
  MessageCircle,
  Trash2,
  Truck,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { buildWhatsAppLink, createOrder, updateUserProfile } from '../services/storeService';
import {
  formatEGP,
  getShippingFeeForRegion,
  getShippingRegionsList,
  PAYMENT_METHOD_LABELS,
  type Coupon,
  type Order,
  type PaymentMethod,
} from '../types/store';
import { compressReceiptImage } from '../utils/imageCompress';
import { ShoeImage } from './ShoeImage';

interface CheckoutViewProps {
  appliedCoupon: Coupon | null;
  onClearCoupon: () => void;
  onBackToStore: () => void;
  onGoToOrders: () => void;
}

export const CheckoutView: React.FC<CheckoutViewProps> = ({
  appliedCoupon,
  onClearCoupon,
  onBackToStore,
  onGoToOrders,
}) => {
  const {
    cart,
    cartSubtotal,
    clearCart,
    settings,
    user,
    userProfile,
    signInWithGoogle,
    showToast,
  } = useStore();

  const [customerName, setCustomerName] = useState('');
  const [phone, setPhone] = useState('');
  const [governorate, setGovernorate] = useState('القاهرة');
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cod');
  const [paymentReference, setPaymentReference] = useState('');
  const [paymentReceiptUrl, setPaymentReceiptUrl] = useState('');
  const [uploadingReceipt, setUploadingReceipt] = useState(false);
  const receiptInputRef = useRef<HTMLInputElement>(null);
  const [submitting, setSubmitting] = useState(false);
  const [errorText, setErrorText] = useState('');
  const [confirmedOrder, setConfirmedOrder] = useState<{
    orderNumber: string;
    total: number;
    customerName: string;
    phone: string;
    governorate: string;
    address: string;
    paymentMethod: PaymentMethod;
    itemsSummary: string;
  } | null>(null);

  useEffect(() => {
    if (userProfile) {
      setCustomerName((prev) => prev || userProfile.displayName || '');
      setPhone((prev) => prev || userProfile.phone || '');
      setGovernorate((prev) => (userProfile.governorate ? userProfile.governorate : prev));
      setAddress((prev) => prev || userProfile.address || '');
    } else if (user) {
      setCustomerName((prev) => prev || user.displayName || '');
    }
  }, [user, userProfile]);

  const discount = appliedCoupon
    ? appliedCoupon.type === 'percent'
      ? Math.round((cartSubtotal * appliedCoupon.value) / 100)
      : Math.min(cartSubtotal, appliedCoupon.value)
    : 0;

  const shippingRegions = useMemo(() => getShippingRegionsList(settings), [settings]);

  const netSubtotal = Math.max(0, cartSubtotal - discount);
  const rawShippingFee = getShippingFeeForRegion(governorate, settings);
  const freeShippingApplied =
    settings.freeShippingThreshold > 0 && netSubtotal >= settings.freeShippingThreshold;
  const shippingFee = freeShippingApplied ? 0 : rawShippingFee;
  const total = netSubtotal + shippingFee;

  const guestWhatsAppCheckoutUrl = useMemo(() => {
    const storeName = settings.storeName || 'New Shoes';
    const itemsList = cart.map(
      (i, idx) =>
        `${idx + 1}. ${i.name} (مقاس ${i.size} / ${i.color}) × ${i.quantity} — ${formatEGP(i.price * i.quantity)}`
    );
    const lines = [
      `مرحباً ${storeName}، أريد إتمام هذا الطلب:`,
      customerName.trim() ? `• الاسم: ${customerName.trim()}` : '',
      phone.trim() ? `• الموبايل: ${phone.trim()}` : '',
      `• المحافظة: ${governorate}`,
      address.trim() ? `• العنوان: ${address.trim()}` : '',
      notes.trim() ? `• ملاحظات: ${notes.trim()}` : '',
      `• طريقة الدفع: ${PAYMENT_METHOD_LABELS[paymentMethod]}`,
      paymentMethod !== 'cod' && paymentReference.trim()
        ? `• رقم مرجع التحويل: ${paymentReference.trim()}`
        : '',
      '',
      'المنتجات:',
      ...itemsList,
      '',
      `المجموع الفرعي: ${formatEGP(cartSubtotal)}`,
      appliedCoupon ? `الخصم (${appliedCoupon.code}): - ${formatEGP(discount)}` : '',
      `الشحن (${governorate}): ${shippingFee === 0 ? 'مجاني' : formatEGP(shippingFee)}`,
      `الإجمالي النهائي: ${formatEGP(total)}`,
    ].filter((line, idx, arr) => line !== '' || (idx > 0 && arr[idx - 1] !== ''));
    return buildWhatsAppLink(settings.whatsappNumber, lines.join('\n'));
  }, [
    settings.storeName,
    settings.whatsappNumber,
    cart,
    customerName,
    phone,
    governorate,
    address,
    notes,
    paymentMethod,
    paymentReference,
    cartSubtotal,
    appliedCoupon,
    discount,
    shippingFee,
    total,
  ]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorText('');

    if (!user) {
      setErrorText('يرجى تسجيل الدخول بحساب جوجل أولاً لتأكيد الطلب وحفظه في سجل طلباتك.');
      return;
    }

    if (cart.length === 0) {
      setErrorText('سلة التسوق فارغة.');
      return;
    }

    if (customerName.trim().length < 2) {
      setErrorText('يرجى إدخال الاسم الكامل بشكل صحيح.');
      return;
    }

    const cleanPhone = phone.replace(/\s+/g, '');
    if (!/^[0-9+]{8,20}$/.test(cleanPhone)) {
      setErrorText('يرجى إدخال رقم هاتف صحيح (مثال: 01012345678).');
      return;
    }

    if (address.trim().length < 5) {
      setErrorText('يرجى كتابة العنوان التفصيلي لتسهيل وصول المندوب.');
      return;
    }

    if (paymentMethod !== 'cod' && paymentReference.trim().length < 3 && !paymentReceiptUrl) {
      setErrorText(
        'يرجى إرفاق صورة إيصال التحويل (سكرين شوت) أو كتابة رقم العملية / الحساب المحوّل منه.'
      );
      return;
    }

    setSubmitting(true);
    try {
      const now = new Date();
      const orderNumber = `NS-${String(now.getFullYear()).slice(-2)}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}-${Math.floor(1000 + Math.random() * 9000)}`;

      const orderPayload: Omit<Order, 'id' | 'status' | 'stockDeducted' | 'createdAt' | 'updatedAt'> = {
        orderNumber,
        userId: user.uid,
        customerName: customerName.trim(),
        customerEmail: user.email || '',
        phone: cleanPhone,
        governorate,
        address: address.trim(),
        notes: notes.trim(),
        paymentMethod,
        paymentReference: paymentMethod === 'cod' ? '' : paymentReference.trim(),
        paymentReceiptUrl: paymentMethod === 'cod' ? '' : paymentReceiptUrl,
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
        discount,
        couponCode: appliedCoupon?.code || '',
        shippingFee,
        total,
      };

      await createOrder(orderPayload);

      // Save customer's shipping info to their profile for faster future checkouts
      try {
        await updateUserProfile(user.uid, {
          displayName: customerName.trim(),
          phone: cleanPhone,
          governorate,
          address: address.trim(),
        });
      } catch {
        // Non-blocking profile update
      }

      const itemsSummary = cart
        .map((i) => `- ${i.name} (مقاس ${i.size} / ${i.color}) × ${i.quantity}`)
        .join('\n');

      setConfirmedOrder({
        orderNumber,
        total,
        customerName: customerName.trim(),
        phone: cleanPhone,
        governorate,
        address: address.trim(),
        paymentMethod,
        itemsSummary,
      });

      clearCart();
      onClearCoupon();
      showToast(`تم تأكيد طلبك بنجاح برقم ${orderNumber}`);
    } catch {
      setErrorText('حدث خطأ أثناء حفظ الطلب. يرجى المحاولة مرة أخرى.');
    } finally {
      setSubmitting(false);
    }
  };

  if (confirmedOrder) {
    const waMessage = [
      `مرحباً ${settings.storeName}، أؤكد طلبي الجديد:`,
      `رقم الطلب: ${confirmedOrder.orderNumber}`,
      `الاسم: ${confirmedOrder.customerName}`,
      `الهاتف: ${confirmedOrder.phone}`,
      `العنوان: ${confirmedOrder.governorate} - ${confirmedOrder.address}`,
      `طريقة الدفع: ${PAYMENT_METHOD_LABELS[confirmedOrder.paymentMethod]}`,
      `المنتجات:\n${confirmedOrder.itemsSummary}`,
      `الإجمالي: ${formatEGP(confirmedOrder.total)}`,
    ].join('\n');

    return (
      <div className="py-12 lg:py-16">
        <div className="max-w-xl mx-auto px-4">
          <div className="glass-card rounded-2xl p-8 space-y-6 text-center">
            <div className="w-14 h-14 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-8 h-8" />
            </div>

            <div className="space-y-2">
              <p className="text-xs font-mono-num text-zinc-500 dark:text-zinc-400">
                رقم الطلب #{confirmedOrder.orderNumber}
              </p>
              <h1 className="font-display text-2xl font-extrabold text-[#0F172A] dark:text-zinc-100">
                تم استلام طلبك بنجاح
              </h1>
              <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
                سنتواصل معك هاتفياً لتأكيد ميعاد الشحن. يمكنك متابعة حالة الطلب لحظياً من صفحة
                «طلباتي».
              </p>
            </div>

            <div className="bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-lg p-4 text-right text-sm space-y-2">
              <div className="flex justify-between">
                <span className="text-zinc-500 dark:text-zinc-400">طريقة الدفع</span>
                <span className="font-medium text-[#0F172A] dark:text-zinc-100">
                  {PAYMENT_METHOD_LABELS[confirmedOrder.paymentMethod]}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-500 dark:text-zinc-400">المحافظة</span>
                <span className="font-medium text-[#0F172A] dark:text-zinc-100">
                  {confirmedOrder.governorate}
                </span>
              </div>
              <div className="flex justify-between pt-2 border-t border-zinc-200 dark:border-zinc-800 font-bold text-[#0F172A] dark:text-zinc-100">
                <span>الإجمالي المستحق</span>
                <span className="font-mono-num">{formatEGP(confirmedOrder.total)}</span>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-3 pt-2">
              <a
                href={buildWhatsAppLink(settings.whatsappNumber, waMessage)}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 py-3 px-5 bg-emerald-600 text-white text-sm font-semibold rounded-lg hover:bg-emerald-700 transition-colors inline-flex items-center justify-center gap-2"
              >
                <MessageCircle className="w-4 h-4" />
                <span>تأكيد سريع عبر واتساب</span>
              </a>

              <button
                type="button"
                onClick={onGoToOrders}
                className="flex-1 py-3 px-5 bg-brown-cta text-white dark:text-[#0B101B] text-sm font-semibold rounded-lg hover:bg-zinc-800 dark:hover:bg-zinc-200 transition-colors cursor-pointer"
              >
                تتبع طلباتي
              </button>
            </div>

            <button
              type="button"
              onClick={onBackToStore}
              className="text-xs font-medium text-zinc-500 dark:text-zinc-400 hover:text-[#0F172A] dark:hover:text-zinc-100 cursor-pointer"
            >
              العودة لتصفح المتجر
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="py-8 lg:py-12">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        <button
          type="button"
          onClick={onBackToStore}
          className="inline-flex items-center gap-2 text-sm font-medium text-zinc-600 dark:text-zinc-400 hover:text-[#0F172A] dark:hover:text-zinc-100 cursor-pointer"
        >
          <ArrowRight className="w-4 h-4" />
          <span>العودة للمتجر</span>
        </button>

        <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#0F172A] dark:text-zinc-100">
          إتمام الطلب
        </h1>

        {cart.length === 0 ? (
          <div className="glass-card rounded-2xl p-12 text-center space-y-4">
            <p className="font-display text-lg font-bold text-[#0F172A] dark:text-zinc-100">
              سلة التسوق فارغة
            </p>
            <button
              type="button"
              onClick={onBackToStore}
              className="px-6 py-2.5 bg-brown-cta text-white dark:text-[#0B101B] text-sm font-medium rounded-lg hover:bg-zinc-800 dark:hover:bg-zinc-200 cursor-pointer"
            >
              تصفح الأحذية
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Delivery & Payment Form */}
            <div className="lg:col-span-7 space-y-6">
              {!user && (
                <div className="glass-card rounded-2xl p-6 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="space-y-1">
                      <h2 className="font-display text-base font-bold text-[#0F172A] dark:text-zinc-100">
                        اختر طريقة إتمام الطلب المناسبة لك
                      </h2>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
                        سجّل الدخول بحساب جوجل لحفظ الطلب ومتابعته من صفحة «طلباتي»، أو املأ بياناتك
                        بالأسفل وأرسل الطلب مباشرة على واتساب بدون تسجيل.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void signInWithGoogle()}
                      className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-[#1D3A72] text-white text-sm font-medium rounded-lg hover:bg-[#142B57] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <LogIn className="w-4 h-4" />
                      <span>تسجيل الدخول بجوجل</span>
                    </button>
                  </div>
                </div>
              )}

              <form
                onSubmit={handleSubmit}
                className="glass-card rounded-2xl p-6 sm:p-8 space-y-6"
              >
                <div className="flex items-center gap-2 border-b border-zinc-200 dark:border-zinc-800 pb-4">
                  <Truck className="w-5 h-5 text-[#0F172A] dark:text-zinc-100" />
                  <h2 className="font-display text-lg font-bold text-[#0F172A] dark:text-zinc-100">
                    بيانات التوصيل
                  </h2>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block">
                      الاسم الكامل *
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={120}
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="مثال: أحمد محمود"
                      className="w-full px-3.5 py-2.5 bg-white dark:bg-zinc-950 text-[#0F172A] dark:text-zinc-100 border border-zinc-300 dark:border-zinc-700 rounded-lg text-sm placeholder:text-zinc-400 focus:outline-none focus:border-[#1D3A72] dark:focus:border-blue-500"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block">
                      رقم الموبايل *
                    </label>
                    <input
                      type="tel"
                      required
                      maxLength={30}
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="01141751758"
                      dir="ltr"
                      className="w-full px-3.5 py-2.5 bg-white dark:bg-zinc-950 text-[#0F172A] dark:text-zinc-100 border border-zinc-300 dark:border-zinc-700 rounded-lg text-sm text-right font-mono-num placeholder:text-zinc-400 focus:outline-none focus:border-[#1D3A72] dark:focus:border-blue-500"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block">
                      المحافظة / المنطقة *
                    </label>
                    <select
                      value={governorate}
                      onChange={(e) => setGovernorate(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-white dark:bg-zinc-950 text-[#0F172A] dark:text-zinc-100 border border-zinc-300 dark:border-zinc-700 rounded-lg text-sm focus:outline-none focus:border-[#1D3A72] dark:focus:border-blue-500"
                    >
                      {shippingRegions.map((region) => (
                        <option key={region.name} value={region.name}>
                          {region.name} — {region.fee === 0 ? 'شحن مجاني' : formatEGP(region.fee)}
                        </option>
                      ))}
                    </select>
                    <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                      {freeShippingApplied ? (
                        <span className="text-emerald-700 dark:text-emerald-400 font-medium">
                          شحن مجاني مفعّل تلقائياً لتجاوز حد {formatEGP(settings.freeShippingThreshold)}
                        </span>
                      ) : shippingFee === 0 ? (
                        <span className="text-emerald-700 dark:text-emerald-400 font-medium">
                          التوصيل مجاني لمنطقة {governorate}
                        </span>
                      ) : (
                        <>
                          تكلفة الشحن المحسوبة لمنطقة {governorate}:{' '}
                          <strong className="font-mono-num text-[#0F172A] dark:text-zinc-200">
                            {formatEGP(shippingFee)}
                          </strong>
                        </>
                      )}
                    </p>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block">
                      ملاحظات للمندوب (اختياري)
                    </label>
                    <input
                      type="text"
                      maxLength={400}
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="مثال: الاتصال قبل الوصول بساعة"
                      className="w-full px-3.5 py-2.5 bg-white dark:bg-zinc-950 text-[#0F172A] dark:text-zinc-100 border border-zinc-300 dark:border-zinc-700 rounded-lg text-sm placeholder:text-zinc-400 focus:outline-none focus:border-[#1D3A72] dark:focus:border-blue-500"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block">
                    العنوان التفصيلي (الشارع، رقم العقار، الشقة، علامة مميزة) *
                  </label>
                  <textarea
                    rows={3}
                    required
                    maxLength={300}
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="مثال: مدينة نصر، شارع عباس العقاد، عمارة 14، الدور الثالث"
                    className="w-full px-3.5 py-2.5 bg-white dark:bg-zinc-950 text-[#0F172A] dark:text-zinc-100 border border-zinc-300 dark:border-zinc-700 rounded-lg text-sm placeholder:text-zinc-400 focus:outline-none focus:border-[#1D3A72] dark:focus:border-blue-500"
                  />
                </div>

                {/* Payment Method Selection */}
                <div className="pt-4 border-t border-zinc-200 dark:border-zinc-800 space-y-4">
                  <div className="flex items-center gap-2">
                    <CreditCard className="w-5 h-5 text-[#0F172A] dark:text-zinc-100" />
                    <h2 className="font-display text-lg font-bold text-[#0F172A] dark:text-zinc-100">
                      طريقة الدفع
                    </h2>
                  </div>

                  {settings.paymentInstructions && (
                    <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
                      {settings.paymentInstructions}
                    </p>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {settings.codEnabled && (
                      <button
                        type="button"
                        onClick={() => setPaymentMethod('cod')}
                        className={`p-3.5 text-right rounded-lg border transition-colors cursor-pointer ${
                          paymentMethod === 'cod'
                            ? 'border-[#0F172A] dark:border-zinc-100 bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-950'
                            : 'border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-[#0F172A] dark:text-zinc-100 hover:border-zinc-500 dark:hover:border-zinc-500'
                        }`}
                      >
                        <span className="block text-sm font-semibold">الدفع عند الاستلام</span>
                        <span
                          className={`block text-xs mt-0.5 ${
                            paymentMethod === 'cod'
                              ? 'text-zinc-300 dark:text-zinc-700'
                              : 'text-zinc-500 dark:text-zinc-400'
                          }`}
                        >
                          نقداً للمندوب مجاناً
                        </span>
                      </button>
                    )}

                    {settings.vodafoneCashNumber && (
                      <button
                        type="button"
                        onClick={() => setPaymentMethod('vodafone_cash')}
                        className={`p-3.5 text-right rounded-lg border transition-colors cursor-pointer ${
                          paymentMethod === 'vodafone_cash'
                            ? 'border-[#0F172A] dark:border-zinc-100 bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-950'
                            : 'border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-[#0F172A] dark:text-zinc-100 hover:border-zinc-500 dark:hover:border-zinc-500'
                        }`}
                      >
                        <span className="block text-sm font-semibold">فودافون كاش</span>
                        <span
                          className={`block text-xs mt-0.5 font-mono-num ${
                            paymentMethod === 'vodafone_cash'
                              ? 'text-zinc-300 dark:text-zinc-700'
                              : 'text-zinc-500 dark:text-zinc-400'
                          }`}
                        >
                          {settings.vodafoneCashNumber}
                        </span>
                      </button>
                    )}

                    {settings.instapayHandle && (
                      <button
                        type="button"
                        onClick={() => setPaymentMethod('instapay')}
                        className={`p-3.5 text-right rounded-lg border transition-colors cursor-pointer ${
                          paymentMethod === 'instapay'
                            ? 'border-[#0F172A] dark:border-zinc-100 bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-950'
                            : 'border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-[#0F172A] dark:text-zinc-100 hover:border-zinc-500 dark:hover:border-zinc-500'
                        }`}
                      >
                        <span className="block text-sm font-semibold">إنستاباي</span>
                        <span
                          className={`block text-xs mt-0.5 font-mono-num truncate ${
                            paymentMethod === 'instapay'
                              ? 'text-zinc-300 dark:text-zinc-700'
                              : 'text-zinc-500 dark:text-zinc-400'
                          }`}
                        >
                          {settings.instapayHandle}
                        </span>
                      </button>
                    )}
                  </div>

                  {paymentMethod !== 'cod' && (
                    <div className="bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-lg p-4 space-y-4">
                      <p className="text-xs text-zinc-700 dark:text-zinc-300">
                        {paymentMethod === 'vodafone_cash' ? (
                          <>
                            حول المبلغ إلى رقم فودافون كاش:{' '}
                            <strong className="font-mono-num text-[#0F172A] dark:text-zinc-100">
                              {settings.vodafoneCashNumber}
                            </strong>
                          </>
                        ) : (
                          <>
                            حول المبلغ إلى حساب إنستاباي:{' '}
                            <strong className="font-mono-num text-[#0F172A] dark:text-zinc-100">
                              {settings.instapayHandle}
                            </strong>
                          </>
                        )}
                      </p>

                      {/* Receipt Screenshot Upload */}
                      <div className="space-y-2">
                        <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block">
                          صورة إيصال التحويل (سكرين شوت) — موصى به لتأكيد الطلب فوراً
                        </label>
                        <input
                          ref={receiptInputRef}
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          onChange={async (e) => {
                            const file = e.target.files?.[0];
                            if (!file) return;
                            setErrorText('');
                            setUploadingReceipt(true);
                            try {
                              const compressed = await compressReceiptImage(file);
                              setPaymentReceiptUrl(compressed);
                              showToast('تم إرفاق صورة إيصال التحويل بنجاح');
                            } catch (err) {
                              setErrorText(
                                err instanceof Error
                                  ? err.message
                                  : 'تعذر رفع الصورة. تأكد من اختيار صورة صالحة.'
                              );
                            } finally {
                              setUploadingReceipt(false);
                              if (receiptInputRef.current) receiptInputRef.current.value = '';
                            }
                          }}
                          className="hidden"
                        />

                        {paymentReceiptUrl ? (
                          <div className="flex flex-col sm:flex-row sm:items-center gap-3 p-3 bg-white dark:bg-zinc-900 border border-emerald-200 dark:border-emerald-900/60 rounded-lg">
                            <img
                              src={paymentReceiptUrl}
                              alt="معاينة إيصال التحويل"
                              className="w-20 h-20 rounded-md object-cover border border-zinc-200 dark:border-zinc-700 shrink-0"
                            />
                            <div className="flex-1 min-w-0 space-y-1">
                              <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                                تم إرفاق إيصال التحويل بنجاح
                              </p>
                              <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                                ستظهر الصورة مباشرة لإدارة المتجر لمراجعة التحويل وتأكيد طلبك بسرعة.
                              </p>
                              <div className="flex items-center gap-3 pt-1">
                                <button
                                  type="button"
                                  onClick={() => receiptInputRef.current?.click()}
                                  className="text-xs font-medium text-[#1D3A72] dark:text-blue-400 hover:underline cursor-pointer"
                                >
                                  تغيير الصورة
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setPaymentReceiptUrl('')}
                                  className="inline-flex items-center gap-1 text-xs font-medium text-red-600 dark:text-red-400 hover:underline cursor-pointer"
                                >
                                  <Trash2 className="w-3 h-3" />
                                  <span>حذف</span>
                                </button>
                              </div>
                            </div>
                          </div>
                        ) : (
                          <button
                            type="button"
                            disabled={uploadingReceipt}
                            onClick={() => receiptInputRef.current?.click()}
                            className="w-full py-4 px-4 border-2 border-dashed border-zinc-300 dark:border-zinc-700 hover:border-[#1D3A72] dark:hover:border-blue-500 bg-white dark:bg-zinc-900 rounded-lg flex flex-col items-center justify-center gap-1.5 text-center transition-colors cursor-pointer disabled:opacity-60"
                          >
                            <ImagePlus className="w-5 h-5 text-[#1D3A72] dark:text-blue-400" />
                            <span className="text-xs font-semibold text-[#0F172A] dark:text-zinc-100">
                              {uploadingReceipt
                                ? 'جاري تجهيز وضغط الصورة...'
                                : 'اضغط لرفع لقطة شاشة التحويل (JPG / PNG)'}
                            </span>
                            <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
                              يتم ضغط الصورة تلقائياً لحفظها بأمان مع الطلب
                            </span>
                          </button>
                        )}
                      </div>

                      <div className="space-y-1">
                        <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block">
                          رقم العملية أو الرقم المحوّل منه{' '}
                          {paymentReceiptUrl ? '(اختياري)' : '*'}
                        </label>
                        <input
                          type="text"
                          required={!paymentReceiptUrl}
                          maxLength={100}
                          value={paymentReference}
                          onChange={(e) => setPaymentReference(e.target.value)}
                          placeholder="أدخل رقم المرجع أو الرقم الذي تم التحويل منه"
                          className="w-full px-3 py-2 bg-white dark:bg-zinc-900 text-[#0F172A] dark:text-zinc-100 border border-zinc-300 dark:border-zinc-700 rounded-lg text-sm focus:outline-none focus:border-[#1D3A72] dark:focus:border-blue-500"
                        />
                      </div>
                    </div>
                  )}
                </div>

                {errorText && (
                  <p className="text-sm text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 rounded-lg px-4 py-3">
                    {errorText}
                  </p>
                )}

                <div className="space-y-2.5">
                  <button
                    type="submit"
                    disabled={submitting || !user}
                    className="w-full py-3.5 bg-brown-cta text-white dark:text-[#0B101B] text-sm font-semibold rounded-lg hover:bg-zinc-800 dark:hover:bg-zinc-200 disabled:bg-zinc-300 dark:disabled:bg-zinc-700 dark:disabled:text-zinc-400 disabled:cursor-not-allowed transition-colors cursor-pointer"
                  >
                    {submitting
                      ? 'جاري تأكيد الطلب...'
                      : `تأكيد الطلب الآن وحفظه في حسابي (${formatEGP(total)})`}
                  </button>

                  <a
                    href={guestWhatsAppCheckoutUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full py-3 px-4 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold rounded-lg transition-colors inline-flex items-center justify-center gap-2"
                  >
                    <MessageCircle className="w-4 h-4 shrink-0" />
                    <span>
                      إرسال الطلب مباشرة عبر واتساب بدون تسجيل ({formatEGP(total)})
                    </span>
                  </a>
                </div>
              </form>
            </div>

            {/* Order Summary Column */}
            <aside className="lg:col-span-5 glass-card rounded-2xl p-6 space-y-5 lg:sticky lg:top-28">
              <h2 className="font-display text-lg font-bold text-[#0F172A] dark:text-zinc-100 border-b border-zinc-200 dark:border-zinc-800 pb-3">
                ملخص الطلب
              </h2>

              <div className="space-y-3 max-h-80 overflow-y-auto">
                {cart.map((item) => (
                  <div
                    key={`${item.productId}-${item.size}-${item.color}`}
                    className="flex items-center gap-3"
                  >
                    <div className="w-16 h-16 rounded-lg bg-[#EEF3FB] dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 overflow-hidden shrink-0">
                      <ShoeImage
                        src={item.imageUrl}
                        alt={item.name}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-[#0F172A] dark:text-zinc-100 truncate">
                        {item.name}
                      </p>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400">
                        مقاس <span className="font-mono-num">{item.size}</span> · {item.color} ·
                        الكمية <span className="font-mono-num">{item.quantity}</span>
                      </p>
                    </div>
                    <span className="text-sm font-semibold font-mono-num text-[#0F172A] dark:text-zinc-100 shrink-0">
                      {formatEGP(item.price * item.quantity)}
                    </span>
                  </div>
                ))}
              </div>

              <div className="pt-4 border-t border-zinc-200 dark:border-zinc-800 space-y-2 text-sm">
                <div className="flex justify-between text-zinc-600 dark:text-zinc-400">
                  <span>المجموع الفرعي</span>
                  <span className="font-mono-num">{formatEGP(cartSubtotal)}</span>
                </div>
                {discount > 0 && (
                  <div className="flex justify-between text-emerald-700 dark:text-emerald-400">
                    <span>الخصم ({appliedCoupon?.code})</span>
                    <span className="font-mono-num">- {formatEGP(discount)}</span>
                  </div>
                )}
                <div className="flex justify-between text-zinc-600 dark:text-zinc-400">
                  <span>الشحن ({governorate})</span>
                  <span className="font-mono-num">
                    {shippingFee === 0 ? 'مجاني' : formatEGP(shippingFee)}
                  </span>
                </div>
                <div className="flex justify-between text-base font-bold text-[#0F172A] dark:text-zinc-100 pt-3 border-t border-zinc-200 dark:border-zinc-800">
                  <span>الإجمالي النهائي</span>
                  <span className="font-mono-num">{formatEGP(total)}</span>
                </div>
              </div>
            </aside>
          </div>
        )}
      </div>
    </div>
  );
};
