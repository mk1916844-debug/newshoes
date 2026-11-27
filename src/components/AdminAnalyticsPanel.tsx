import React, { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  BarChart3,
  CalendarRange,
  ChevronDown,
  ChevronUp,
  Layers,
  Percent,
  TrendingUp,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { getMillis } from '../services/storeService';
import {
  CATEGORY_LABELS,
  formatEGP,
  type Order,
  type Product,
  type ReturnRequest,
  type ShoeCategory,
} from '../types/store';

interface AdminAnalyticsPanelProps {
  orders: Order[];
  products: Product[];
  returnsList: ReturnRequest[];
}

type ViewMode = 'monthly' | 'daily';
type MonthlyRange = 6 | 12;
type RangeDays = 7 | 14 | 30;

interface MonthlyDatum {
  monthKey: string;
  shortLabel: string;
  fullMonthLabel: string;
  grossSales: number;
  netProductSales: number;
  cogs: number;
  refunds: number;
  netProfit: number;
  profitMarginPct: number;
  ordersCount: number;
  unitsSold: number;
}

interface CategoryProfitDatum {
  category: ShoeCategory;
  label: string;
  revenue: number;
  cost: number;
  profit: number;
  marginPct: number;
  units: number;
}

interface DailyDatum {
  dateKey: string;
  shortLabel: string;
  fullDateLabel: string;
  sales: number;
  ordersCount: number;
  cancelledCount: number;
}

function toLocalDateKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function toLocalMonthKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

interface MonthlyTooltipProps {
  active?: boolean;
  payload?: { payload?: MonthlyDatum }[];
  mode: 'sales_profit' | 'margin';
}

const MonthlyTooltip: React.FC<MonthlyTooltipProps> = ({ active, payload, mode }) => {
  if (!active || !payload || payload.length === 0 || !payload[0]?.payload) {
    return null;
  }
  const d = payload[0].payload;
  return (
    <div
      dir="rtl"
      className="glass-modal rounded-xl px-3.5 py-3 shadow-lg text-right space-y-1.5 min-w-[205px]"
    >
      <p className="text-xs font-bold text-[#0F172A] dark:text-zinc-100 border-b border-zinc-200/70 dark:border-white/10 pb-1">
        {d.fullMonthLabel}
      </p>
      {mode === 'sales_profit' ? (
        <div className="space-y-1 text-xs">
          <div className="flex items-center justify-between gap-4">
            <span className="text-zinc-600 dark:text-zinc-400">حجم المبيعات:</span>
            <span className="font-mono-num font-bold text-[#1D3A72] dark:text-[#E6C08A]">
              {formatEGP(d.grossSales)}
            </span>
          </div>
          <div className="flex items-center justify-between gap-4">
            <span className="text-zinc-600 dark:text-zinc-400">تكلفة البضاعة:</span>
            <span className="font-mono-num font-medium text-zinc-700 dark:text-zinc-300">
              {formatEGP(d.cogs)}
            </span>
          </div>
          {d.refunds > 0 && (
            <div className="flex items-center justify-between gap-4">
              <span className="text-zinc-600 dark:text-zinc-400">المرتجعات:</span>
              <span className="font-mono-num font-medium text-red-600 dark:text-red-400">
                -{formatEGP(d.refunds)}
              </span>
            </div>
          )}
          <div className="flex items-center justify-between gap-4 pt-1 border-t border-zinc-200/70 dark:border-white/10">
            <span className="font-semibold text-zinc-700 dark:text-zinc-200">صافي الربح:</span>
            <span
              className={`font-mono-num font-bold ${
                d.netProfit >= 0
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : 'text-red-600 dark:text-red-400'
              }`}
            >
              {formatEGP(d.netProfit)}
            </span>
          </div>
          <div className="flex items-center justify-between gap-4 text-[11px] text-zinc-500 dark:text-zinc-400">
            <span>الطلبات ({d.ordersCount}) · القطع ({d.unitsSold})</span>
            <span className="font-mono-num font-semibold text-emerald-700 dark:text-emerald-400">
              {d.profitMarginPct}%
            </span>
          </div>
        </div>
      ) : (
        <div className="space-y-1 text-xs">
          <div className="flex items-center justify-between gap-4">
            <span className="text-zinc-600 dark:text-zinc-400">نسبة صافي الربح:</span>
            <span
              className={`font-mono-num text-sm font-bold ${
                d.profitMarginPct >= 0
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : 'text-red-600 dark:text-red-400'
              }`}
            >
              {d.profitMarginPct}%
            </span>
          </div>
          <div className="flex items-center justify-between gap-4">
            <span className="text-zinc-600 dark:text-zinc-400">صافي الربح:</span>
            <span className="font-mono-num font-semibold text-[#0F172A] dark:text-zinc-100">
              {formatEGP(d.netProfit)}
            </span>
          </div>
          <div className="flex items-center justify-between gap-4 text-[11px] text-zinc-500 dark:text-zinc-400">
            <span>صافي مبيعات المنتجات:</span>
            <span className="font-mono-num">{formatEGP(d.netProductSales)}</span>
          </div>
        </div>
      )}
    </div>
  );
};

interface CategoryTooltipProps {
  active?: boolean;
  payload?: { payload?: CategoryProfitDatum }[];
}

const CategoryProfitTooltip: React.FC<CategoryTooltipProps> = ({ active, payload }) => {
  if (!active || !payload || payload.length === 0 || !payload[0]?.payload) {
    return null;
  }
  const d = payload[0].payload;
  return (
    <div
      dir="rtl"
      className="glass-modal rounded-xl px-3.5 py-2.5 shadow-lg text-right space-y-1 min-w-[185px] text-xs"
    >
      <p className="font-bold text-[#0F172A] dark:text-zinc-100 border-b border-zinc-200/70 dark:border-white/10 pb-1">
        قسم {d.label}
      </p>
      <div className="flex items-center justify-between gap-4">
        <span className="text-zinc-600 dark:text-zinc-400">نسبة الربح:</span>
        <span className="font-mono-num font-bold text-emerald-700 dark:text-emerald-400">
          {d.marginPct}%
        </span>
      </div>
      <div className="flex items-center justify-between gap-4">
        <span className="text-zinc-600 dark:text-zinc-400">إجمالي المبيعات:</span>
        <span className="font-mono-num font-semibold text-[#1D3A72] dark:text-[#E6C08A]">
          {formatEGP(d.revenue)}
        </span>
      </div>
      <div className="flex items-center justify-between gap-4">
        <span className="text-zinc-600 dark:text-zinc-400">صافي الربح:</span>
        <span className="font-mono-num font-semibold text-[#0F172A] dark:text-zinc-100">
          {formatEGP(d.profit)}
        </span>
      </div>
      <p className="text-[11px] text-zinc-500 dark:text-zinc-400 font-mono-num">
        القطع المباعة: {d.units}
      </p>
    </div>
  );
};

interface DailyTooltipProps {
  active?: boolean;
  payload?: { payload?: DailyDatum }[];
  mode: 'sales' | 'orders';
}

const DailyAnalyticsTooltip: React.FC<DailyTooltipProps> = ({ active, payload, mode }) => {
  if (!active || !payload || payload.length === 0 || !payload[0]?.payload) {
    return null;
  }
  const d = payload[0].payload;
  return (
    <div
      dir="rtl"
      className="glass-modal rounded-xl px-3.5 py-2.5 shadow-lg text-right space-y-1 min-w-[160px]"
    >
      <p className="text-xs font-semibold text-zinc-600 dark:text-zinc-400">{d.fullDateLabel}</p>
      {mode === 'sales' ? (
        <>
          <p className="font-mono-num text-sm font-bold text-[#1D3A72] dark:text-[#E6C08A]">
            {formatEGP(d.sales)}
          </p>
          <p className="text-[11px] text-zinc-600 dark:text-zinc-400">
            من <span className="font-mono-num font-semibold">{d.ordersCount}</span> طلب
          </p>
        </>
      ) : (
        <>
          <p className="font-mono-num text-sm font-bold text-emerald-700 dark:text-emerald-400">
            {d.ordersCount} طلب جديد
          </p>
          {d.cancelledCount > 0 && (
            <p className="text-[11px] text-red-600 dark:text-red-400">
              ملغي: <span className="font-mono-num">{d.cancelledCount}</span>
            </p>
          )}
          <p className="text-[11px] text-zinc-600 dark:text-zinc-400 font-mono-num">
            المبيعات: {formatEGP(d.sales)}
          </p>
        </>
      )}
    </div>
  );
};

export const AdminAnalyticsPanel: React.FC<AdminAnalyticsPanelProps> = ({
  orders,
  products,
  returnsList,
}) => {
  const { theme } = useStore();
  const [viewMode, setViewMode] = useState<ViewMode>('monthly');
  const [monthlyRange, setMonthlyRange] = useState<MonthlyRange>(6);
  const [rangeDays, setRangeDays] = useState<RangeDays>(7);
  const [collapsed, setCollapsed] = useState(false);

  const isDark = theme === 'dark';

  // Lookup maps from live Firebase products for accurate wholesale cost & category attribution
  const { productCostMap, productCategoryMap } = useMemo(() => {
    const costMap = new Map<string, number>();
    const catMap = new Map<string, ShoeCategory>();
    products.forEach((p) => {
      costMap.set(p.id, Math.max(0, Number(p.costPrice) || 0));
      catMap.set(p.id, p.category);
    });
    return { productCostMap: costMap, productCategoryMap: catMap };
  }, [products]);

  // 1. Monthly Sales Volume & Profit Margin Aggregation (from live Firebase orders + products + returns)
  const {
    monthlySeries,
    categoryProfits,
    totalMonthlySales,
    totalMonthlyNetProfit,
    overallProfitMarginPct,
    totalMonthlyOrders,
    bestMonthLabel,
  } = useMemo(() => {
    const shortMonthFmt = new Intl.DateTimeFormat('ar-EG', { month: 'short' });
    const fullMonthFmt = new Intl.DateTimeFormat('ar-EG', {
      month: 'long',
      year: 'numeric',
    });

    const now = new Date();
    const bucketMap = new Map<
      string,
      {
        monthKey: string;
        shortLabel: string;
        fullMonthLabel: string;
        grossSales: number;
        grossSubtotal: number;
        discounts: number;
        cogs: number;
        refunds: number;
        recoveredCogs: number;
        ordersCount: number;
        unitsSold: number;
      }
    >();
    const orderedKeys: string[] = [];

    for (let i = monthlyRange - 1; i >= 0; i -= 1) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = toLocalMonthKey(d);
      orderedKeys.push(key);
      bucketMap.set(key, {
        monthKey: key,
        shortLabel: shortMonthFmt.format(d),
        fullMonthLabel: fullMonthFmt.format(d),
        grossSales: 0,
        grossSubtotal: 0,
        discounts: 0,
        cogs: 0,
        refunds: 0,
        recoveredCogs: 0,
        ordersCount: 0,
        unitsSold: 0,
      });
    }

    const catAgg = new Map<
      ShoeCategory,
      { revenue: number; cost: number; units: number }
    >();

    orders.forEach((order) => {
      if (order.status === 'cancelled') return;
      const ms = getMillis(order.createdAt);
      if (!ms) return;
      const key = toLocalMonthKey(new Date(ms));
      const bucket = bucketMap.get(key);
      if (!bucket) return;

      bucket.ordersCount += 1;
      bucket.grossSales += Number(order.total) || 0;
      bucket.grossSubtotal += Number(order.subtotal) || 0;
      bucket.discounts += Number(order.discount) || 0;

      order.items.forEach((item) => {
        const qty = Number(item.quantity) || 0;
        const unitCost = productCostMap.get(item.productId) ?? 0;
        const lineRev = (Number(item.price) || 0) * qty;
        const lineCost = unitCost * qty;

        bucket.unitsSold += qty;
        bucket.cogs += lineCost;

        const category = productCategoryMap.get(item.productId);
        if (category) {
          const prev = catAgg.get(category) || { revenue: 0, cost: 0, units: 0 };
          prev.revenue += lineRev;
          prev.cost += lineCost;
          prev.units += qty;
          catAgg.set(category, prev);
        }
      });
    });

    returnsList.forEach((ret) => {
      if (ret.status !== 'completed') return;
      const ms = getMillis(ret.createdAt);
      if (!ms) return;
      const key = toLocalMonthKey(new Date(ms));
      const bucket = bucketMap.get(key);
      if (!bucket) return;

      bucket.refunds += Number(ret.refundAmount) || 0;
      ret.items.forEach((item) => {
        const qty = Number(item.quantity) || 0;
        const unitCost = productCostMap.get(item.productId) ?? 0;
        bucket.recoveredCogs += unitCost * qty;
      });
    });

    let sumGrossSales = 0;
    let sumNetProductSales = 0;
    let sumNetProfit = 0;
    let sumOrders = 0;
    let topMonthSales = 0;
    let topMonthName = '';

    const series: MonthlyDatum[] = orderedKeys.map((key) => {
      const b = bucketMap.get(key)!;
      const netCogs = Math.max(0, b.cogs - b.recoveredCogs);
      const netProductSales = Math.max(0, b.grossSubtotal - b.discounts - b.refunds);
      const netProfit = netProductSales - netCogs;
      const profitMarginPct =
        netProductSales > 0 ? Number(((netProfit / netProductSales) * 100).toFixed(1)) : 0;

      sumGrossSales += b.grossSales;
      sumNetProductSales += netProductSales;
      sumNetProfit += netProfit;
      sumOrders += b.ordersCount;

      if (b.grossSales > topMonthSales) {
        topMonthSales = b.grossSales;
        topMonthName = b.fullMonthLabel;
      }

      return {
        monthKey: b.monthKey,
        shortLabel: b.shortLabel,
        fullMonthLabel: b.fullMonthLabel,
        grossSales: Math.round(b.grossSales),
        netProductSales: Math.round(netProductSales),
        cogs: Math.round(netCogs),
        refunds: Math.round(b.refunds),
        netProfit: Math.round(netProfit),
        profitMarginPct,
        ordersCount: b.ordersCount,
        unitsSold: b.unitsSold,
      };
    });

    const catList: CategoryProfitDatum[] = Array.from(catAgg.entries())
      .map(([category, stats]) => {
        const profit = stats.revenue - stats.cost;
        const marginPct =
          stats.revenue > 0 ? Number(((profit / stats.revenue) * 100).toFixed(1)) : 0;
        return {
          category,
          label: CATEGORY_LABELS[category],
          revenue: Math.round(stats.revenue),
          cost: Math.round(stats.cost),
          profit: Math.round(profit),
          marginPct,
          units: stats.units,
        };
      })
      .sort((a, b) => b.marginPct - a.marginPct || b.revenue - a.revenue);

    const overallMargin =
      sumNetProductSales > 0
        ? Number(((sumNetProfit / sumNetProductSales) * 100).toFixed(1))
        : 0;

    return {
      monthlySeries: series,
      categoryProfits: catList,
      totalMonthlySales: sumGrossSales,
      totalMonthlyNetProfit: sumNetProfit,
      overallProfitMarginPct: overallMargin,
      totalMonthlyOrders: sumOrders,
      bestMonthLabel: topMonthName,
    };
  }, [orders, returnsList, productCostMap, productCategoryMap, monthlyRange]);

  // 2. Daily Sales & Orders Aggregation
  const { dailySeries, periodSales, periodOrders, avgOrderValue } = useMemo(() => {
    const shortFormatter = new Intl.DateTimeFormat('ar-EG', {
      day: 'numeric',
      month: 'short',
    });
    const fullFormatter = new Intl.DateTimeFormat('ar-EG', {
      weekday: 'short',
      day: 'numeric',
      month: 'long',
    });

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const bucketMap = new Map<string, DailyDatum>();
    const orderedKeys: string[] = [];

    for (let i = rangeDays - 1; i >= 0; i -= 1) {
      const date = new Date(today);
      date.setDate(today.getDate() - i);
      const key = toLocalDateKey(date);
      orderedKeys.push(key);
      bucketMap.set(key, {
        dateKey: key,
        shortLabel: shortFormatter.format(date),
        fullDateLabel: fullFormatter.format(date),
        sales: 0,
        ordersCount: 0,
        cancelledCount: 0,
      });
    }

    let validOrdersInRange = 0;

    orders.forEach((order) => {
      const ms = getMillis(order.createdAt);
      if (!ms) return;
      const key = toLocalDateKey(new Date(ms));
      const bucket = bucketMap.get(key);
      if (!bucket) return;

      bucket.ordersCount += 1;
      if (order.status === 'cancelled') {
        bucket.cancelledCount += 1;
      } else {
        bucket.sales += Number(order.total) || 0;
        validOrdersInRange += 1;
      }
    });

    const series = orderedKeys.map((k) => bucketMap.get(k)!);
    const totalSales = series.reduce((sum, item) => sum + item.sales, 0);
    const totalOrders = series.reduce((sum, item) => sum + item.ordersCount, 0);
    const aov = validOrdersInRange > 0 ? totalSales / validOrdersInRange : 0;

    return {
      dailySeries: series,
      periodSales: totalSales,
      periodOrders: totalOrders,
      avgOrderValue: aov,
    };
  }, [orders, rangeDays]);

  // Harmonized Pearl Sapphire (Light) & Midnight Champagne (Dark) chart tokens
  const gridStroke = isDark ? 'rgba(230, 192, 138, 0.14)' : 'rgba(29, 58, 114, 0.12)';
  const tickColor = isDark ? '#B9C4D6' : '#475569';
  const salesColor = isDark ? '#E6C08A' : '#1D3A72';
  const profitColor = isDark ? '#34D399' : '#059669';
  const marginLineColor = isDark ? '#60A5FA' : '#2563EB';
  const categoryBarPalette = isDark
    ? ['#E6C08A', '#34D399', '#60A5FA', '#F59E0B', '#A78BFA', '#38BDF8']
    : ['#1D3A72', '#059669', '#2563EB', '#B45309', '#4F46E5', '#0284C7'];

  return (
    <section
      aria-labelledby="admin-analytics-heading"
      className="glass-card rounded-2xl p-5 sm:p-6 space-y-5"
    >
      {/* Header & Controls */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 border-b border-[#1D3A72]/12 dark:border-[#E6C08A]/15 pb-4">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-[#1D3A72] dark:text-[#E6C08A] shrink-0" />
            <h2
              id="admin-analytics-heading"
              className="font-display text-lg font-bold text-[#0F172A] dark:text-zinc-100"
            >
              {viewMode === 'monthly'
                ? 'تحليلات المبيعات الشهرية ونسب الأرباح'
                : 'الإحصائيات البصرية والأداء اليومي'}
            </h2>
          </div>

          {viewMode === 'monthly' ? (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-zinc-600 dark:text-zinc-400">
              <span>
                مبيعات آخر {monthlyRange} أشهر:{' '}
                <strong className="font-mono-num text-[#0F172A] dark:text-zinc-100">
                  {formatEGP(totalMonthlySales)}
                </strong>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                صافي الربح:{' '}
                <strong
                  className={`font-mono-num ${
                    totalMonthlyNetProfit >= 0
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : 'text-red-600 dark:text-red-400'
                  }`}
                >
                  {formatEGP(totalMonthlyNetProfit)}
                </strong>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                متوسط هامش الربح:{' '}
                <strong className="font-mono-num text-[#1D3A72] dark:text-[#E6C08A]">
                  {overallProfitMarginPct}%
                </strong>
              </span>
              {bestMonthLabel && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>
                    أعلى شهر:{' '}
                    <strong className="text-[#0F172A] dark:text-zinc-100">
                      {bestMonthLabel}
                    </strong>
                  </span>
                </>
              )}
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-zinc-600 dark:text-zinc-400">
              <span>
                مبيعات الفترة:{' '}
                <strong className="font-mono-num text-[#0F172A] dark:text-zinc-100">
                  {formatEGP(periodSales)}
                </strong>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                الطلبات الجديدة:{' '}
                <strong className="font-mono-num text-[#0F172A] dark:text-zinc-100">
                  {periodOrders}
                </strong>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                متوسط قيمة الطلب:{' '}
                <strong className="font-mono-num text-[#0F172A] dark:text-zinc-100">
                  {formatEGP(avgOrderValue)}
                </strong>
              </span>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Primary View Mode Switcher: Monthly Sales & Profit vs Daily */}
          <div
            role="group"
            aria-label="نمط التحليل الزمني"
            className="flex items-center gap-1 p-1 glass-chip rounded-xl"
          >
            <button
              type="button"
              onClick={() => setViewMode('monthly')}
              aria-pressed={viewMode === 'monthly'}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                viewMode === 'monthly'
                  ? 'bg-brown-cta text-white dark:text-[#0B101B] shadow-sm font-semibold'
                  : 'text-zinc-700 dark:text-zinc-300 hover:text-[#0F172A] dark:hover:text-zinc-100'
              }`}
            >
              <CalendarRange className="w-3.5 h-3.5" />
              <span>الشهري والأرباح</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('daily')}
              aria-pressed={viewMode === 'daily'}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                viewMode === 'daily'
                  ? 'bg-brown-cta text-white dark:text-[#0B101B] shadow-sm font-semibold'
                  : 'text-zinc-700 dark:text-zinc-300 hover:text-[#0F172A] dark:hover:text-zinc-100'
              }`}
            >
              <TrendingUp className="w-3.5 h-3.5" />
              <span>اليومي</span>
            </button>
          </div>

          {/* Range Selector */}
          {viewMode === 'monthly' ? (
            <div className="flex items-center gap-1 p-1 glass-chip rounded-xl">
              {([6, 12] as MonthlyRange[]).map((months) => {
                const active = monthlyRange === months;
                return (
                  <button
                    key={months}
                    type="button"
                    onClick={() => setMonthlyRange(months)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'bg-brown-cta text-white dark:text-[#0B101B] shadow-sm'
                        : 'text-zinc-700 dark:text-zinc-300 hover:text-[#0F172A] dark:hover:text-zinc-100'
                    }`}
                  >
                    آخر {months} أشهر
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="flex items-center gap-1 p-1 glass-chip rounded-xl">
              {([7, 14, 30] as RangeDays[]).map((days) => {
                const active = rangeDays === days;
                return (
                  <button
                    key={days}
                    type="button"
                    onClick={() => setRangeDays(days)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'bg-brown-cta text-white dark:text-[#0B101B] shadow-sm'
                        : 'text-zinc-700 dark:text-zinc-300 hover:text-[#0F172A] dark:hover:text-zinc-100'
                    }`}
                  >
                    آخر {days} يوم
                  </button>
                );
              })}
            </div>
          )}

          <button
            type="button"
            onClick={() => setCollapsed((prev) => !prev)}
            className="glass-chip inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium text-zinc-700 dark:text-zinc-300 hover:brightness-105 transition-all whitespace-nowrap shrink-0 cursor-pointer"
          >
            {collapsed ? (
              <>
                <ChevronDown className="w-3.5 h-3.5" />
                <span>إظهار الرسوم</span>
              </>
            ) : (
              <>
                <ChevronUp className="w-3.5 h-3.5" />
                <span>طي القسم</span>
              </>
            )}
          </button>
        </div>
      </div>

      {!collapsed && viewMode === 'monthly' && (
        <div className="space-y-6">
          {totalMonthlyOrders === 0 && (
            <p className="text-xs text-zinc-600 dark:text-zinc-400">
              لا توجد طلبات مكتملة أو نشطة مسجلة في Firebase خلال آخر {monthlyRange} أشهر بعد — ستظهر المبيعات الشهرية ونسب الأرباح تلقائياً وفورياً بمجرد تسجيل أول طلب.
            </p>
          )}

          {/* Row 1: Monthly Sales vs Net Profit + Monthly Profit Margin % Trend */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Chart 1: Monthly Sales Volume vs Net Profit (ComposedChart) */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-[#1D3A72] dark:text-[#E6C08A] shrink-0" />
                  <h3 className="font-display text-sm font-bold text-[#0F172A] dark:text-zinc-100">
                    حجم المبيعات الشهرية وصافي الربح (ج.م)
                  </h3>
                </div>
                <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
                  بيانات Firebase الحية
                </span>
              </div>

              <div dir="ltr" className="h-[270px] w-full pt-1">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart
                    data={monthlySeries}
                    margin={{ top: 8, right: 12, left: 0, bottom: 4 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                    <XAxis
                      dataKey="shortLabel"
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
                        Math.abs(v) >= 1000
                          ? `${(v / 1000).toFixed(v % 1000 === 0 ? 0 : 1)}k`
                          : String(v)
                      }
                    />
                    <Tooltip
                      cursor={{
                        fill: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(15,23,42,0.04)',
                      }}
                      content={<MonthlyTooltip mode="sales_profit" />}
                    />
                    <Legend
                      wrapperStyle={{ fontSize: '11px', paddingTop: '6px' }}
                      formatter={(value: string) =>
                        value === 'grossSales' ? 'حجم المبيعات' : 'صافي الربح'
                      }
                    />
                    <Bar
                      dataKey="grossSales"
                      name="grossSales"
                      fill={salesColor}
                      radius={[6, 6, 0, 0]}
                      maxBarSize={30}
                    />
                    <Bar
                      dataKey="netProfit"
                      name="netProfit"
                      fill={profitColor}
                      radius={[6, 6, 0, 0]}
                      maxBarSize={30}
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Chart 2: Monthly Profit Margin % Trend (AreaChart + Average Margin ReferenceLine) */}
            <div className="space-y-3 lg:border-r lg:border-[#1D3A72]/12 lg:dark:border-[#E6C08A]/15 lg:pr-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Percent className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <h3 className="font-display text-sm font-bold text-[#0F172A] dark:text-zinc-100">
                    نسبة الأرباح الشهرية (هامش الربح %)
                  </h3>
                </div>
                <span className="text-[11px] font-mono-num text-zinc-500 dark:text-zinc-400">
                  المتوسط: {overallProfitMarginPct}%
                </span>
              </div>

              <div dir="ltr" className="h-[270px] w-full pt-1">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart
                    data={monthlySeries}
                    margin={{ top: 8, right: 12, left: 0, bottom: 4 }}
                  >
                    <defs>
                      <linearGradient id="monthlyMarginGradient" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor={profitColor} stopOpacity={0.32} />
                        <stop offset="95%" stopColor={profitColor} stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                    <XAxis
                      dataKey="shortLabel"
                      tick={{ fontSize: 11, fill: tickColor }}
                      axisLine={{ stroke: gridStroke }}
                      tickLine={false}
                    />
                    <YAxis
                      tick={{ fontSize: 11, fill: tickColor }}
                      axisLine={false}
                      tickLine={false}
                      width={46}
                      domain={[0, (dataMax: number) => Math.max(50, Math.ceil(dataMax / 10) * 10)]}
                      tickFormatter={(v: number) => `${v}%`}
                    />
                    <Tooltip content={<MonthlyTooltip mode="margin" />} />
                    {overallProfitMarginPct > 0 && (
                      <ReferenceLine
                        y={overallProfitMarginPct}
                        stroke={marginLineColor}
                        strokeDasharray="4 4"
                        strokeWidth={1.5}
                      />
                    )}
                    <Area
                      type="monotone"
                      dataKey="profitMarginPct"
                      stroke={profitColor}
                      strokeWidth={2.4}
                      fill="url(#monthlyMarginGradient)"
                      dot={{ r: 3.5, fill: profitColor, strokeWidth: 0 }}
                      activeDot={{ r: 5.5, fill: profitColor, strokeWidth: 0 }}
                    />
                    <Line
                      type="monotone"
                      dataKey="profitMarginPct"
                      stroke="transparent"
                      dot={false}
                      activeDot={false}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Row 2: Profit Margin Breakdown by Shoe Category (from Firebase Orders + Product Cost Prices) */}
          <div className="pt-5 border-t border-[#1D3A72]/12 dark:border-[#E6C08A]/15 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Layers className="w-4 h-4 text-[#1D3A72] dark:text-[#E6C08A] shrink-0" />
                <h3 className="font-display text-sm font-bold text-[#0F172A] dark:text-zinc-100">
                  نسبة الأرباح حسب فئة الأحذية (آخر {monthlyRange} أشهر)
                </h3>
              </div>
              <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
                محسوبة من سعر البيع الفعلي وسعر الجملة المسجل لكل حذاء
              </span>
            </div>

            {categoryProfits.length === 0 ? (
              <p className="text-xs text-zinc-500 dark:text-zinc-400 py-4">
                ستظهر نسب الأرباح لكل فئة (سنيكرز، رياضي، كلاسيك، كاجوال...) فور إتمام الطلبات.
              </p>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
                <div dir="ltr" className="lg:col-span-7 h-[220px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={categoryProfits}
                      layout="vertical"
                      margin={{ top: 4, right: 20, left: 10, bottom: 4 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} horizontal={false} />
                      <XAxis
                        type="number"
                        tick={{ fontSize: 11, fill: tickColor }}
                        axisLine={{ stroke: gridStroke }}
                        tickLine={false}
                        domain={[0, 100]}
                        tickFormatter={(v: number) => `${v}%`}
                      />
                      <YAxis
                        type="category"
                        dataKey="label"
                        tick={{ fontSize: 12, fill: tickColor }}
                        axisLine={false}
                        tickLine={false}
                        width={72}
                      />
                      <Tooltip
                        cursor={{
                          fill: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(15,23,42,0.04)',
                        }}
                        content={<CategoryProfitTooltip />}
                      />
                      <Bar dataKey="marginPct" radius={[0, 6, 6, 0]} maxBarSize={24}>
                        {categoryProfits.map((entry, idx) => (
                          <Cell
                            key={entry.category}
                            fill={categoryBarPalette[idx % categoryBarPalette.length]}
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>

                {/* Tabular Category Profit Summary */}
                <div className="lg:col-span-5 divide-y divide-[#1D3A72]/10 dark:divide-white/10 text-xs">
                  {categoryProfits.map((cat, idx) => (
                    <div
                      key={cat.category}
                      className="py-2.5 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="w-2.5 h-2.5 rounded-sm shrink-0"
                          style={{
                            backgroundColor:
                              categoryBarPalette[idx % categoryBarPalette.length],
                          }}
                          aria-hidden="true"
                        />
                        <span className="font-semibold text-[#0F172A] dark:text-zinc-100 truncate">
                          {cat.label}
                        </span>
                        <span className="text-zinc-500 dark:text-zinc-400 font-mono-num">
                          ({cat.units} قطعة)
                        </span>
                      </div>
                      <div className="flex items-center gap-3 font-mono-num shrink-0">
                        <span className="text-zinc-600 dark:text-zinc-300">
                          {formatEGP(cat.profit)}
                        </span>
                        <span className="font-bold text-emerald-700 dark:text-emerald-400 min-w-[44px] text-left">
                          {cat.marginPct}%
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {!collapsed && viewMode === 'daily' && (
        <div className="space-y-4">
          {periodOrders === 0 && (
            <p className="text-xs text-zinc-600 dark:text-zinc-400">
              لا توجد طلبات مسجلة خلال آخر {rangeDays} يوم بعد — ستتحدث الرسوم البيانية تلقائياً وفورياً مع وصول كل طلب جديد.
            </p>
          )}

          {/* Two-column responsive daily charts grid */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Chart 1: Daily Total Sales (AreaChart) */}
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-[#1D3A72] dark:text-[#E6C08A] shrink-0" />
                  <h3 className="font-display text-sm font-bold text-[#0F172A] dark:text-zinc-100">
                    إجمالي المبيعات اليومية (ج.م)
                  </h3>
                </div>
                <span className="text-xs text-zinc-600 dark:text-zinc-400">
                  باستثناء الطلبات الملغاة
                </span>
              </div>

              <div dir="ltr" className="h-[250px] w-full pt-1">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart
                    data={dailySeries}
                    margin={{ top: 8, right: 12, left: 0, bottom: 4 }}
                  >
                    <defs>
                      <linearGradient id="dailySalesGradient" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor={salesColor} stopOpacity={0.28} />
                        <stop offset="95%" stopColor={salesColor} stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                    <XAxis
                      dataKey="shortLabel"
                      tick={{ fontSize: 11, fill: tickColor }}
                      axisLine={{ stroke: gridStroke }}
                      tickLine={false}
                      interval="preserveStartEnd"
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
                    <Tooltip content={<DailyAnalyticsTooltip mode="sales" />} />
                    <Area
                      type="monotone"
                      dataKey="sales"
                      stroke={salesColor}
                      strokeWidth={2.25}
                      fill="url(#dailySalesGradient)"
                      activeDot={{ r: 5, strokeWidth: 0, fill: salesColor }}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Chart 2: Daily New Orders Count (BarChart) */}
            <div className="space-y-3 lg:border-r lg:border-[#1D3A72]/12 lg:dark:border-[#E6C08A]/15 lg:pr-6">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <BarChart3 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <h3 className="font-display text-sm font-bold text-[#0F172A] dark:text-zinc-100">
                    عدد الطلبات الجديدة يومياً
                  </h3>
                </div>
                <span className="text-xs text-zinc-500 dark:text-zinc-400">
                  إجمالي الطلبات الواردة
                </span>
              </div>

              <div dir="ltr" className="h-[250px] w-full pt-1">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={dailySeries}
                    margin={{ top: 8, right: 12, left: 0, bottom: 4 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                    <XAxis
                      dataKey="shortLabel"
                      tick={{ fontSize: 11, fill: tickColor }}
                      axisLine={{ stroke: gridStroke }}
                      tickLine={false}
                      interval="preserveStartEnd"
                    />
                    <YAxis
                      allowDecimals={false}
                      tick={{ fontSize: 11, fill: tickColor }}
                      axisLine={false}
                      tickLine={false}
                      width={36}
                    />
                    <Tooltip
                      cursor={{ fill: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(17,17,17,0.04)' }}
                      content={<DailyAnalyticsTooltip mode="orders" />}
                    />
                    <Bar
                      dataKey="ordersCount"
                      fill={profitColor}
                      radius={[6, 6, 0, 0]}
                      maxBarSize={36}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
