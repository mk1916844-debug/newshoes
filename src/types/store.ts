export type ShoeCategory = 'sneakers' | 'running' | 'casual' | 'classic' | 'summer' | 'boots';

export type OrderStatus = 'pending' | 'processing' | 'shipped' | 'delivered' | 'cancelled';

export type PaymentMethod = 'cod' | 'vodafone_cash' | 'instapay';

export type ReturnRequestType = 'refund' | 'exchange';

export type ReturnStatus = 'pending' | 'approved' | 'received' | 'completed' | 'rejected';

export type RefundMethod = 'none' | 'vodafone_cash' | 'instapay' | 'store_credit' | 'cash';

export interface Product {
  id: string;
  name: string;
  sku?: string;
  slug: string;
  category: ShoeCategory;
  price: number;
  oldPrice: number;
  costPrice?: number;
  description: string;
  material: string;
  colors: string[];
  sizes: Record<string, number>;
  imageUrl: string;
  model3dUrl?: string;
  featured: boolean;
  isPublished: boolean;
  ratingAvg?: number;
  reviewCount?: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type ShoeFitFeedback = 'runs_small' | 'true_to_size' | 'runs_large';

export interface Review {
  id: string;
  productId: string;
  orderId: string;
  verifiedPurchase: boolean;
  userId: string;
  userName: string;
  rating: number;
  title?: string;
  fitFeedback?: ShoeFitFeedback;
  purchasedSize?: string;
  comment: string;
  createdAt?: unknown;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  photoURL: string;
  phone: string;
  governorate: string;
  address: string;
  wishlist: string[];
  loyaltyPoints?: number;
  role: 'customer' | 'admin';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CartItem {
  productId: string;
  name: string;
  price: number;
  imageUrl: string;
  size: string;
  color: string;
  quantity: number;
  maxStock: number;
}

export interface OrderItem {
  productId: string;
  name: string;
  price: number;
  imageUrl: string;
  size: string;
  color: string;
  quantity: number;
}

export interface Order {
  id: string;
  orderNumber: string;
  userId: string;
  customerName: string;
  customerEmail: string;
  phone: string;
  governorate: string;
  address: string;
  notes: string;
  paymentMethod: PaymentMethod;
  paymentReference: string;
  paymentReceiptUrl?: string;
  items: OrderItem[];
  subtotal: number;
  discount: number;
  couponCode: string;
  shippingFee: number;
  loyaltyRedeemed?: number;
  loyaltyEarned?: number;
  total: number;
  status: OrderStatus;
  stockDeducted: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Coupon {
  id: string;
  code: string;
  type: 'percent' | 'fixed';
  value: number;
  minOrder: number;
  active: boolean;
  description: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ReturnRequest {
  id: string;
  returnNumber: string;
  orderId: string;
  orderNumber: string;
  userId: string;
  customerName: string;
  phone: string;
  requestType: ReturnRequestType;
  reason: string;
  customerNotes: string;
  items: OrderItem[];
  requestedSize: string;
  refundMethod: RefundMethod;
  refundAccount: string;
  refundAmount: number;
  status: ReturnStatus;
  adminNotes: string;
  stockRestored: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type StockAlertStatus = 'pending' | 'notified';

export interface StockAlert {
  id: string;
  productId: string;
  productName: string;
  productSku: string;
  size: string;
  userId: string;
  customerName: string;
  phone: string;
  email: string;
  status: StockAlertStatus;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type PriceAlertStatus = 'active' | 'notified';

export interface PriceAlert {
  id: string;
  productId: string;
  productName: string;
  productImageUrl: string;
  userId: string;
  customerName: string;
  email: string;
  initialPrice: number;
  targetPrice: number;
  notifiedPrice: number;
  status: PriceAlertStatus;
  emailSent: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type NotificationType = 'order_status' | 'stock_alert' | 'price_drop';

export interface CustomerNotification {
  id: string;
  userId: string;
  orderId: string;
  orderNumber: string;
  type: NotificationType;
  status: string;
  title: string;
  message: string;
  emailSent: boolean;
  read: boolean;
  createdAt?: unknown;
}

export interface StoreSettings {
  storeName: string;
  heroTitle: string;
  heroSubtitle: string;
  announcementText: string;
  whatsappNumber: string;
  supportPhone: string;
  supportEmail: string;
  storeAddress: string;
  freeShippingThreshold: number;
  defaultShippingFee: number;
  shippingRates?: Record<string, number>;
  codEnabled: boolean;
  vodafoneCashNumber: string;
  instapayHandle: string;
  paymentInstructions: string;
  returnsEnabled?: boolean;
  refundsEnabled?: boolean;
  exchangesEnabled?: boolean;
  returnWindowDays?: number;
  returnShippingFee?: number;
  returnPolicyText?: string;
  updatedAt?: unknown;
}

export const CATEGORY_LABELS: Record<ShoeCategory | 'all', string> = {
  all: 'الكل',
  sneakers: 'سنيكرز',
  running: 'رياضي',
  classic: 'كلاسيك',
  summer: 'صيفي',
  casual: 'كاجوال',
  boots: 'بوت',
};

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  pending: 'قيد المراجعة',
  processing: 'جاري التجهيز',
  shipped: 'خرج للتوصيل',
  delivered: 'تم التسليم',
  cancelled: 'ملغي',
};

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  cod: 'الدفع عند الاستلام',
  vodafone_cash: 'فودافون كاش',
  instapay: 'إنستاباي (InstaPay)',
};

export const RETURN_STATUS_LABELS: Record<ReturnStatus, string> = {
  pending: 'قيد المراجعة',
  approved: 'تمت الموافقة',
  received: 'تم استلام المرتجع',
  completed: 'مكتمل (تم الاسترداد / الاستبدال)',
  rejected: 'مرفوض',
};

export const RETURN_TYPE_LABELS: Record<ReturnRequestType, string> = {
  exchange: 'استبدال مقاس / موديل',
  refund: 'استرجاع واسترداد المبلغ',
};

export const REFUND_METHOD_LABELS: Record<RefundMethod, string> = {
  none: 'بدون استرداد مالي (استبدال)',
  vodafone_cash: 'تحويل فودافون كاش',
  instapay: 'تحويل إنستاباي (InstaPay)',
  store_credit: 'رصيد للشراء من المتجر',
  cash: 'نقداً مع المندوب',
};

export const RETURN_REASONS = [
  'المقاس غير مناسب',
  'يوجد عيب صناعة أو تلف',
  'استلمت منتجاً أو لوناً مختلفاً',
  'تغيير الرأي بعد الاستلام',
  'سبب آخر',
] as const;

export const FIT_FEEDBACK_LABELS: Record<ShoeFitFeedback, string> = {
  runs_small: 'أصغر قليلاً من المعتاد',
  true_to_size: 'مضبوط تماماً للمقاس',
  runs_large: 'أكبر قليلاً من المعتاد',
};

export const RATING_LABELS: Record<number, string> = {
  1: 'غير مرضٍ',
  2: 'مقبول',
  3: 'جيد',
  4: 'ممتاز',
  5: 'رائع جداً',
};

export const ALL_EU_SIZES = ['38', '39', '40', '41', '42', '43', '44', '45', '46'] as const;

export const SIZE_GUIDE_ROWS: { eu: string; cm: string; uk: string; us: string }[] = [
  { eu: '38', cm: '24.0', uk: '5', us: '6' },
  { eu: '39', cm: '24.5', uk: '6', us: '7' },
  { eu: '40', cm: '25.5', uk: '6.5', us: '7.5' },
  { eu: '41', cm: '26.0', uk: '7.5', us: '8.5' },
  { eu: '42', cm: '27.0', uk: '8', us: '9' },
  { eu: '43', cm: '27.5', uk: '9', us: '10' },
  { eu: '44', cm: '28.5', uk: '9.5', us: '10.5' },
  { eu: '45', cm: '29.0', uk: '10.5', us: '11.5' },
  { eu: '46', cm: '29.5', uk: '11', us: '12' },
];

export const EGYPT_GOVERNORATES: { name: string; feeDelta: number }[] = [
  { name: 'القاهرة', feeDelta: 0 },
  { name: 'الجيزة', feeDelta: 0 },
  { name: 'الإسكندرية', feeDelta: 10 },
  { name: 'القليوبية', feeDelta: 10 },
  { name: 'الشرقية', feeDelta: 15 },
  { name: 'الدقهلية', feeDelta: 15 },
  { name: 'الغربية', feeDelta: 15 },
  { name: 'المنوفية', feeDelta: 15 },
  { name: 'البحيرة', feeDelta: 20 },
  { name: 'دمياط', feeDelta: 20 },
  { name: 'بورسعيد', feeDelta: 20 },
  { name: 'الإسماعيلية', feeDelta: 15 },
  { name: 'السويس', feeDelta: 15 },
  { name: 'الفيوم', feeDelta: 20 },
  { name: 'بني سويف', feeDelta: 25 },
  { name: 'المنيا', feeDelta: 30 },
  { name: 'أسيوط', feeDelta: 35 },
  { name: 'سوهاج', feeDelta: 35 },
  { name: 'قنا', feeDelta: 40 },
  { name: 'الأقصر', feeDelta: 45 },
  { name: 'أسوان', feeDelta: 50 },
  { name: 'البحر الأحمر', feeDelta: 45 },
  { name: 'جنوب سيناء', feeDelta: 50 },
  { name: 'مطروح', feeDelta: 45 },
];

export function buildDefaultShippingRates(baseFee = 75): Record<string, number> {
  const safeBase = Math.max(0, Number(baseFee) || 0);
  const rates: Record<string, number> = {};
  for (const gov of EGYPT_GOVERNORATES) {
    rates[gov.name] = safeBase + gov.feeDelta;
  }
  return rates;
}

export function getShippingFeeForRegion(
  regionName: string,
  settings: Pick<StoreSettings, 'defaultShippingFee' | 'shippingRates'>
): number {
  const customRates = settings.shippingRates;
  if (customRates && Object.prototype.hasOwnProperty.call(customRates, regionName)) {
    const val = Number(customRates[regionName]);
    if (Number.isFinite(val) && val >= 0) {
      return val;
    }
  }
  const baseFee = Math.max(0, Number(settings.defaultShippingFee) || 0);
  const govEntry = EGYPT_GOVERNORATES.find((g) => g.name === regionName);
  return baseFee + (govEntry?.feeDelta || 0);
}

export function getShippingRegionsList(
  settings: Pick<StoreSettings, 'defaultShippingFee' | 'shippingRates'>
): { name: string; fee: number; isCustom: boolean }[] {
  const defaultNames = new Set(EGYPT_GOVERNORATES.map((g) => g.name));
  const list: { name: string; fee: number; isCustom: boolean }[] = EGYPT_GOVERNORATES.map((g) => ({
    name: g.name,
    fee: getShippingFeeForRegion(g.name, settings),
    isCustom: false,
  }));

  if (settings.shippingRates) {
    for (const [regionName, rawFee] of Object.entries(settings.shippingRates)) {
      const cleanName = regionName.trim();
      if (!cleanName || defaultNames.has(cleanName)) continue;
      const numericFee = Number(rawFee);
      list.push({
        name: cleanName,
        fee: Number.isFinite(numericFee) && numericFee >= 0 ? numericFee : 0,
        isCustom: true,
      });
    }
  }

  return list;
}

export function formatEGP(amount: number): string {
  return `${Math.round(amount).toLocaleString('en-US')} ج.م`;
}

export function getTotalStock(sizes: Record<string, number>): number {
  return Object.values(sizes || {}).reduce((acc, qty) => acc + (Number(qty) > 0 ? Number(qty) : 0), 0);
}

export type AbandonedCartStatus = 'pending' | 'recovered' | 'dismissed';

export interface AbandonedCart {
  id: string;
  userId: string;
  phone: string;
  customerName: string;
  items: OrderItem[];
  subtotal: number;
  status: AbandonedCartStatus;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export const LOYALTY_POINTS_PER_EGP = 100;
export const LOYALTY_POINT_VALUE_EGP = 1;

export function calcLoyaltyEarned(totalPaid: number): number {
  return Math.floor(Math.max(0, Number(totalPaid) || 0) / LOYALTY_POINTS_PER_EGP);
}

export function calcLoyaltyDiscount(points: number): number {
  return Math.max(0, Math.floor(Number(points) || 0)) * LOYALTY_POINT_VALUE_EGP;
}

export function getSizeFromFootCm(cm: number): { eu: string; cm: string } | null {
  const v = Number(cm);
  if (!Number.isFinite(v) || v <= 0) return null;
  for (const row of SIZE_GUIDE_ROWS) {
    if (v <= Number(row.cm)) return { eu: row.eu, cm: row.cm };
  }
  const last = SIZE_GUIDE_ROWS[SIZE_GUIDE_ROWS.length - 1];
  return { eu: last.eu, cm: last.cm };
}
