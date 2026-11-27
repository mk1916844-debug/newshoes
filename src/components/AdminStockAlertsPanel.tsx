import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  Edit3,
  Mail,
  MessageCircle,
  Package,
  Send,
  Trash2,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import {
  buildPriceDropMailtoLink,
  createCustomerNotification,
  deletePriceAlert,
  deleteStockAlert,
  formatArabicDate,
  markStockAlertNotified,
} from '../services/storeService';
import {
  ALL_EU_SIZES,
  CATEGORY_LABELS,
  formatEGP,
  type PriceAlert,
  type Product,
  type StockAlert,
} from '../types/store';
import { buildStockRestockWhatsAppLink } from '../utils/whatsappTemplates';
import { ShoeImage } from './ShoeImage';

interface AdminStockAlertsPanelProps {
  products: Product[];
  stockAlerts: StockAlert[];
  priceAlerts: PriceAlert[];
  onEditProduct: (product: Product) => void;
  onNotifyPriceAlert: (
    alert: PriceAlert,
    newPrice: number,
    referenceOldPrice: number
  ) => Promise<{ emailSent: boolean }>;
}

export const AdminStockAlertsPanel: React.FC<AdminStockAlertsPanelProps> = ({
  products,
  stockAlerts,
  priceAlerts,
  onEditProduct,
  onNotifyPriceAlert,
}) => {
  const { settings, showToast } = useStore();
  const [threshold, setThreshold] = useState<1 | 2 | 3>(2);
  const [alertFilter, setAlertFilter] = useState<'all' | 'pending' | 'notified'>('pending');
  const [priceAlertFilter, setPriceAlertFilter] = useState<'all' | 'active' | 'notified'>('active');
  const [busyAlertId, setBusyAlertId] = useState<string | null>(null);
  const [busyPriceAlertId, setBusyPriceAlertId] = useState<string | null>(null);

  // Compute low-stock & out-of-stock sizes across every product
  const lowStockItems = useMemo(() => {
    const entries: {
      product: Product;
      outSizes: string[];
      lowSizes: { size: string; qty: number }[];
    }[] = [];

    products.forEach((product) => {
      const outSizes: string[] = [];
      const lowSizes: { size: string; qty: number }[] = [];

      ALL_EU_SIZES.forEach((sz) => {
        const qty = Number(product.sizes?.[sz] ?? 0);
        if (qty === 0) {
          outSizes.push(sz);
        } else if (qty <= threshold) {
          lowSizes.push({ size: sz, qty });
        }
      });

      if (outSizes.length > 0 || lowSizes.length > 0) {
        entries.push({ product, outSizes, lowSizes });
      }
    });

    return entries.sort(
      (a, b) =>
        b.outSizes.length * 10 +
        b.lowSizes.length -
        (a.outSizes.length * 10 + a.lowSizes.length)
    );
  }, [products, threshold]);

  const totalLowCount = useMemo(
    () => lowStockItems.reduce((sum, item) => sum + item.lowSizes.length, 0),
    [lowStockItems]
  );
  const totalOutCount = useMemo(
    () => lowStockItems.reduce((sum, item) => sum + item.outSizes.length, 0),
    [lowStockItems]
  );

  // Aggregate most-requested unavailable sizes from customer requests
  const mostRequestedSizes = useMemo(() => {
    const sizeMap = new Map<
      string,
      { size: string; totalCount: number; pendingCount: number; topProducts: Set<string> }
    >();

    stockAlerts.forEach((a) => {
      const cur = sizeMap.get(a.size) || {
        size: a.size,
        totalCount: 0,
        pendingCount: 0,
        topProducts: new Set<string>(),
      };
      cur.totalCount += 1;
      if (a.status === 'pending') cur.pendingCount += 1;
      cur.topProducts.add(a.productName);
      sizeMap.set(a.size, cur);
    });

    return Array.from(sizeMap.values())
      .map((entry) => ({
        size: entry.size,
        totalCount: entry.totalCount,
        pendingCount: entry.pendingCount,
        productsList: Array.from(entry.topProducts).slice(0, 3),
      }))
      .sort((a, b) => b.totalCount - a.totalCount);
  }, [stockAlerts]);

  const filteredCustomerAlerts = useMemo(() => {
    if (alertFilter === 'all') return stockAlerts;
    return stockAlerts.filter((a) => a.status === alertFilter);
  }, [stockAlerts, alertFilter]);

  const pendingAlertsCount = useMemo(
    () => stockAlerts.filter((a) => a.status === 'pending').length,
    [stockAlerts]
  );

  const activePriceAlertsCount = useMemo(
    () => priceAlerts.filter((a) => a.status === 'active').length,
    [priceAlerts]
  );

  const filteredPriceAlerts = useMemo(() => {
    if (priceAlertFilter === 'all') return priceAlerts;
    return priceAlerts.filter((a) => a.status === priceAlertFilter);
  }, [priceAlerts, priceAlertFilter]);

  const handleTriggerPriceAlert = async (alert: PriceAlert, livePrice: number, oldRef: number) => {
    setBusyPriceAlertId(alert.id);
    try {
      const res = await onNotifyPriceAlert(alert, livePrice, oldRef);
      showToast(
        res.emailSent
          ? `تم إرسال إشعار انخفاض السعر وبريد إلكتروني إلى ${alert.email}`
          : `تم إرسال إشعار انخفاض السعر للعميل ${alert.customerName} داخل المتجر`
      );
    } catch {
      showToast('تعذر إرسال تنبيه انخفاض السعر حالياً', 'error');
    } finally {
      setBusyPriceAlertId(null);
    }
  };

  const handleDeletePriceAlert = async (alertId: string) => {
    setBusyPriceAlertId(alertId);
    try {
      await deletePriceAlert(alertId);
      showToast('تم حذف تنبيه انخفاض السعر', 'info');
    } catch {
      showToast('تعذر حذف تنبيه السعر', 'error');
    } finally {
      setBusyPriceAlertId(null);
    }
  };

  const handleMarkNotified = async (alert: StockAlert) => {
    setBusyAlertId(alert.id);
    try {
      await markStockAlertNotified(alert.id);
      if (alert.userId) {
        await createCustomerNotification({
          userId: alert.userId,
          type: 'stock_alert',
          status: 'available',
          title: `مقاس ${alert.size} أصبح متوفراً الآن`,
          message: `خبر سعيد! حذاء ${alert.productName} بمقاس ${alert.size} عاد للمخزون ويمكنك طلبه الآن قبل النفاد.`,
          emailSent: false,
        });
      }
      showToast(`تم إرسال إشعار توفر مقاس ${alert.size} للعميل ${alert.customerName}`);
    } catch {
      showToast('تعذر تحديث حالة التنبيه حالياً', 'error');
    } finally {
      setBusyAlertId(null);
    }
  };

  const handleDeleteAlert = async (alertId: string) => {
    setBusyAlertId(alertId);
    try {
      await deleteStockAlert(alertId);
      showToast('تم حذف طلب التنبيه', 'info');
    } catch {
      showToast('تعذر حذف طلب التنبيه', 'error');
    } finally {
      setBusyAlertId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-brown-surface border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 space-y-1">
          <span className="text-xs text-zinc-500 dark:text-zinc-400">
            مقاسات أوشكت على النفاد (≤ {threshold})
          </span>
          <p className="font-mono-num text-2xl font-bold text-amber-700 dark:text-amber-400">
            {totalLowCount} مقاس
          </p>
          <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
            عبر {lowStockItems.length} موديل يحتاج متابعة
          </p>
        </div>

        <div className="bg-brown-surface border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 space-y-1">
          <span className="text-xs text-zinc-500 dark:text-zinc-400">مقاسات نافدة بالكامل (0)</span>
          <p className="font-mono-num text-2xl font-bold text-red-600 dark:text-red-400">
            {totalOutCount} مقاس
          </p>
          <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
            يظهر للعميل زر «أبلغني عند التوفر» عليها
          </p>
        </div>

        <div className="bg-brown-surface border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 space-y-1">
          <span className="text-xs text-zinc-500 dark:text-zinc-400">
            عملاء بانتظار تجديد المقاسات
          </span>
          <p className="font-mono-num text-2xl font-bold text-[#1D3A72] dark:text-[#E6C08A]">
            {pendingAlertsCount} طلب انتظار
          </p>
          <p className="text-[11px] text-zinc-500 dark:text-zinc-400 font-mono-num">
            إجمالي الطلبات المسجلة: {stockAlerts.length}
          </p>
        </div>

        <div className="bg-brown-surface border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 space-y-1">
          <span className="text-xs text-zinc-500 dark:text-zinc-400">
            تنبيهات انخفاض السعر النشطة
          </span>
          <p className="font-mono-num text-2xl font-bold text-emerald-700 dark:text-emerald-400">
            {activePriceAlertsCount} مشترك
          </p>
          <p className="text-[11px] text-zinc-500 dark:text-zinc-400 font-mono-num">
            إجمالي المشتركين: {priceAlerts.length} · إشعار تلقائي عند خفض السعر
          </p>
        </div>
      </div>

      {/* Section 0: Price Drop Alert Subscribers */}
      <div className="bg-brown-surface border border-zinc-200 dark:border-zinc-800 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-zinc-200 dark:border-zinc-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <TrendingDown className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <div>
              <h3 className="font-display text-sm sm:text-base font-bold text-[#0F172A] dark:text-zinc-100">
                تنبيهات انخفاض السعر البريدية
              </h3>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                بمجرد تخفيض سعر أي منتج من تبويب «المنتجات»، يُرسل إشعار تلقائي للمشتركين هنا — أو يمكنك إرساله يدوياً الآن.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 p-1 bg-zinc-100 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-lg w-fit">
            {(
              [
                { id: 'active', label: `بانتظار خصم (${activePriceAlertsCount})` },
                { id: 'notified', label: 'تم إشعارهم' },
                { id: 'all', label: 'الكل' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setPriceAlertFilter(tab.id)}
                className={`px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  priceAlertFilter === tab.id
                    ? 'bg-white dark:bg-zinc-800 text-[#0F172A] dark:text-zinc-100 shadow-sm'
                    : 'text-zinc-600 dark:text-zinc-400 hover:text-[#0F172A] dark:hover:text-zinc-100'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {filteredPriceAlerts.length === 0 ? (
          <div className="p-8 text-center text-xs text-zinc-500 dark:text-zinc-400 space-y-2">
            <TrendingDown className="w-6 h-6 mx-auto opacity-40" />
            <p>لا توجد اشتراكات تنبيه انخفاض سعر في هذا القسم حالياً.</p>
          </div>
        ) : (
          <div className="divide-y divide-zinc-200/70 dark:divide-zinc-800">
            {filteredPriceAlerts.map((alert) => {
              const productMatch = products.find((p) => p.id === alert.productId);
              const livePrice = productMatch ? productMatch.price : alert.notifiedPrice || alert.initialPrice;
              const referenceOld = Math.max(alert.initialPrice, productMatch?.oldPrice || 0);
              const isDiscountedNow = livePrice < alert.initialPrice;
              const mailtoHref = buildPriceDropMailtoLink({
                email: alert.email,
                customerName: alert.customerName,
                productName: productMatch?.name || alert.productName,
                oldPrice: referenceOld,
                newPrice: livePrice,
                storeName: settings.storeName,
              });

              return (
                <div
                  key={alert.id}
                  className="p-4 sm:px-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="w-14 h-12 rounded-lg overflow-hidden bg-zinc-100 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 shrink-0">
                      <ShoeImage
                        src={productMatch?.imageUrl || alert.productImageUrl}
                        alt={alert.productName}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-sm">
                        <span className="font-bold text-[#0F172A] dark:text-zinc-100">
                          {productMatch?.name || alert.productName}
                        </span>
                        <span className="text-zinc-300 dark:text-zinc-700">·</span>
                        <span className="font-mono-num text-xs text-zinc-600 dark:text-zinc-300">
                          وقت الاشتراك: <strong>{formatEGP(alert.initialPrice)}</strong>
                        </span>
                        <span className="text-zinc-300 dark:text-zinc-700">·</span>
                        <span
                          className={`font-mono-num text-xs font-bold ${
                            isDiscountedNow
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-[#1D3A72] dark:text-[#E6C08A]'
                          }`}
                        >
                          الحالي: {formatEGP(livePrice)}
                          {isDiscountedNow ? ' (مخفض الآن!)' : ''}
                        </span>
                      </div>

                      <p className="text-xs text-zinc-600 dark:text-zinc-400 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span>
                          العميل: <strong className="text-[#0F172A] dark:text-zinc-200">{alert.customerName}</strong>
                        </span>
                        <span>·</span>
                        <span className="font-mono-num">{alert.email}</span>
                        <span>·</span>
                        <span>
                          {alert.targetPrice > 0
                            ? `السعر المستهدف: ${formatEGP(alert.targetPrice)}`
                            : 'أي خصم'}
                        </span>
                        <span>·</span>
                        <span>{formatArabicDate(alert.updatedAt || alert.createdAt)}</span>
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {productMatch && (
                      <button
                        type="button"
                        onClick={() => onEditProduct(productMatch)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs font-semibold text-[#0F172A] dark:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>تعديل السعر</span>
                      </button>
                    )}

                    <a
                      href={mailtoHref}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300 text-xs font-semibold hover:brightness-95 transition-colors whitespace-nowrap"
                    >
                      <Mail className="w-3.5 h-3.5" />
                      <span>فتح بالبريد</span>
                    </a>

                    {alert.status === 'active' ? (
                      <button
                        type="button"
                        disabled={busyPriceAlertId === alert.id}
                        onClick={() => void handleTriggerPriceAlert(alert, livePrice, referenceOld)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1D3A72] hover:bg-[#142B57] text-white text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>إرسال تنبيه الخصم</span>
                      </button>
                    ) : (
                      <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 px-2 whitespace-nowrap">
                        تم الإشعار {alert.emailSent ? '(بريد + موقع)' : '(بالموقع)'} ✓
                      </span>
                    )}

                    <button
                      type="button"
                      disabled={busyPriceAlertId === alert.id}
                      onClick={() => void handleDeletePriceAlert(alert.id)}
                      aria-label="حذف تنبيه السعر"
                      className="p-1.5 text-zinc-400 hover:text-red-600 dark:hover:text-red-400 cursor-pointer disabled:opacity-50"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Section 1: Low-Stock & Out-of-Stock Size Alerts */}
      <div className="bg-brown-surface border border-zinc-200 dark:border-zinc-800 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-zinc-200 dark:border-zinc-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
            <div>
              <h3 className="font-display text-sm sm:text-base font-bold text-[#0F172A] dark:text-zinc-100">
                تنبيهات نقص ونفاد المقاسات بالمخزون
              </h3>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                اعرف المقاسات القريبة من النفاد وعدّل مخزونها بضغطة واحدة
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 p-1 bg-zinc-100 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-lg w-fit">
            {([1, 2, 3] as const).map((val) => (
              <button
                key={val}
                type="button"
                onClick={() => setThreshold(val)}
                className={`px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  threshold === val
                    ? 'bg-white dark:bg-zinc-800 text-[#0F172A] dark:text-zinc-100 shadow-sm'
                    : 'text-zinc-600 dark:text-zinc-400 hover:text-[#0F172A] dark:hover:text-zinc-100'
                }`}
              >
                حد التنبيه ≤ {val}
              </button>
            ))}
          </div>
        </div>

        {lowStockItems.length === 0 ? (
          <div className="p-8 text-center text-sm text-zinc-500 dark:text-zinc-400">
            ممتاز! جميع المقاسات في كل الموديلات متوفرة بكميات أعلى من {threshold} قطعة.
          </div>
        ) : (
          <div className="divide-y divide-zinc-200/70 dark:divide-zinc-800">
            {lowStockItems.map(({ product, outSizes, lowSizes }) => (
              <div
                key={product.id}
                className="p-4 sm:px-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <div className="w-14 h-12 rounded-lg overflow-hidden bg-zinc-100 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 shrink-0">
                    <ShoeImage
                      src={product.imageUrl}
                      alt={product.name}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-sm">
                      <span className="font-bold text-[#0F172A] dark:text-zinc-100">
                        {product.name}
                      </span>
                      {product.sku && (
                        <span className="font-mono-num text-xs text-zinc-500 dark:text-zinc-400">
                          · {product.sku}
                        </span>
                      )}
                      <span className="text-xs text-zinc-500 dark:text-zinc-400">
                        · {CATEGORY_LABELS[product.category]}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
                      {lowSizes.length > 0 && (
                        <span className="text-amber-700 dark:text-amber-400 font-medium">
                          نقص مخزون:{' '}
                          <span className="font-mono-num font-bold">
                            {lowSizes.map((s) => `${s.size} (${s.qty})`).join(' · ')}
                          </span>
                        </span>
                      )}
                      {outSizes.length > 0 && (
                        <span className="text-red-600 dark:text-red-400 font-medium">
                          غير متوفر:{' '}
                          <span className="font-mono-num font-bold">{outSizes.join(' · ')}</span>
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onEditProduct(product)}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 rounded-lg text-xs font-semibold text-[#0F172A] dark:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors shrink-0 cursor-pointer whitespace-nowrap"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>تعديل المخزون</span>
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Section 2: Most-Requested Unavailable Sizes + Customer Restock Waitlist */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Demand Leaderboard */}
        <div className="lg:col-span-4 bg-brown-surface border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 space-y-4">
          <div className="flex items-center gap-2 border-b border-zinc-200/70 dark:border-zinc-800 pb-3">
            <TrendingUp className="w-4 h-4 text-[#1D3A72] dark:text-[#E6C08A]" />
            <h3 className="font-display text-sm font-bold text-[#0F172A] dark:text-zinc-100">
              أكثر المقاسات غير المتوفرة طلباً
            </h3>
          </div>

          {mostRequestedSizes.length === 0 ? (
            <p className="text-xs text-zinc-500 dark:text-zinc-400 py-4 text-center">
              لم يسجّل العملاء طلبات انتظار لمقاسات نافدة بعد.
            </p>
          ) : (
            <div className="space-y-3">
              {mostRequestedSizes.map((item) => {
                const maxCount = mostRequestedSizes[0]?.totalCount || 1;
                const widthPct = Math.max(12, Math.round((item.totalCount / maxCount) * 100));
                return (
                  <div key={item.size} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-[#0F172A] dark:text-zinc-100 font-mono-num">
                        مقاس EU {item.size}
                      </span>
                      <span className="font-mono-num text-zinc-600 dark:text-zinc-300">
                        <strong>{item.totalCount}</strong> طلب ({item.pendingCount} بانتظار)
                      </span>
                    </div>
                    <div className="w-full h-2 bg-zinc-100 dark:bg-zinc-800 rounded-full overflow-hidden">
                      <div
                        style={{ width: `${widthPct}%` }}
                        className="h-full rounded-full bg-gradient-to-l from-[#1D3A72] to-[#2E58A6] dark:from-[#E6C08A] dark:to-[#995422]"
                      />
                    </div>
                    <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                      {item.productsList.join(' · ')}
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Customer Restock Requests List */}
        <div className="lg:col-span-8 bg-brown-surface border border-zinc-200 dark:border-zinc-800 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-zinc-200 dark:border-zinc-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Bell className="w-4 h-4 text-[#1D3A72] dark:text-[#E6C08A]" />
              <div>
                <h3 className="font-display text-sm font-bold text-[#0F172A] dark:text-zinc-100">
                  قائمة انتظار العملاء («أبلغني عند التوفر»)
                </h3>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  تواصل مع العميل عبر واتساب أو أرسل له إشعاراً داخل المتجر فور تجديد المقاس
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1 p-1 bg-zinc-100 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-lg w-fit">
              {(
                [
                  { id: 'pending', label: `بانتظار (${pendingAlertsCount})` },
                  { id: 'notified', label: 'تم إبلاغهم' },
                  { id: 'all', label: 'الكل' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setAlertFilter(tab.id)}
                  className={`px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    alertFilter === tab.id
                      ? 'bg-white dark:bg-zinc-800 text-[#0F172A] dark:text-zinc-100 shadow-sm'
                      : 'text-zinc-600 dark:text-zinc-400 hover:text-[#0F172A] dark:hover:text-zinc-100'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {filteredCustomerAlerts.length === 0 ? (
            <div className="p-8 text-center text-xs text-zinc-500 dark:text-zinc-400 space-y-2">
              <Package className="w-6 h-6 mx-auto opacity-40" />
              <p>لا توجد طلبات تنبيه في هذا القسم حالياً.</p>
            </div>
          ) : (
            <div className="divide-y divide-zinc-200/70 dark:divide-zinc-800">
              {filteredCustomerAlerts.map((alert) => {
                const productMatch = products.find((p) => p.id === alert.productId);
                const liveSizeStock = Number(productMatch?.sizes?.[alert.size] ?? 0);
                const waLink = buildStockRestockWhatsAppLink(alert, settings.storeName);

                return (
                  <div
                    key={alert.id}
                    className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-sm">
                        <span className="font-bold text-[#0F172A] dark:text-zinc-100">
                          {alert.productName}
                        </span>
                        <span className="text-zinc-300 dark:text-zinc-700">·</span>
                        <span className="font-mono-num font-bold text-[#1D3A72] dark:text-[#E6C08A]">
                          مقاس {alert.size}
                        </span>
                        <span className="text-zinc-300 dark:text-zinc-700">·</span>
                        <span
                          className={`text-xs font-semibold ${
                            liveSizeStock > 0
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-red-600 dark:text-red-400'
                          }`}
                        >
                          {liveSizeStock > 0
                            ? `متوفر الآن (${liveSizeStock} قطعة)`
                            : 'ما زال غير متوفر'}
                        </span>
                      </div>
                      <p className="text-xs text-zinc-600 dark:text-zinc-400">
                        العميل: <strong className="text-[#0F172A] dark:text-zinc-200">{alert.customerName}</strong> ·{' '}
                        <span className="font-mono-num">{alert.phone}</span>
                        {alert.email ? ` · ${alert.email}` : ''} · {formatArabicDate(alert.createdAt)}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <a
                        href={waLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors whitespace-nowrap"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        <span>إبلاغ واتساب</span>
                      </a>

                      {alert.status === 'pending' ? (
                        <button
                          type="button"
                          disabled={busyAlertId === alert.id}
                          onClick={() => void handleMarkNotified(alert)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs font-semibold text-[#0F172A] dark:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                          <span>تم الإبلاغ + إشعار</span>
                        </button>
                      ) : (
                        <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 px-2">
                          تم الإبلاغ ✓
                        </span>
                      )}

                      <button
                        type="button"
                        disabled={busyAlertId === alert.id}
                        onClick={() => void handleDeleteAlert(alert.id)}
                        aria-label="حذف طلب التنبيه"
                        className="p-1.5 text-zinc-400 hover:text-red-600 dark:hover:text-red-400 cursor-pointer disabled:opacity-50"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
