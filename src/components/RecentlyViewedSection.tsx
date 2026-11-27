import React from 'react';
import { History, Trash2 } from 'lucide-react';
import type { Product } from '../types/store';
import { ProductCard } from './ProductCard';

interface RecentlyViewedSectionProps {
  products: Product[];
  onSelectProduct: (product: Product) => void;
  onQuickView?: (product: Product) => void;
  compareIds?: string[];
  onToggleCompare?: (product: Product) => void;
  onClearHistory?: () => void;
  compact?: boolean;
}

export const RecentlyViewedSection: React.FC<RecentlyViewedSectionProps> = ({
  products,
  onSelectProduct,
  onQuickView,
  compareIds = [],
  onToggleCompare,
  onClearHistory,
  compact = false,
}) => {
  if (products.length === 0) return null;

  return (
    <section
      aria-labelledby="recently-viewed-heading"
      className={
        compact
          ? 'border-t border-[#1D3A72]/15 dark:border-[#E6C08A]/20 pt-12 space-y-6'
          : 'py-10 lg:py-14 border-t border-[#1D3A72]/12 dark:border-[#E6C08A]/15'
      }
    >
      <div className={compact ? 'space-y-6' : 'max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 space-y-6'}>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="space-y-1">
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1D3A72] dark:text-[#E6C08A]">
              <History className="w-3.5 h-3.5" />
              <span>سجل التصفح السريع</span>
            </p>
            <h2
              id="recently-viewed-heading"
              className="font-display text-xl sm:text-2xl font-bold text-[#0F172A] dark:text-zinc-50"
            >
              شاهدته مؤخراً
            </h2>
          </div>

          {onClearHistory && (
            <button
              type="button"
              onClick={onClearHistory}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-500 dark:text-zinc-400 hover:text-red-600 dark:hover:text-red-400 transition-colors whitespace-nowrap cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>مسح السجل</span>
            </button>
          )}
        </div>

        <div
          className={`grid grid-cols-1 sm:grid-cols-2 ${
            products.length >= 4 ? 'lg:grid-cols-4' : 'lg:grid-cols-3'
          } gap-6`}
        >
          {products.slice(0, 4).map((item, idx) => (
            <ProductCard
              key={item.id}
              product={item}
              index={idx}
              onSelect={onSelectProduct}
              onQuickView={onQuickView}
              isCompared={compareIds.includes(item.id)}
              onToggleCompare={onToggleCompare}
            />
          ))}
        </div>
      </div>
    </section>
  );
};
