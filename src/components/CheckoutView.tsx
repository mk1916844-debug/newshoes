import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  CreditCard,
  Sparkles,
  ExternalLink,
  ImagePlus,
  Loader2,
  LogIn,
  MapPin,
  MessageCircle,
  ShieldCheck,
  Trash2,
  Truck,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { adjustLoyaltyPoints, buildWhatsAppLink, createOrder, updateUserProfile } from '../services/storeService';
import {
  formatEGP,
  getShippingFeeForRegion,
  getShippingRegionsList,
  PAYMENT_METHOD_LABELS,
  calcLoyaltyDiscount,
  calcLoyaltyEarned,
  type Coupon,
  type Order,
  type PaymentMethod,
} from '../types/store';
import {
  buildOsmEmbedUrl,
  formatStructuredAddress,
  parseSavedAddress,
  validateEgyptianPhone,
  validateStructuredAddress,
  verifyAddressWithOSM,
  type AddressFieldErrors,
  type OsmVerificationResult,
} from '../utils/addressValidator';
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
  const [phoneError, setPhoneError] = useState('');
  const [governorate, setGovernorate] = useState('القاهرة');
  const [cityArea, setCityArea] = useState('');
  const [street, setStreet] = useState('');
  const [building, setBuilding] = useState('');
  const [apartment, setApartment] = useState('');
  const [landmark, setLandmark] = useState('');
  const [addressErrors, setAddressErrors] = useState<AddressFieldErrors>({});
  const [osmResult, setOsmResult] = useState<OsmVerificationResult>({
    status: 'idle',
    message: '',
  });
  const [verifiedKey, setVerifiedKey] = useState('');
  const [prefilledProfile, setPrefilledProfile] = useState(false);

  const [notes, setNotes] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cod');
  const [paymentReference, setPaymentReference] = useState('');
  const [paymentReceiptUrl, setPaymentReceiptUrl] = useState('');
  const [uploadingReceipt, setUploadingReceipt] = useState(false);
  const receiptInputRef = useRef<HTMLInputElement>(null);
  const [useLoyalty, setUseLoyalty] = useState(false);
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
    osmUrl?: string;
  } | null>(null);

  useEffect(() => {
    if (prefilledProfile) return;
    if (userProfile) {
      setCustomerName((prev) => prev || userProfile.displayName || '');
      setPhone((prev) => prev || userProfile.phone || '');
      setGovernorate((prev) => (userProfile.governorate ? userProfile.governorate : prev));
      if (userProfile.address) {
        const parsed = parseSavedAddress(userProfile.address);
        setCityArea((prev) => prev || parsed.cityArea);
        setStreet((prev) => prev || parsed.street);
        setBuilding((prev) => prev || parsed.building);
        setApartment((prev) => prev || parsed.apartment);
        setLandmark((prev) => prev || parsed.landmark);
      }
      setPrefilledProfile(true);
    } else if (user) {
      setCustomerName((prev) => prev || user.displayName || '');
    }
  }, [user, userProfile, prefilledProfile]);

  const currentAddressKey = `${governorate.trim()}|${cityArea.trim()}|${street.trim()}`.toLowerCase();

  // Reset map verification badge whenever core location fields change
  useEffect(() => {
    if (verifiedKey && verifiedKey !== currentAddressKey && osmResult.status !== 'idle') {
      setOsmResult({ status: 'idle', message: '' });
      setVerifiedKey('');
    }
  }, [currentAddressKey, verifiedKey, osmResult.status]);

  const formattedAddress = useMemo(
    () =>
      formatStructuredAddress({
        governorate,
        cityArea,
        street,
        building,
        apartment,
        landmark,
      }),
    [governorate, cityArea, street, building, apartment, landmark]
  );

  const discount = appliedCoupon
    ? appliedCoupon.type === 'percent'
      ? Math.round((cartSubtotal * appliedCoupon.value) / 100)
      : Math.min(cartSubtotal, appliedCoupon.value)
    : 0;

  const shippingRegions = useMemo(() => getShippingRegionsList(settings), [settings]);

  const availablePoints = Math.max(0, Math.floor(Number(userProfile?.loyaltyPoints || 0)));
  const loyaltyDiscount = useLoyalty ? Math.min(calcLoyaltyDiscount(availablePoints), Math.max(0, cartSubtotal - discount)) : 0;
  const loyaltyPointsUsed = loyaltyDiscount > 0 ? Math.ceil(loyaltyDiscount) : 0;

  const netSubtotal = Math.max(0, cartSubtotal - discount - loyaltyDiscount);
  const rawShippingFee = getShippingFeeForRegion(governorate, settings);
  const freeShippingApplied =
    settings.freeShippingThreshold > 0 && netSubtotal >= settings.freeShippingThreshold;
  const shippingFee = freeShippingApplied ? 0 : rawShippingFee;
  const total = netSubtotal + shippingFee;

  const runOsmCheck = async (): Promise<OsmVerificationResult> => {
    setOsmResult({ status: 'checking', message: 'جاري التحقق من العنوان على الخريطة...' });
    const res = await verifyAddressWithOSM(governorate, cityArea, street);
    setOsmResult(res);
    setVerifiedKey(currentAddressKey);
    return res;
  };

  const handleManualVerifyAddress = async () => {
    setErrorText('');
    const localCheck = validateStructuredAddress({
      governorate,
      cityArea,
      street,
      building,
      apartment,
      landmark,
    });
    setAddressErrors(localCheck.errors);

    if (localCheck.errors.cityArea || localCheck.errors.street || localCheck.errors.governorate) {
      setOsmResult({ status: 'idle', message: '' });
      setErrorText(
        localCheck.errors.governorate ||
          localCheck.errors.cityArea ||
          localCheck.errors.street ||
          'يرجى تصحيح بيانات المنطقة والشارع أولاً.'
      );
      return;
    }

    const res = await runOsmCheck();
    if (res.status === 'verified') {
      showToast('تم التحقق من العنوان على الخريطة بنجاح');
    } else if (res.status === 'mismatch' || res.status === 'not_found') {
      setErrorText(res.message);
    } else {
      showToast(res.message, 'info');
    }
  };

  const verifyBeforeProceeding = async (): Promise<{
    ok: boolean;
    normalizedPhone: string;
    finalAddress: string;
    osmUrl?: string;
  }> => {
    setErrorText('');
    setPhoneError('');
    setAddressErrors({});

    if (customerName.trim().length < 2) {
      setErrorText('يرجى إدخال الاسم الكامل بشكل صحيح.');
      return { ok: false, normalizedPhone: '', finalAddress: '' };
    }

    const phoneCheck = validateEgyptianPhone(phone);
    if (!phoneCheck.valid) {
      const msg = phoneCheck.error || 'رقم الموبايل غير صحيح.';
      setPhoneError(msg);
      setErrorText(msg);
      return { ok: false, normalizedPhone: '', finalAddress: '' };
    }

    const localAddr = validateStructuredAddress({
      governorate,
      cityArea,
      street,
      building,
      apartment,
      landmark,
    });
    setAddressErrors(localAddr.errors);
    if (!localAddr.valid) {
      const firstErr =
        localAddr.errors.governorate ||
        localAddr.errors.cityArea ||
        localAddr.errors.street ||
        localAddr.errors.building ||
        localAddr.errors.apartment ||
        localAddr.errors.landmark ||
        'يرجى كتابة عنوان توصيل حقيقي وكامل.';
      setErrorText(firstErr);
      return { ok: false, normalizedPhone: '', finalAddress: '' };
    }

    // Real-world map check via free OpenStreetMap Nominatim
    let checkRes = osmResult;
    if (verifiedKey !== currentAddressKey || checkRes.status === 'idle') {
      checkRes = await runOsmCheck();
    }

    if (checkRes.status === 'not_found' || checkRes.status === 'mismatch') {
      setErrorText(checkRes.message);
      return { ok: false, normalizedPhone: '', finalAddress: '' };
    }

    return {
      ok: true,
      normalizedPhone: phoneCheck.normalized,
      finalAddress: localAddr.formattedAddress,
      osmUrl: checkRes.status === 'verified' ? checkRes.osmUrl : undefined,
    };
  };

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
      formattedAddress ? `• العنوان: ${formattedAddress}` : '',
      osmResult.status === 'verified' && osmResult.osmUrl
        ? `• رابط الموقع المؤكد: ${osmResult.osmUrl}`
        : '',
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
      loyaltyDiscount > 0 ? `خصم نقاط الولاء (${loyaltyPointsUsed} نقطة): - ${formatEGP(loyaltyDiscount)}` : '',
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
    formattedAddress,
    osmResult,
    notes,
    paymentMethod,
    paymentReference,
    cartSubtotal,
    appliedCoupon,
    discount,
    loyaltyDiscount,
    loyaltyPointsUsed,
    shippingFee,
    total,
  ]);

  const handleGuestWhatsAppClick = async () => {
    setSubmitting(true);
    try {
      const check = await verifyBeforeProceeding();
      if (!check.ok) return;
      const storeName = settings.storeName || 'New Shoes';
      const itemsList = cart.map(
        (i, idx) =>
          `${idx + 1}. ${i.name} (مقاس ${i.size} / ${i.color}) × ${i.quantity} — ${formatEGP(i.price * i.quantity)}`
      );
      const lines = [
        `مرحباً ${storeName}، أريد إتمام هذا الطلب:`,
        `• الاسم: ${customerName.trim()}`,
        `• الموبايل: ${check.normalizedPhone}`,
        `• المحافظة: ${governorate}`,
        `• العنوان: ${check.finalAddress}`,
        check.osmUrl ? `• موقع مؤكد على الخريطة: ${check.osmUrl}` : '',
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
      loyaltyDiscount > 0 ? `خصم نقاط الولاء (${loyaltyPointsUsed} نقطة): - ${formatEGP(loyaltyDiscount)}` : '',
        `الشحن (${governorate}): ${shippingFee === 0 ? 'مجاني' : formatEGP(shippingFee)}`,
        `الإجمالي النهائي: ${formatEGP(total)}`,
      ].filter((line, idx, arr) => line !== '' || (idx > 0 && arr[idx - 1] !== ''));
      const url = buildWhatsAppLink(settings.whatsappNumber, lines.join('\n'));
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.target = '_blank';
      anchor.rel = 'noopener noreferrer';
      anchor.click();
    } finally {
      setSubmitting(false);
    }
  };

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

    if (paymentMethod !== 'cod' && paymentReference.trim().length < 3 && !paymentReceiptUrl) {
      setErrorText(
        'يرجى إرفاق صورة إيصال التحويل (سكرين شوت) أو كتابة رقم العملية / الحساب المحوّل منه.'
      );
      return;
    }

    setSubmitting(true);
    try {
      const check = await verifyBeforeProceeding();
      if (!check.ok) {
        return;
      }

      const now = new Date();
      const orderNumber = `NS-${String(now.getFullYear()).slice(-2)}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}-${Math.floor(1000 + Math.random() * 9000)}`;

      const notesParts = [notes.trim()];
      if (check.osmUrl) {
        notesParts.push(`الموقع المؤكد: ${check.osmUrl}`);
      }
      const combinedNotes = notesParts.filter(Boolean).join(' | ').slice(0, 400);

      const orderPayload: Omit<Order, 'id' | 'status' | 'stockDeducted' | 'createdAt' | 'updatedAt'> = {
        orderNumber,
        userId: user.uid,
        customerName: customerName.trim(),
        customerEmail: user.email || '',
        phone: check.normalizedPhone,
        governorate,
        address: check.finalAddress,
        notes: combinedNotes,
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
        loyaltyRedeemed: loyaltyPointsUsed,
        loyaltyEarned: calcLoyaltyEarned(total),
        total,
      };

      await createOrder(orderPayload);

      if (loyaltyPointsUsed > 0) {
        await adjustLoyaltyPoints(user.uid, -loyaltyPointsUsed);
      }
      const earnedNow = calcLoyaltyEarned(total);
      if (earnedNow > 0) {
        await adjustLoyaltyPoints(user.uid, earnedNow);
      }

      // Save verified shipping info to customer profile for faster future checkouts
      try {
        await updateUserProfile(user.uid, {
          displayName: customerName.trim(),
          phone: check.normalizedPhone,
          governorate,
          address: check.finalAddress,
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
        phone: check.normalizedPhone,
        governorate,
        address: check.finalAddress,
        paymentMethod,
        itemsSummary,
        osmUrl: check.osmUrl,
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
      confirmedOrder.osmUrl ? `الموقع المؤكد: ${confirmedOrder.osmUrl}` : '',
      `طريقة الدفع: ${PAYMENT_METHOD_LABELS[confirmedOrder.paymentMethod]}`,
      `المنتجات:\n${confirmedOrder.itemsSummary}`,
      `الإجمالي: ${formatEGP(confirmedOrder.total)}`,
    ]
      .filter(Boolean)
      .join('\n');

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
              <div className="flex justify-between gap-4">
                <span className="text-zinc-500 dark:text-zinc-400 shrink-0">العنوان</span>
                <span className="font-medium text-[#0F172A] dark:text-zinc-100 text-left text-xs leading-relaxed">
                  {confirmedOrder.address}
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

  const matchedGovInRegions =
    osmResult.status === 'mismatch' && osmResult.matchedGovernorate
      ? shippingRegions.find((r) => r.name === osmResult.matchedGovernorate)
      : undefined;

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
                noValidate
                className="glass-card rounded-2xl p-6 sm:p-8 space-y-6"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-200 dark:border-zinc-800 pb-4">
                  <div className="flex items-center gap-2">
                    <Truck className="w-5 h-5 text-[#0F172A] dark:text-zinc-100" />
                    <h2 className="font-display text-lg font-bold text-[#0F172A] dark:text-zinc-100">
                      بيانات التوصيل والتحقق من العنوان
                    </h2>
                  </div>
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>فحص تلقائي للعنوان الحقيقي</span>
                  </span>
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
                      رقم الموبايل المصري *
                    </label>
                    <input
                      type="tel"
                      required
                      maxLength={20}
                      value={phone}
                      onChange={(e) => {
                        setPhone(e.target.value);
                        if (phoneError) setPhoneError('');
                      }}
                      placeholder="01012345678"
                      dir="ltr"
                      className={`w-full px-3.5 py-2.5 bg-white dark:bg-zinc-950 text-[#0F172A] dark:text-zinc-100 border rounded-lg text-sm text-right font-mono-num placeholder:text-zinc-400 focus:outline-none ${
                        phoneError
                          ? 'border-red-500 focus:border-red-500'
                          : 'border-zinc-300 dark:border-zinc-700 focus:border-[#1D3A72] dark:focus:border-blue-500'
                      }`}
                    />
                    {phoneError ? (
                      <p className="text-[11px] text-red-600 dark:text-red-400">{phoneError}</p>
                    ) : (
                      phone.trim().length >= 10 &&
                      validateEgyptianPhone(phone).valid && (
                        <p className="text-[11px] text-emerald-700 dark:text-emerald-400 flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3" />
                          <span>رقم موبايل مصري صحيح</span>
                        </p>
                      )
                    )}
                  </div>
                </div>

                {/* Governorate + City/Area */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block">
                      المحافظة / المنطقة *
                    </label>
                    <select
                      value={governorate}
                      onChange={(e) => {
                        setGovernorate(e.target.value);
                        setAddressErrors((prev) => ({ ...prev, governorate: undefined }));
                      }}
                      className={`w-full px-3.5 py-2.5 bg-white dark:bg-zinc-950 text-[#0F172A] dark:text-zinc-100 border rounded-lg text-sm focus:outline-none ${
                        addressErrors.governorate
                          ? 'border-red-500 focus:border-red-500'
                          : 'border-zinc-300 dark:border-zinc-700 focus:border-[#1D3A72] dark:focus:border-blue-500'
                      }`}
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
                    {addressErrors.governorate && (
                      <p className="text-[11px] text-red-600 dark:text-red-400">
                        {addressErrors.governorate}
                      </p>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block">
                      المدينة / الحي / المنطقة *
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={80}
                      value={cityArea}
                      onChange={(e) => {
                        setCityArea(e.target.value);
                        if (addressErrors.cityArea || addressErrors.governorate) {
                          setAddressErrors((prev) => ({
                            ...prev,
                            cityArea: undefined,
                            governorate: undefined,
                          }));
                        }
                      }}
                      placeholder="مثال: مدينة نصر / الدقي / سموحة"
                      className={`w-full px-3.5 py-2.5 bg-white dark:bg-zinc-950 text-[#0F172A] dark:text-zinc-100 border rounded-lg text-sm placeholder:text-zinc-400 focus:outline-none ${
                        addressErrors.cityArea
                          ? 'border-red-500 focus:border-red-500'
                          : 'border-zinc-300 dark:border-zinc-700 focus:border-[#1D3A72] dark:focus:border-blue-500'
                      }`}
                    />
                    {addressErrors.cityArea && (
                      <p className="text-[11px] text-red-600 dark:text-red-400">
                        {addressErrors.cityArea}
                      </p>
                    )}
                  </div>
                </div>

                {/* Street + Building */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="space-y-1.5 sm:col-span-2">
                    <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block">
                      اسم الشارع *
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={100}
                      value={street}
                      onChange={(e) => {
                        setStreet(e.target.value);
                        if (addressErrors.street || addressErrors.governorate) {
                          setAddressErrors((prev) => ({
                            ...prev,
                            street: undefined,
                            governorate: undefined,
                          }));
                        }
                      }}
                      placeholder="مثال: شارع عباس العقاد"
                      className={`w-full px-3.5 py-2.5 bg-white dark:bg-zinc-950 text-[#0F172A] dark:text-zinc-100 border rounded-lg text-sm placeholder:text-zinc-400 focus:outline-none ${
                        addressErrors.street
                          ? 'border-red-500 focus:border-red-500'
                          : 'border-zinc-300 dark:border-zinc-700 focus:border-[#1D3A72] dark:focus:border-blue-500'
                      }`}
                    />
                    {addressErrors.street && (
                      <p className="text-[11px] text-red-600 dark:text-red-400">
                        {addressErrors.street}
                      </p>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block">
                      رقم العمارة / المنزل *
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={30}
                      value={building}
                      onChange={(e) => {
                        setBuilding(e.target.value);
                        if (addressErrors.building) {
                          setAddressErrors((prev) => ({ ...prev, building: undefined }));
                        }
                      }}
                      placeholder="مثال: 14"
                      className={`w-full px-3.5 py-2.5 bg-white dark:bg-zinc-950 text-[#0F172A] dark:text-zinc-100 border rounded-lg text-sm placeholder:text-zinc-400 focus:outline-none ${
                        addressErrors.building
                          ? 'border-red-500 focus:border-red-500'
                          : 'border-zinc-300 dark:border-zinc-700 focus:border-[#1D3A72] dark:focus:border-blue-500'
                      }`}
                    />
                    {addressErrors.building && (
                      <p className="text-[11px] text-red-600 dark:text-red-400">
                        {addressErrors.building}
                      </p>
                    )}
                  </div>
                </div>

                {/* Apartment / Floor + Landmark */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block">
                      الدور / الشقة *
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={40}
                      value={apartment}
                      onChange={(e) => {
                        setApartment(e.target.value);
                        if (addressErrors.apartment) {
                          setAddressErrors((prev) => ({ ...prev, apartment: undefined }));
                        }
                      }}
                      placeholder="مثال: الدور 3 - شقة 7 أو أرضي"
                      className={`w-full px-3.5 py-2.5 bg-white dark:bg-zinc-950 text-[#0F172A] dark:text-zinc-100 border rounded-lg text-sm placeholder:text-zinc-400 focus:outline-none ${
                        addressErrors.apartment
                          ? 'border-red-500 focus:border-red-500'
                          : 'border-zinc-300 dark:border-zinc-700 focus:border-[#1D3A72] dark:focus:border-blue-500'
                      }`}
                    />
                    {addressErrors.apartment && (
                      <p className="text-[11px] text-red-600 dark:text-red-400">
                        {addressErrors.apartment}
                      </p>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block">
                      علامة مميزة (اختياري)
                    </label>
                    <input
                      type="text"
                      maxLength={60}
                      value={landmark}
                      onChange={(e) => {
                        setLandmark(e.target.value);
                        if (addressErrors.landmark) {
                          setAddressErrors((prev) => ({ ...prev, landmark: undefined }));
                        }
                      }}
                      placeholder="مثال: أمام صيدلية أو مسجد أو مول"
                      className={`w-full px-3.5 py-2.5 bg-white dark:bg-zinc-950 text-[#0F172A] dark:text-zinc-100 border rounded-lg text-sm placeholder:text-zinc-400 focus:outline-none ${
                        addressErrors.landmark
                          ? 'border-red-500 focus:border-red-500'
                          : 'border-zinc-300 dark:border-zinc-700 focus:border-[#1D3A72] dark:focus:border-blue-500'
                      }`}
                    />
                    {addressErrors.landmark && (
                      <p className="text-[11px] text-red-600 dark:text-red-400">
                        {addressErrors.landmark}
                      </p>
                    )}
                  </div>
                </div>

                {/* Free OpenStreetMap Address Verification Bar */}
                <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/90 dark:bg-zinc-950/70 p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2 text-xs text-zinc-700 dark:text-zinc-300">
                      <MapPin className="w-4 h-4 text-[#1D3A72] dark:text-[#E6C08A] shrink-0" />
                      <span>
                        التأكد الفعلي من وجود الحي والشارع داخل{' '}
                        <strong className="text-[#0F172A] dark:text-zinc-100">{governorate}</strong>{' '}
                        على الخريطة
                      </span>
                    </div>

                    <button
                      type="button"
                      disabled={osmResult.status === 'checking'}
                      onClick={() => void handleManualVerifyAddress()}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#1D3A72] hover:bg-[#142B57] dark:bg-[#E6C08A] dark:hover:bg-[#d8b072] text-white dark:text-[#0B101B] text-xs font-semibold transition-colors disabled:opacity-60 whitespace-nowrap cursor-pointer"
                    >
                      {osmResult.status === 'checking' ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          <span>جاري الفحص...</span>
                        </>
                      ) : (
                        <>
                          <MapPin className="w-3.5 h-3.5" />
                          <span>تحقق من العنوان الآن</span>
                        </>
                      )}
                    </button>
                  </div>

                  {osmResult.status === 'verified' && (
                    <div className="space-y-3 pt-2 border-t border-zinc-200/80 dark:border-zinc-800">
                      <div className="flex flex-wrap items-start justify-between gap-2 text-xs">
                        <div className="flex items-start gap-2 text-emerald-700 dark:text-emerald-400">
                          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                          <div className="space-y-0.5">
                            <p className="font-semibold">{osmResult.message}</p>
                            {osmResult.displayName && (
                              <p className="text-[11px] text-zinc-600 dark:text-zinc-400 leading-relaxed">
                                {osmResult.displayName}
                              </p>
                            )}
                          </div>
                        </div>
                        {osmResult.osmUrl && (
                          <a
                            href={osmResult.osmUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#1D3A72] dark:text-[#E6C08A] hover:underline shrink-0"
                          >
                            <span>فتح الخريطة</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </div>

                      {typeof osmResult.lat === 'number' && typeof osmResult.lon === 'number' && (
                        <div className="w-full h-44 rounded-lg overflow-hidden border border-zinc-200 dark:border-zinc-800 bg-zinc-100 dark:bg-zinc-900">
                          <iframe
                            title="معاينة موقع التوصيل على خريطة OpenStreetMap"
                            src={buildOsmEmbedUrl(osmResult.lat, osmResult.lon)}
                            className="w-full h-full border-0"
                            loading="lazy"
                            referrerPolicy="no-referrer-when-downgrade"
                          />
                        </div>
                      )}
                    </div>
                  )}

                  {(osmResult.status === 'not_found' || osmResult.status === 'mismatch') && (
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-red-200/80 dark:border-red-900/50 text-xs text-red-700 dark:text-red-400">
                      <div className="flex items-start gap-2">
                        <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                        <p className="leading-relaxed font-medium">{osmResult.message}</p>
                      </div>
                      {matchedGovInRegions && (
                        <button
                          type="button"
                          onClick={() => {
                            setGovernorate(matchedGovInRegions.name);
                            setOsmResult({ status: 'idle', message: '' });
                            setVerifiedKey('');
                            setErrorText('');
                            showToast(`تم تعديل المحافظة إلى ${matchedGovInRegions.name}`);
                          }}
                          className="px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          تغيير إلى {matchedGovInRegions.name}
                        </button>
                      )}
                    </div>
                  )}

                  {osmResult.status === 'unavailable' && (
                    <p className="text-[11px] text-amber-700 dark:text-amber-400 pt-2 border-t border-zinc-200/80 dark:border-zinc-800">
                      {osmResult.message}
                    </p>
                  )}
                </div>

                {/* Courier Notes */}
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block">
                    ملاحظات للمندوب (اختياري)
                  </label>
                  <input
                    type="text"
                    maxLength={300}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="مثال: الاتصال قبل الوصول بساعة أو وقت التواجد"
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
                  <p className="text-sm text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 rounded-lg px-4 py-3 flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{errorText}</span>
                  </p>
                )}

                <div className="space-y-2.5">
                  <button
                    type="submit"
                    disabled={submitting || !user}
                    className="w-full py-3.5 bg-brown-cta text-white dark:text-[#0B101B] text-sm font-semibold rounded-lg hover:bg-zinc-800 dark:hover:bg-zinc-200 disabled:bg-zinc-300 dark:disabled:bg-zinc-700 dark:disabled:text-zinc-400 disabled:cursor-not-allowed transition-colors cursor-pointer"
                  >
                    {submitting
                      ? 'جاري التحقق من العنوان وتأكيد الطلب...'
                      : `تأكيد الطلب الآن وحفظه في حسابي (${formatEGP(total)})`}
                  </button>

                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => void handleGuestWhatsAppClick()}
                    data-href={guestWhatsAppCheckoutUrl}
                    className="w-full py-3 px-4 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-sm font-semibold rounded-lg transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <MessageCircle className="w-4 h-4 shrink-0" />
                    <span>
                      إرسال الطلب مباشرة عبر واتساب بدون تسجيل ({formatEGP(total)})
                    </span>
                  </button>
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
                {loyaltyDiscount > 0 && (
                  <div className="flex justify-between text-amber-700 dark:text-amber-400">
                    <span>خصم نقاط الولاء ({loyaltyPointsUsed} نقطة)</span>
                    <span className="font-mono-num">- {formatEGP(loyaltyDiscount)}</span>
                  </div>
                )}
                {user && availablePoints > 0 && (
                  <label className="flex items-start gap-2.5 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-lg px-3 py-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={useLoyalty}
                      onChange={(e) => setUseLoyalty(e.target.checked)}
                      className="mt-0.5 w-4 h-4 accent-amber-600 cursor-pointer"
                    />
                    <span className="text-xs leading-relaxed text-amber-900 dark:text-amber-200">
                      <span className="font-bold inline-flex items-center gap-1">
                        <Sparkles className="w-3.5 h-3.5" />
                        استخدم نقاط الولاء
                      </span>
                      <span className="block text-amber-700 dark:text-amber-300">
                        عندك <strong className="font-mono-num">{availablePoints}</strong> نقطة = خصم{' '}
                        <strong className="font-mono-num">{formatEGP(Math.min(calcLoyaltyDiscount(availablePoints), Math.max(0, cartSubtotal - discount)))}</strong>{' '}
                        من طلبك ده. وتكسب نقطة مقابل كل 100 جنيه.
                      </span>
                    </span>
                  </label>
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
