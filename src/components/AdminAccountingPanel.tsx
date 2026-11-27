import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Calculator,
  CreditCard,
  Download,
  MapPin,
  Package,
  RotateCcw,
  ShoppingCart,
  Tag,
  TrendingUp,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatArabicDate, getMillis } from '../services/storeService';
import {
  formatEGP,
  getTotalStock,
  ORDER_STATUS_LABELS,
  PAYMENT_METHOD_LABELS,
  RETURN_STATUS_LABELS,
  type Coupon,
  type Order,
  type OrderStatus,
  type PaymentMethod,
  type Product,
  type ReturnRequest,
  type ReturnStatus,
} from '../types/store';

interface AdminAccountingPanelProps {
  orders: Order[];
  returnsList: ReturnRequest[];
  products: Product[];
  coupons: Coupon[];
}

type PeriodFilter = 'all' | 'today' | '7d' | '30d' | 'month';
type LedgerFilter = 'all' | 'orders' | 'returns';

const PERIOD_LABELS: Record<PeriodFilter, string> = {
  all: 'كل الفترات',
  today: 'اليوم',
  '7d': 'آخر 7 أيام',
  '30d': 'آخر 30 يوم',
  month: 'هذا الشهر',
};

function isInPeriod(ts: unknown, period: PeriodFilter): boolean {
  if (period === 'all') return true;
  const ms = getMillis(ts);
  if (!ms) return false;
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  if (period === 'today') return ms >= startOfToday;
  if (period === '7d') return ms >= startOfToday - 6 * 86400000;
  if (period === '30d') return ms >= startOfToday - 29 * 86400000;
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
  return ms >= startOfMonth;
}

