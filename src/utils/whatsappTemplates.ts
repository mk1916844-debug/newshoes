import { buildWhatsAppLink } from '../services/storeService';
import {
  formatEGP,
  PAYMENT_METHOD_LABELS,
  type Order,
  type OrderStatus,
  type StockAlert,
} from '../types/store';

export interface SmartWhatsAppPreset {
  key: OrderStatus;
  buttonLabel: string;
  shortLabel: string;
  message: string;
  url: string;
}

export function buildOrderWhatsAppMessage(
  order: Order,
  status: OrderStatus,
  storeName: string
): string {
  const store = storeName || 'New Shoes';
  const itemsText = order.items
    .map((i) => `• ${i.name} (مقاس ${i.size} / ${i.color}) × ${i.quantity}`)
    .join('\n');
  const paymentNote =
    order.paymentMethod === 'cod'
      ? `المبلغ المطلوب عند الاستلام: ${formatEGP(order.total)}`
      : `طريقة الدفع: ${PAYMENT_METHOD_LABELS[order.paymentMethod]} — الإجمالي: ${formatEGP(order.total)}`;

  switch (status) {
    case 'pending':
      return [
        `مرحباً ${order.customerName} 👋`,
        `تم استلام وتأكيد طلبك رقم #${order.orderNumber} من متجر ${store} بنجاح!`,
        `المنتجات:\n${itemsText}`,
        paymentNote,
        `العنوان: ${order.governorate} - ${order.address}`,
        `سيتم تجهيز طلبك وإبلاغك فور خروجه للشحن. شكراً لثقتك بنا!`,
      ].join('\n');
    case 'processing':
      return [
        `مرحباً ${order.customerName} 👋`,
        `نود إخبارك بأن طلبك رقم #${order.orderNumber} من متجر ${store} قيد التجهيز والتغليف حالياً.`,
        `المنتجات:\n${itemsText}`,
        `سنقوم بتسليمه لشركة الشحن قريباً وإرسال تحديث فور خروجه مع المندوب.`,
      ].join('\n');
    case 'shipped':
      return [
        `مرحباً ${order.customerName} 🚚`,
        `خبر سعيد! طلبك رقم #${order.orderNumber} من متجر ${store} خرج الآن مع مندوب التوصيل إلى ${order.governorate}.`,
        paymentNote,
        `يرجى إبقاء هاتفك متاحاً للرد على مكالمة المندوب عند الوصول.`,
      ].join('\n');
    case 'delivered':
      return [
        `مرحباً ${order.customerName} ✨`,
        `شكراً لاختيارك متجر ${store}! نتمنى أن ينال حذاءك الجديد من الطلب #${order.orderNumber} إعجابك التام.`,
        `يسعدنا جداً مشاركة تقييمك بالنجوم ورأيك في المقاس والخامة داخل صفحة المنتج على الموقع لمساعدة عملائنا الآخرين ⭐`,
      ].join('\n');
    case 'cancelled':
      return [
        `مرحباً ${order.customerName}،`,
        `نود إعلامك بأنه تم إلغاء الطلب رقم #${order.orderNumber} من متجر ${store}.`,
        `إذا رغبت في تعديل الطلب أو إعادة حجزه في أي وقت، يسعدنا خدمتك فوراً.`,
      ].join('\n');
  }
}

export function getSmartOrderWhatsApp(order: Order, storeName: string): SmartWhatsAppPreset {
  const labels: Record<OrderStatus, { buttonLabel: string; shortLabel: string }> = {
    pending: { buttonLabel: 'واتساب: تأكيد الطلب', shortLabel: 'تأكيد الطلب' },
    processing: { buttonLabel: 'واتساب: جاري التجهيز', shortLabel: 'جاري التجهيز' },
    shipped: { buttonLabel: 'واتساب: خرج مع المندوب', shortLabel: 'خرج مع المندوب' },
    delivered: { buttonLabel: 'واتساب: شكراً — قيّم الحذاء', shortLabel: 'شكراً — قيّم الحذاء' },
    cancelled: { buttonLabel: 'واتساب: إشعار الإلغاء', shortLabel: 'إشعار الإلغاء' },
  };
  const message = buildOrderWhatsAppMessage(order, order.status, storeName);
  return {
    key: order.status,
    buttonLabel: labels[order.status].buttonLabel,
    shortLabel: labels[order.status].shortLabel,
    message,
    url: buildWhatsAppLink(order.phone, message),
  };
}

export function getAllOrderWhatsAppPresets(order: Order, storeName: string): SmartWhatsAppPreset[] {
  const presets: { key: OrderStatus; buttonLabel: string; shortLabel: string }[] = [
    { key: 'pending', buttonLabel: 'تأكيد الطلب', shortLabel: 'تأكيد الطلب' },
    { key: 'processing', buttonLabel: 'جاري التجهيز', shortLabel: 'جاري التجهيز' },
    { key: 'shipped', buttonLabel: 'خرج مع المندوب', shortLabel: 'خرج مع المندوب' },
    { key: 'delivered', buttonLabel: 'شكراً — قيّم الحذاء', shortLabel: 'طلب التقييم' },
    { key: 'cancelled', buttonLabel: 'إشعار الإلغاء', shortLabel: 'إلغاء الطلب' },
  ];
  return presets.map((p) => {
    const message = buildOrderWhatsAppMessage(order, p.key, storeName);
    return {
      ...p,
      message,
      url: buildWhatsAppLink(order.phone, message),
    };
  });
}

export function buildOrderStatusNotificationCopy(
  orderNumber: string,
  status: OrderStatus
): { title: string; message: string } {
  switch (status) {
    case 'pending':
      return {
        title: `تم استلام طلبك #${orderNumber}`,
        message: 'طلبك الآن قيد المراجعة وسنتواصل معك لتأكيده وتجهيزه قريباً.',
      };
    case 'processing':
      return {
        title: `جاري تجهيز طلبك #${orderNumber}`,
        message: 'تم تأكيد طلبك ويجري الآن فحصه وتغليفه استعداداً لتسليمه للمندوب.',
      };
    case 'shipped':
      return {
        title: `طلبك #${orderNumber} خرج للتوصيل`,
        message: 'شحنتك في الطريق إليك الآن مع مندوب التوصيل. يرجى إبقاء هاتفك متاحاً.',
      };
    case 'delivered':
      return {
        title: `تم تسليم طلبك #${orderNumber} بنجاح`,
        message: 'نتمنى لك تجربة رائعة مع حذائك الجديد! يمكنك الآن تقييم المنتج من صفحة طلباتك.',
      };
    case 'cancelled':
      return {
        title: `تم إلغاء الطلب #${orderNumber}`,
        message: 'تم تحديث حالة هذا الطلب إلى ملغي. تواصل معنا عبر واتساب لأي استفسار.',
      };
  }
}

export function buildStockRestockWhatsAppLink(alert: StockAlert, storeName: string): string {
  const msg = [
    `مرحباً ${alert.customerName} 👋`,
    `خبر سعيد من متجر ${storeName || 'New Shoes'}!`,
    `المقاس الذي طلبته أصبح متوفراً الآن في المخزون:`,
    `• ${alert.productName}${alert.productSku ? ` (${alert.productSku})` : ''} — مقاس ${alert.size}`,
    `يمكنك الدخول للمتجر والطلب الآن قبل نفاد الكمية!`,
  ].join('\n');
  return buildWhatsAppLink(alert.phone, msg);
}