export const AdminAccountingPanel: React.FC<AdminAccountingPanelProps> = ({
  orders,
  returnsList,
  products,
  coupons,
}) => {
  const { theme, showToast } = useStore();
  const [period, setPeriod] = useState<PeriodFilter>('all');
  const [ledgerFilter, setLedgerFilter] = useState<LedgerFilter>('all');

  const isDark = theme === 'dark';

  const filteredOrders = useMemo(
    () => orders.filter((o) => isInPeriod(o.createdAt, period)),
    [orders, period]
  );

  const filteredReturns = useMemo(
    () => returnsList.filter((r) => isInPeriod(r.createdAt, period)),
    [returnsList, period]
  );

  const summary = useMemo(() => {
    const activeOrders = filteredOrders.filter((o) => o.status !== 'cancelled');
    const deliveredOrders = filteredOrders.filter((o) => o.status === 'delivered');
    const inProgressOrders = filteredOrders.filter(
      (o) => o.status === 'pending' || o.status === 'processing' || o.status === 'shipped'
    );
    const cancelledOrders = filteredOrders.filter((o) => o.status === 'cancelled');

    const grossSubtotal = activeOrders.reduce((s, o) => s + (Number(o.subtotal) || 0), 0);
    const totalDiscounts = activeOrders.reduce((s, o) => s + (Number(o.discount) || 0), 0);
    const totalShipping = activeOrders.reduce((s, o) => s + (Number(o.shippingFee) || 0), 0);
    const grossRevenue = activeOrders.reduce((s, o) => s + (Number(o.total) || 0), 0);

    const collectedRevenue = deliveredOrders.reduce((s, o) => s + (Number(o.total) || 0), 0);
    const pendingRevenue = inProgressOrders.reduce((s, o) => s + (Number(o.total) || 0), 0);
    const cancelledValue = cancelledOrders.reduce((s, o) => s + (Number(o.total) || 0), 0);

    const completedReturns = filteredReturns.filter((r) => r.status === 'completed');
    const approvedOrReceivedReturns = filteredReturns.filter(
      (r) => r.status === 'approved' || r.status === 'received'
    );
    const refundRequests = filteredReturns.filter((r) => r.requestType === 'refund');
    const exchangeRequests = filteredReturns.filter((r) => r.requestType === 'exchange');

    const completedRefundsAmount = completedReturns.reduce(
      (s, r) => s + (Number(r.refundAmount) || 0),
      0
    );
    const pendingRefundsAmount = approvedOrReceivedReturns.reduce(
      (s, r) => s + (Number(r.refundAmount) || 0),
      0
    );

    const netRevenue = Math.max(0, grossRevenue - completedRefundsAmount);
    const netCollected = Math.max(0, collectedRevenue - completedRefundsAmount);
    const avgOrderValue = activeOrders.length > 0 ? grossRevenue / activeOrders.length : 0;
    const returnRatePct =
      activeOrders.length > 0
        ? Number(((filteredReturns.length / activeOrders.length) * 100).toFixed(1))
        : 0;

    const unitsSold = activeOrders.reduce(
      (sum, o) => sum + o.items.reduce((acc, it) => acc + (Number(it.quantity) || 0), 0),
      0
    );
    const unitsReturned = filteredReturns
      .filter((r) => r.status !== 'rejected')
      .reduce(
        (sum, r) => sum + r.items.reduce((acc, it) => acc + (Number(it.quantity) || 0), 0),
        0
      );

    const couponOrdersCount = activeOrders.filter((o) => Boolean(o.couponCode)).length;

    // Order breakdown by status
    const orderStatuses: OrderStatus[] = ['pending', 'processing', 'shipped', 'delivered', 'cancelled'];
    const ordersByStatus = orderStatuses.map((st) => {
      const subset = filteredOrders.filter((o) => o.status === st);
      const amount = subset.reduce((s, o) => s + (Number(o.total) || 0), 0);
      const pct = filteredOrders.length > 0 ? Math.round((subset.length / filteredOrders.length) * 100) : 0;
      return { status: st, label: ORDER_STATUS_LABELS[st], count: subset.length, amount, pct };
    });

    // Returns breakdown by status
    const returnStatuses: ReturnStatus[] = ['pending', 'approved', 'received', 'completed', 'rejected'];
    const returnsByStatus = returnStatuses.map((st) => {
      const subset = filteredReturns.filter((r) => r.status === st);
      const amount = subset.reduce((s, r) => s + (Number(r.refundAmount) || 0), 0);
      const pct =
        filteredReturns.length > 0 ? Math.round((subset.length / filteredReturns.length) * 100) : 0;
      return { status: st, label: RETURN_STATUS_LABELS[st], count: subset.length, amount, pct };
    });

    // Payment method breakdown (non-cancelled)
    const paymentMethods: PaymentMethod[] = ['cod', 'vodafone_cash', 'instapay'];
    const byPayment = paymentMethods.map((pm) => {
      const subset = activeOrders.filter((o) => o.paymentMethod === pm);
      const amount = subset.reduce((s, o) => s + (Number(o.total) || 0), 0);
      const share = grossRevenue > 0 ? Math.round((amount / grossRevenue) * 100) : 0;
      return { method: pm, label: PAYMENT_METHOD_LABELS[pm], count: subset.length, amount, share };
    });

    // Governorates breakdown
    const govMap = new Map<string, { name: string; count: number; revenue: number; shipping: number }>();
    activeOrders.forEach((o) => {
      const key = o.governorate || 'غير محدد';
      const entry = govMap.get(key) || { name: key, count: 0, revenue: 0, shipping: 0 };
      entry.count += 1;
      entry.revenue += Number(o.total) || 0;
      entry.shipping += Number(o.shippingFee) || 0;
      govMap.set(key, entry);
    });
    const topGovernorates = Array.from(govMap.values())
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 8);

    // Build lookup map of wholesale costPrice per product
    const productCostMap = new Map<string, number>();
    products.forEach((p) => {
      productCostMap.set(p.id, Math.max(0, Number(p.costPrice) || 0));
    });

    // COGS (Cost of Goods Sold) across active (non-cancelled) orders
    const totalCostOfGoodsSold = activeOrders.reduce((sum, o) => {
      return (
        sum +
        o.items.reduce((acc, item) => {
          const unitCost = productCostMap.get(item.productId) ?? 0;
          return acc + unitCost * (Number(item.quantity) || 0);
        }, 0)
      );
    }, 0);

    // Recovered cost from completed returns (excluding rejected)
    const returnedGoodsCost = completedReturns.reduce((sum, r) => {
      return (
        sum +
        r.items.reduce((acc, item) => {
          const unitCost = productCostMap.get(item.productId) ?? 0;
          return acc + unitCost * (Number(item.quantity) || 0);
        }, 0)
      );
    }, 0);

    const netCogs = Math.max(0, totalCostOfGoodsSold - returnedGoodsCost);
    // Product net sales = grossSubtotal - discounts - completedRefundsAmount
    const netProductSales = Math.max(0, grossSubtotal - totalDiscounts - completedRefundsAmount);
    const netProfit = netProductSales - netCogs;
    const profitMarginPct =
      netProductSales > 0 ? Number(((netProfit / netProductSales) * 100).toFixed(1)) : 0;

    // Top products by revenue, units & profit
    const prodMap = new Map<
      string,
      { productId: string; name: string; units: number; revenue: number; cost: number; profit: number }
    >();
    activeOrders.forEach((o) => {
      o.items.forEach((item) => {
        const unitCost = productCostMap.get(item.productId) ?? 0;
        const qty = Number(item.quantity) || 0;
        const rev = (Number(item.price) || 0) * qty;
        const cost = unitCost * qty;
        const entry = prodMap.get(item.productId) || {
          productId: item.productId,
          name: item.name,
          units: 0,
          revenue: 0,
          cost: 0,
          profit: 0,
        };
        entry.units += qty;
        entry.revenue += rev;
        entry.cost += cost;
        entry.profit += rev - cost;
        prodMap.set(item.productId, entry);
      });
    });
    const topProducts = Array.from(prodMap.values())
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 8);

    // Inventory & Catalog counts (always current live snapshot)
    const publishedProductsCount = products.filter((p) => p.isPublished).length;
    const draftProductsCount = products.length - publishedProductsCount;
    const totalInventoryUnits = products.reduce((s, p) => s + getTotalStock(p.sizes), 0);
    const totalInventoryValue = products.reduce(
      (s, p) => s + getTotalStock(p.sizes) * (Number(p.price) || 0),
      0
    );
    const totalInventoryCostValue = products.reduce(
      (s, p) => s + getTotalStock(p.sizes) * Math.max(0, Number(p.costPrice) || 0),
      0
    );
    const outOfStockProductsCount = products.filter((p) => getTotalStock(p.sizes) === 0).length;
    const activeCouponsCount = coupons.filter((c) => c.active).length;

    return {
      totalOrdersCount: filteredOrders.length,
      activeOrdersCount: activeOrders.length,
      deliveredOrdersCount: deliveredOrders.length,
      inProgressOrdersCount: inProgressOrders.length,
      cancelledOrdersCount: cancelledOrders.length,
      grossSubtotal,
      totalDiscounts,
      totalShipping,
      grossRevenue,
      collectedRevenue,
      pendingRevenue,
      cancelledValue,
      totalReturnsCount: filteredReturns.length,
      refundRequestsCount: refundRequests.length,
      exchangeRequestsCount: exchangeRequests.length,
      completedRefundsAmount,
      pendingRefundsAmount,
      netRevenue,
      netCollected,
      netCogs,
      netProfit,
      profitMarginPct,
      avgOrderValue,
      returnRatePct,
      unitsSold,
      unitsReturned,
      couponOrdersCount,
      ordersByStatus,
      returnsByStatus,
      byPayment,
      topGovernorates,
      topProducts,
      publishedProductsCount,
      draftProductsCount,
      totalInventoryUnits,
      totalInventoryValue,
      totalInventoryCostValue,
      outOfStockProductsCount,
      activeCouponsCount,
    };
  }, [filteredOrders, filteredReturns, products, coupons]);

  // Combined financial ledger (orders + returns sorted newest first)
  const ledgerRows = useMemo(() => {
    type LedgerRow = {
      id: string;
      kind: 'order' | 'return';
      refNumber: string;
      customerName: string;
      details: string;
      statusLabel: string;
      amount: number;
      direction: 'in' | 'out' | 'neutral';
      timestamp: number;
      createdAt: unknown;
    };

    const rows: LedgerRow[] = [];

    if (ledgerFilter === 'all' || ledgerFilter === 'orders') {
      filteredOrders.forEach((o) => {
        rows.push({
          id: `ord-${o.id}`,
          kind: 'order',
          refNumber: `#${o.orderNumber}`,
          customerName: o.customerName,
          details: `${o.governorate} · ${PAYMENT_METHOD_LABELS[o.paymentMethod]} · شحن ${formatEGP(o.shippingFee)}`,
          statusLabel: ORDER_STATUS_LABELS[o.status],
          amount: Number(o.total) || 0,
          direction: o.status === 'cancelled' ? 'neutral' : 'in',
          timestamp: getMillis(o.createdAt),
          createdAt: o.createdAt,
        });
      });
    }

    if (ledgerFilter === 'all' || ledgerFilter === 'returns') {
      filteredReturns.forEach((r) => {
        rows.push({
          id: `ret-${r.id}`,
          kind: 'return',
          refNumber: `#${r.returnNumber}`,
          customerName: r.customerName,
          details: `طلب #${r.orderNumber} · ${r.requestType === 'refund' ? 'استرجاع مالي' : 'استبدال'}`,
          statusLabel: RETURN_STATUS_LABELS[r.status],
          amount: Number(r.refundAmount) || 0,
          direction: r.status === 'rejected' || r.refundAmount <= 0 ? 'neutral' : 'out',
          timestamp: getMillis(r.createdAt),
          createdAt: r.createdAt,
        });
      });
    }

    return rows.sort((a, b) => b.timestamp - a.timestamp).slice(0, 40);
  }, [filteredOrders, filteredReturns, ledgerFilter]);

  const financialChartData = useMemo(
    () => [
      { name: 'إجمالي المبيعات', value: summary.grossRevenue, fill: isDark ? '#E6C08A' : '#1D3A72' },
      { name: 'صافي الربح', value: Math.max(0, summary.netProfit), fill: isDark ? '#34D399' : '#059669' },
      { name: 'تكلفة البضاعة', value: summary.netCogs, fill: isDark ? '#B08968' : '#6B4E38' },
      { name: 'محصّل (مسلّم)', value: summary.collectedRevenue, fill: isDark ? '#E0A974' : '#2A5096' },
      { name: 'قيد التحصيل', value: summary.pendingRevenue, fill: isDark ? '#FBBF24' : '#D97706' },
      { name: 'مبالغ مستردة', value: summary.completedRefundsAmount, fill: isDark ? '#F87171' : '#DC2626' },
    ],
    [summary, isDark]
  );

  const handleExportCsv = () => {
    try {
      const headers = ['النوع', 'الرقم المرجعي', 'العميل', 'التفاصيل', 'الحالة', 'المبلغ (ج.م)', 'التاريخ'];
      const csvRows = [
        headers.join(','),
        ...ledgerRows.map((row) => {
          const signedAmount =
            row.direction === 'out'
              ? -row.amount
              : row.direction === 'neutral'
                ? 0
                : row.amount;
          return [
            row.kind === 'order' ? 'طلب بيع' : 'مرتجع / استبدال',
            row.refNumber,
            row.customerName,
            row.details,
            row.statusLabel,
            String(signedAmount),
            formatArabicDate(row.createdAt),
          ]
            .map((cell) => `"${String(cell).replace(/"/g, '""')}"`)
            .join(',');
        }),
      ];

      const blob = new Blob(['\uFEFF' + csvRows.join('\n')], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `new-shoes-accounting-${period}-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showToast('تم تصدير التقرير المالي (CSV) بنجاح');
    } catch {
      showToast('تعذر تصدير الملف حالياً', 'error');
    }
  };

  const gridStroke = isDark ? '#3B271A' : '#E4D2BC';
  const tickColor = isDark ? '#BFA388' : '#7C5D43';

  return (
    <div className="space-y-6">
      {/* Header + Period Filter + CSV Export */}
      <div className="bg-brown-surface border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Calculator className="w-5 h-5 text-[#1D3A72] dark:text-[#E6C08A] shrink-0" />
            <h2 className="font-display text-lg sm:text-xl font-bold text-[#0F172A] dark:text-zinc-100">
              الحسابات وصافي الربح والتقارير الشاملة
            </h2>
          </div>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            متابعة لحظية لصافي الربح الحقيقي (بعد خصم سعر التكلفة)، المحصّل، المرتجعات، الشحن، والخصومات.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 p-1 bg-zinc-100 dark:bg-zinc-950 border border-zinc-200/70 dark:border-zinc-800 rounded-lg overflow-x-auto">
            {(['all', 'today', '7d', '30d', 'month'] as PeriodFilter[]).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPeriod(p)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  period === p
                    ? 'bg-white dark:bg-zinc-800 text-[#0F172A] dark:text-zinc-100 shadow-sm'
                    : 'text-zinc-600 dark:text-zinc-400 hover:text-[#0F172A] dark:hover:text-zinc-100'
                }`}
              >
                {PERIOD_LABELS[p]}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-brown-cta text-white dark:text-[#0B101B] text-xs font-semibold rounded-lg transition-all whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>تصدير التقرير CSV</span>
          </button>
        </div>
      </div>

      {/* Executive Financial Accounting Grid (Net Profit, COGS & Key Figures) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-brown-surface border border-emerald-200/80 dark:border-emerald-900/60 rounded-xl p-5 space-y-1.5">
          <span className="text-xs text-zinc-500 dark:text-zinc-400">صافي الربح التقديري</span>
          <p
            className={`font-mono-num text-xl sm:text-2xl font-bold ${
              summary.netProfit >= 0
                ? 'text-emerald-700 dark:text-emerald-400'
                : 'text-red-600 dark:text-red-400'
            }`}
          >
            {formatEGP(summary.netProfit)}
          </p>
          <p className="text-[11px] text-zinc-500 dark:text-zinc-400 font-mono-num">
            هامش الربح: {summary.profitMarginPct}%
          </p>
        </div>

        <div className="bg-brown-surface border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 space-y-1.5">
          <span className="text-xs text-zinc-500 dark:text-zinc-400">تكلفة البضاعة المباعة (الجملة)</span>
          <p className="font-mono-num text-xl sm:text-2xl font-bold text-[#142B57] dark:text-[#E6C08A]">
            {formatEGP(summary.netCogs)}
          </p>
          <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
            محسوبة من سعر التكلفة لكل حذاء
          </p>
        </div>

        <div className="bg-brown-surface border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 space-y-1.5">
          <span className="text-xs text-zinc-500 dark:text-zinc-400">صافي الإيرادات الفعلية</span>
          <p className="font-mono-num text-xl sm:text-2xl font-bold text-[#1D3A72] dark:text-[#E0A974]">
            {formatEGP(summary.netRevenue)}
          </p>
          <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
            بعد خصم المرتجعات المكتملة
          </p>
        </div>

        <div className="bg-brown-surface border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 space-y-1.5">
          <span className="text-xs text-zinc-500 dark:text-zinc-400">المحصّل فعلياً (تم تسليمها)</span>
          <p className="font-mono-num text-xl sm:text-2xl font-bold text-emerald-700 dark:text-emerald-400">
            {formatEGP(summary.netCollected)}
          </p>
          <p className="text-[11px] text-zinc-500 dark:text-zinc-400 font-mono-num">
            من {summary.deliveredOrdersCount} طلب مسلّم
          </p>
        </div>

        <div className="bg-brown-surface border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 space-y-1.5">
          <span className="text-xs text-zinc-500 dark:text-zinc-400">مبالغ قيد التحصيل</span>
          <p className="font-mono-num text-lg sm:text-xl font-bold text-amber-700 dark:text-amber-400">
            {formatEGP(summary.pendingRevenue)}
          </p>
          <p className="text-[11px] text-zinc-500 dark:text-zinc-400 font-mono-num">
            {summary.inProgressOrdersCount} طلب جاري تجهيزه أو شحنه
          </p>
        </div>

        <div className="bg-brown-surface border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 space-y-1.5">
          <span className="text-xs text-zinc-500 dark:text-zinc-400">المبالغ المستردة للمرتجعات</span>
          <p className="font-mono-num text-lg sm:text-xl font-bold text-red-600 dark:text-red-400">
            {formatEGP(summary.completedRefundsAmount)}
          </p>
          <p className="text-[11px] text-zinc-500 dark:text-zinc-400 font-mono-num">
            معلّق للاسترداد: {formatEGP(summary.pendingRefundsAmount)}
          </p>
        </div>

        <div className="bg-brown-surface border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 space-y-1.5">
          <span className="text-xs text-zinc-500 dark:text-zinc-400">متوسط قيمة الطلب</span>
          <p className="font-mono-num text-lg sm:text-xl font-bold text-[#0F172A] dark:text-zinc-100">
            {formatEGP(summary.avgOrderValue)}
          </p>
          <p className="text-[11px] text-zinc-500 dark:text-zinc-400 font-mono-num">
            {summary.unitsSold} قطعة مباعة · خصومات {formatEGP(summary.totalDiscounts)}
          </p>
        </div>

        <div className="bg-brown-surface border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 space-y-1.5">
          <span className="text-xs text-zinc-500 dark:text-zinc-400">قيمة المخزون (سوق / تكلفة)</span>
          <p className="font-mono-num text-lg sm:text-xl font-bold text-[#0F172A] dark:text-zinc-100">
            {formatEGP(summary.totalInventoryValue)}
          </p>
          <p className="text-[11px] text-zinc-500 dark:text-zinc-400 font-mono-num">
            التكلفة: {formatEGP(summary.totalInventoryCostValue)} ({summary.totalInventoryUnits} قطعة)
          </p>
        </div>
      </div>

      {/* Complete Counts: Orders + Returns + Store Inventory & Coupons */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Orders Breakdown by Status */}
        <div className="glass-card rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-zinc-100 dark:border-zinc-800 pb-3">
            <div className="flex items-center gap-2">
              <ShoppingCart className="w-4 h-4 text-[#1D3A72] dark:text-blue-400" />
              <h3 className="font-display text-sm font-bold text-[#0F172A] dark:text-zinc-100">
                أعداد وحسابات الطلبات
              </h3>
            </div>
            <span className="font-mono-num text-xs font-bold text-[#0F172A] dark:text-zinc-100">
              {summary.totalOrdersCount} طلب
            </span>
          </div>

          <div className="space-y-3">
            {summary.ordersByStatus.map((row) => (
              <div key={row.status} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-zinc-700 dark:text-zinc-300 font-medium">
                    {row.label}
                  </span>
                  <div className="flex items-center gap-2 font-mono-num">
                    <span className="font-bold text-[#0F172A] dark:text-zinc-100">
                      {row.count}
                    </span>
                    <span className="text-zinc-400">·</span>
                    <span className="text-zinc-600 dark:text-zinc-400">
                      {formatEGP(row.amount)}
                    </span>
                  </div>
                </div>
                <div className="w-full h-1.5 bg-zinc-100 dark:bg-zinc-800 rounded-full overflow-hidden">
                  <div
                    style={{ width: `${row.pct}%` }}
                    className={`h-full rounded-full ${
                      row.status === 'delivered'
                        ? 'bg-emerald-500'
                        : row.status === 'cancelled'
                          ? 'bg-red-500'
                          : row.status === 'shipped'
                            ? 'bg-blue-500'
                            : row.status === 'processing'
                              ? 'bg-indigo-500'
                              : 'bg-amber-500'
                    }`}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Returns & Exchanges Breakdown */}
        <div className="glass-card rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-zinc-100 dark:border-zinc-800 pb-3">
            <div className="flex items-center gap-2">
              <RotateCcw className="w-4 h-4 text-red-600 dark:text-red-400" />
              <h3 className="font-display text-sm font-bold text-[#0F172A] dark:text-zinc-100">
                أعداد وحسابات المرتجعات
              </h3>
            </div>
            <span className="font-mono-num text-xs font-bold text-[#0F172A] dark:text-zinc-100">
              {summary.totalReturnsCount} طلب ({summary.returnRatePct}%)
            </span>
          </div>

          <div className="flex items-center justify-between text-xs text-zinc-600 dark:text-zinc-400 pb-2 border-b border-zinc-100 dark:border-zinc-800">
            <span>
              استبدال:{' '}
              <strong className="font-mono-num text-[#0F172A] dark:text-zinc-100">
                {summary.exchangeRequestsCount}
              </strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              استرجاع مالي:{' '}
              <strong className="font-mono-num text-[#0F172A] dark:text-zinc-100">
                {summary.refundRequestsCount}
              </strong>
            </span>
          </div>

          <div className="space-y-3">
            {summary.returnsByStatus.map((row) => (
              <div key={row.status} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-zinc-700 dark:text-zinc-300 font-medium truncate">
                    {row.label}
                  </span>
                  <div className="flex items-center gap-2 font-mono-num shrink-0">
                    <span className="font-bold text-[#0F172A] dark:text-zinc-100">
                      {row.count}
                    </span>
                    <span className="text-zinc-400">·</span>
                    <span className="text-zinc-600 dark:text-zinc-400">
                      {formatEGP(row.amount)}
                    </span>
                  </div>
                </div>
                <div className="w-full h-1.5 bg-zinc-100 dark:bg-zinc-800 rounded-full overflow-hidden">
                  <div
                    style={{ width: `${row.pct}%` }}
                    className={`h-full rounded-full ${
                      row.status === 'completed'
                        ? 'bg-emerald-500'
                        : row.status === 'rejected'
                          ? 'bg-red-500'
                          : row.status === 'received'
                            ? 'bg-blue-500'
                            : row.status === 'approved'
                              ? 'bg-indigo-500'
                              : 'bg-amber-500'
                    }`}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Products, Stock & Coupons Complete Inventory Counts */}
        <div className="glass-card rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-zinc-100 dark:border-zinc-800 pb-3">
            <div className="flex items-center gap-2">
              <Package className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <h3 className="font-display text-sm font-bold text-[#0F172A] dark:text-zinc-100">
                جرد المنتجات والمخزون والكوبونات
              </h3>
            </div>
          </div>

          <div className="divide-y divide-zinc-100 dark:divide-zinc-800 text-xs">
            <div className="py-2.5 flex items-center justify-between">
              <span className="text-zinc-600 dark:text-zinc-400">إجمالي الموديلات المسجلة</span>
              <span className="font-mono-num font-bold text-[#0F172A] dark:text-zinc-100">
                {products.length} موديل
              </span>
            </div>
            <div className="py-2.5 flex items-center justify-between">
              <span className="text-zinc-600 dark:text-zinc-400">منشورة / مسودات مخفية</span>
              <span className="font-mono-num font-semibold text-[#0F172A] dark:text-zinc-100">
                {summary.publishedProductsCount} منشور · {summary.draftProductsCount} مسودة
              </span>
            </div>
            <div className="py-2.5 flex items-center justify-between">
              <span className="text-zinc-600 dark:text-zinc-400">إجمالي القطع بالمخزون الحالي</span>
              <span className="font-mono-num font-bold text-[#0F172A] dark:text-zinc-100">
                {summary.totalInventoryUnits} قطعة
              </span>
            </div>
            <div className="py-2.5 flex items-center justify-between">
              <span className="text-zinc-600 dark:text-zinc-400">موديلات نفد مخزونها</span>
              <span
                className={`font-mono-num font-bold ${
                  summary.outOfStockProductsCount > 0
                    ? 'text-red-600 dark:text-red-400'
                    : 'text-emerald-700 dark:text-emerald-400'
                }`}
              >
                {summary.outOfStockProductsCount} موديل
              </span>
            </div>
            <div className="py-2.5 flex items-center justify-between">
              <span className="text-zinc-600 dark:text-zinc-400 inline-flex items-center gap-1.5">
                <Tag className="w-3.5 h-3.5 text-zinc-400" />
                كوبونات الخصم الفعالة
              </span>
              <span className="font-mono-num font-bold text-[#0F172A] dark:text-zinc-100">
                {summary.activeCouponsCount} / {coupons.length}
              </span>
            </div>
            <div className="py-2.5 flex items-center justify-between">
              <span className="text-zinc-600 dark:text-zinc-400">قيمة الطلبات الملغاة</span>
              <span className="font-mono-num font-semibold text-zinc-500 dark:text-zinc-400">
                {formatEGP(summary.cancelledValue)} ({summary.cancelledOrdersCount})
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Financial Comparison Chart + Payment Methods */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 glass-card rounded-2xl p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-[#1D3A72] dark:text-blue-400" />
              <h3 className="font-display text-sm font-bold text-[#0F172A] dark:text-zinc-100">
                مقارنة التدفقات المالية (ج.م)
              </h3>
            </div>
            <span className="text-xs text-zinc-500 dark:text-zinc-400">{PERIOD_LABELS[period]}</span>
          </div>

          <div dir="ltr" className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={financialChartData}
                margin={{ top: 8, right: 12, left: 4, bottom: 8 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 11, fill: tickColor }}
                  axisLine={{ stroke: gridStroke }}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: tickColor }}
                  axisLine={false}
                  tickLine={false}
                  width={56}
                  tickFormatter={(v: number) =>
                    v >= 1000 ? `${(v / 1000).toFixed(v % 1000 === 0 ? 0 : 1)}k` : String(v)
                  }
                />
                <Tooltip
                  cursor={{ fill: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(17,17,17,0.04)' }}
                  formatter={(value) => [formatEGP(Number(value) || 0), 'القيمة']}
                  contentStyle={{
                    backgroundColor: isDark ? '#18181B' : '#FFFFFF',
                    borderColor: isDark ? '#3F3F46' : '#E4E4E7',
                    borderRadius: 8,
                    fontSize: 12,
                  }}
                />
                <Bar dataKey="value" radius={[6, 6, 0, 0]} maxBarSize={44}>
                  {financialChartData.map((entry) => (
                    <Cell key={entry.name} fill={entry.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Payment Methods Breakdown */}
        <div className="lg:col-span-5 glass-card rounded-2xl p-5 sm:p-6 space-y-4">
          <div className="flex items-center gap-2 border-b border-zinc-100 dark:border-zinc-800 pb-3">
            <CreditCard className="w-4 h-4 text-[#1D3A72] dark:text-blue-400" />
            <h3 className="font-display text-sm font-bold text-[#0F172A] dark:text-zinc-100">
              الحسابات حسب طريقة الدفع
            </h3>
          </div>

          <div className="space-y-4">
            {summary.byPayment.map((pm) => (
              <div key={pm.method} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#0F172A] dark:text-zinc-100">
                    {pm.label}
                  </span>
                  <span className="font-mono-num text-zinc-600 dark:text-zinc-300">
                    <strong className="text-[#0F172A] dark:text-zinc-100">
                      {formatEGP(pm.amount)}
                    </strong>{' '}
                    ({pm.count} طلب · {pm.share}%)
                  </span>
                </div>
                <div className="w-full h-2 bg-zinc-100 dark:bg-zinc-800 rounded-full overflow-hidden">
                  <div
                    style={{ width: `${pm.share}%` }}
                    className={`h-full rounded-full ${
                      pm.method === 'cod'
                        ? 'bg-[#0F172A] dark:bg-zinc-200'
                        : pm.method === 'vodafone_cash'
                          ? 'bg-red-600'
                          : 'bg-[#1D3A72]'
                    }`}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="pt-3 border-t border-zinc-100 dark:border-zinc-800 space-y-1.5 text-xs">
            <div className="flex justify-between text-zinc-600 dark:text-zinc-400">
              <span>إجمالي قيمة المنتجات (قبل الخصم والشحن)</span>
              <span className="font-mono-num font-semibold text-[#0F172A] dark:text-zinc-100">
                {formatEGP(summary.grossSubtotal)}
              </span>
            </div>
            <div className="flex justify-between text-zinc-600 dark:text-zinc-400">
              <span>+ مصاريف الشحن المحسوبة</span>
              <span className="font-mono-num font-semibold text-[#0F172A] dark:text-zinc-100">
                {formatEGP(summary.totalShipping)}
              </span>
            </div>
            <div className="flex justify-between text-zinc-600 dark:text-zinc-400">
              <span>− خصومات الكوبونات</span>
              <span className="font-mono-num font-semibold text-amber-700 dark:text-amber-400">
                - {formatEGP(summary.totalDiscounts)}
              </span>
            </div>
            <div className="flex justify-between text-zinc-600 dark:text-zinc-400">
              <span>− مرتجعات مستردة مكتملة</span>
              <span className="font-mono-num font-semibold text-red-600 dark:text-red-400">
                - {formatEGP(summary.completedRefundsAmount)}
              </span>
            </div>
            <div className="flex justify-between text-zinc-600 dark:text-zinc-400">
              <span>− تكلفة البضاعة المباعة (سعر الجملة)</span>
              <span className="font-mono-num font-semibold text-[#1D3A72] dark:text-[#E6C08A]">
                - {formatEGP(summary.netCogs)}
              </span>
            </div>
            <div className="flex justify-between font-bold text-sm text-[#0F172A] dark:text-zinc-100 pt-2 border-t border-zinc-200 dark:border-zinc-800">
              <span>صافي الربح التقديري (بدون الشحن)</span>
              <span className="font-mono-num text-emerald-700 dark:text-emerald-400">
                {formatEGP(summary.netProfit)} ({summary.profitMarginPct}%)
              </span>
            </div>
            <div className="flex justify-between font-bold text-sm text-[#0F172A] dark:text-zinc-100 pt-1">
              <span>الصافي المحاسبي للإيرادات</span>
              <span className="font-mono-num text-[#1D3A72] dark:text-[#E6C08A]">
                {formatEGP(summary.netRevenue)}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Top Products & Top Governorates Tables */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Top Products */}
        <div className="glass-card rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-zinc-100 dark:border-zinc-800 flex items-center justify-between">
            <h3 className="font-display text-sm font-bold text-[#0F172A] dark:text-zinc-100">
              أكثر الأحذية مبيعاً وإيراداً
            </h3>
            <span className="text-xs text-zinc-500 dark:text-zinc-400">أعلى 8 موديلات</span>
          </div>
          {summary.topProducts.length === 0 ? (
            <div className="p-8 text-center text-xs text-zinc-500 dark:text-zinc-400">
              لا توجد مبيعات مسجلة في هذه الفترة بعد.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-right">
                <thead className="bg-zinc-50 dark:bg-zinc-950 text-zinc-500 dark:text-zinc-400 border-b border-zinc-200 dark:border-zinc-800">
                  <tr>
                    <th className="py-2.5 px-4 font-semibold">المنتج</th>
                    <th className="py-2.5 px-4 font-semibold">القطع</th>
                    <th className="py-2.5 px-4 font-semibold">الإيراد</th>
                    <th className="py-2.5 px-4 font-semibold">صافي الربح</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                  {summary.topProducts.map((p) => (
                    <tr key={p.productId}>
                      <td className="py-2.5 px-4 font-medium text-[#0F172A] dark:text-zinc-100">
                        {p.name}
                      </td>
                      <td className="py-2.5 px-4 font-mono-num text-zinc-600 dark:text-zinc-300">
                        {p.units}
                      </td>
                      <td className="py-2.5 px-4 font-mono-num font-bold text-[#0F172A] dark:text-zinc-100">
                        {formatEGP(p.revenue)}
                      </td>
                      <td className="py-2.5 px-4 font-mono-num font-bold text-emerald-700 dark:text-emerald-400">
                        {formatEGP(p.profit)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Top Governorates */}
        <div className="glass-card rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-zinc-100 dark:border-zinc-800 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <MapPin className="w-4 h-4 text-[#1D3A72] dark:text-blue-400" />
              <h3 className="font-display text-sm font-bold text-[#0F172A] dark:text-zinc-100">
                المبيعات والشحن حسب المحافظة
              </h3>
            </div>
            <span className="text-xs text-zinc-500 dark:text-zinc-400">أعلى المحافظات</span>
          </div>
          {summary.topGovernorates.length === 0 ? (
            <div className="p-8 text-center text-xs text-zinc-500 dark:text-zinc-400">
              لا توجد طلبات مسجلة في هذه الفترة بعد.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-right">
                <thead className="bg-zinc-50 dark:bg-zinc-950 text-zinc-500 dark:text-zinc-400 border-b border-zinc-200 dark:border-zinc-800">
                  <tr>
                    <th className="py-2.5 px-4 font-semibold">المحافظة / المنطقة</th>
                    <th className="py-2.5 px-4 font-semibold">الطلبات</th>
                    <th className="py-2.5 px-4 font-semibold">الشحن</th>
                    <th className="py-2.5 px-4 font-semibold">الإجمالي</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                  {summary.topGovernorates.map((g) => (
                    <tr key={g.name}>
                      <td className="py-2.5 px-4 font-medium text-[#0F172A] dark:text-zinc-100">
                        {g.name}
                      </td>
                      <td className="py-2.5 px-4 font-mono-num text-zinc-600 dark:text-zinc-300">
                        {g.count}
                      </td>
                      <td className="py-2.5 px-4 font-mono-num text-zinc-600 dark:text-zinc-300">
                        {formatEGP(g.shipping)}
                      </td>
                      <td className="py-2.5 px-4 font-mono-num font-bold text-[#0F172A] dark:text-zinc-100">
                        {formatEGP(g.revenue)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Unified Financial Ledger (Orders & Returns) */}
      <div className="glass-card rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-zinc-200 dark:border-zinc-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-sm font-bold text-[#0F172A] dark:text-zinc-100">
              دفتر العمليات المالية (الطلبات والمرتجعات)
            </h3>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              سجل موحّد لآخر 40 حركة مالية في الفترة المحددة
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 bg-zinc-100 dark:bg-zinc-950 border border-zinc-200/70 dark:border-zinc-800 rounded-lg w-fit">
            {(
              [
                { id: 'all', label: 'الكل' },
                { id: 'orders', label: 'الطلبات فقط' },
                { id: 'returns', label: 'المرتجعات فقط' },
              ] as { id: LedgerFilter; label: string }[]
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setLedgerFilter(tab.id)}
                className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  ledgerFilter === tab.id
                    ? 'bg-white dark:bg-zinc-800 text-[#0F172A] dark:text-zinc-100 shadow-sm'
                    : 'text-zinc-600 dark:text-zinc-400 hover:text-[#0F172A] dark:hover:text-zinc-100'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {ledgerRows.length === 0 ? (
          <div className="p-8 text-center text-xs text-zinc-500 dark:text-zinc-400">
            لا توجد عمليات مالية مسجلة ضمن الفلتر الحالي.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-right">
              <thead className="bg-zinc-50 dark:bg-zinc-950 text-zinc-500 dark:text-zinc-400 border-b border-zinc-200 dark:border-zinc-800">
                <tr>
                  <th className="py-3 px-4 font-semibold">المرجع</th>
                  <th className="py-3 px-4 font-semibold">العميل</th>
                  <th className="py-3 px-4 font-semibold">التفاصيل</th>
                  <th className="py-3 px-4 font-semibold">الحالة</th>
                  <th className="py-3 px-4 font-semibold">القيمة</th>
                  <th className="py-3 px-4 font-semibold">التاريخ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                {ledgerRows.map((row) => (
                  <tr key={row.id} className="hover:bg-zinc-50 dark:hover:bg-zinc-800/40">
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span className="font-mono-num font-bold text-[#0F172A] dark:text-zinc-100">
                        {row.refNumber}
                      </span>
                      <span className="text-zinc-400 mx-1">·</span>
                      <span
                        className={
                          row.kind === 'order'
                            ? 'text-[#1D3A72] dark:text-blue-400 font-medium'
                            : 'text-red-600 dark:text-red-400 font-medium'
                        }
                      >
                        {row.kind === 'order' ? 'بيع' : 'مرتجع'}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-medium text-[#0F172A] dark:text-zinc-100 whitespace-nowrap">
                      {row.customerName}
                    </td>
                    <td className="py-3 px-4 text-zinc-600 dark:text-zinc-400">{row.details}</td>
                    <td className="py-3 px-4 text-zinc-700 dark:text-zinc-300 whitespace-nowrap">
                      {row.statusLabel}
                    </td>
                    <td className="py-3 px-4 font-mono-num font-bold whitespace-nowrap">
                      {row.direction === 'in' && (
                        <span className="text-emerald-700 dark:text-emerald-400">
                          + {formatEGP(row.amount)}
                        </span>
                      )}
                      {row.direction === 'out' && (
                        <span className="text-red-600 dark:text-red-400">
                          - {formatEGP(row.amount)}
                        </span>
                      )}
                      {row.direction === 'neutral' && (
                        <span className="text-zinc-400">{formatEGP(row.amount)}</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-zinc-500 dark:text-zinc-400 whitespace-nowrap">
                      {formatArabicDate(row.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
