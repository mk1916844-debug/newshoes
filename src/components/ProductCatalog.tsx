import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowUpDown,
  ArrowUpNarrowWide,
  Clock,
  Flame,
  RotateCcw,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { getMillis } from '../services/storeService';
import {
  ALL_EU_SIZES,
  CATEGORY_LABELS,
  type Product,
  type ShoeCategory,
} from '../types/store';
import { ProductCard } from './ProductCard';

interface ProductCatalogProps {
  onSelectProduct: (product: Product) => void;
  onQuickView?: (product: Product) => void;
  compareIds?: string[];
  onToggleCompare?: (product: Product) => void;
  selectedCategory?: ShoeCategory | 'all';
  onSelectCategory?: (category: ShoeCategory | 'all') => void;
  searchQuery?: string;
  onSearchChange?: (query: string) => void;
}

type SortOption = 'best_selling' | 'newest' | 'price_asc' | 'price_desc';

const SORT_OPTIONS: {
  id: SortOption;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'best_selling', label: 'الأكثر مبيعاً', icon: Flame },
  { id: 'newest', label: 'الأحدث', icon: Clock },
  { id: 'price_asc', label: 'السعر (من الأقل للأعلى)', icon: ArrowUpNarrowWide },
  { id: 'price_desc', label: 'السعر (من الأعلى للأقل)', icon: ArrowUpNarrowWide },
];

const CATEGORIES: (ShoeCategory | 'all')[] = [
  'all',
  'running',
  'classic',
  'summer',
  'sneakers',
  'casual',
  'boots',
];

function getBestSellingScore(product: Product): number {
  const reviewWeight = Number(product.reviewCount || 0) * 14;
  const ratingWeight = Number(product.ratingAvg || 0) * 8;
  const featuredWeight = product.featured ? 22 : 0;
  const promoWeight = product.oldPrice > product.price ? 5 : 0;
  return reviewWeight + ratingWeight + featuredWeight + promoWeight;
}

function getSkuOrder(sku?: string): number {
  if (!sku) return 0;
  const match = sku.match(/\d+/);
  return match ? Number(match[0]) : 0;
}

export const ProductCatalog: React.FC<ProductCatalogProps> = ({
  onSelectProduct,
  onQuickView,
  compareIds = [],
  onToggleCompare,
  selectedCategory: controlledCategory,
  onSelectCategory,
  searchQuery: controlledSearch,
  onSearchChange,
}) => {
  const { products, productsLoading } = useStore();
  const [internalSearch, setInternalSearch] = useState('');
  const [internalCategory, setInternalCategory] = useState<ShoeCategory | 'all'>('all');
  const [selectedSize, setSelectedSize] = useState<string>('all');
  const [sortBy, setSortBy] = useState<SortOption>('best_selling');
  const [selectedColor, setSelectedColor] = useState<string>('all');
  const [selectedMaterial, setSelectedMaterial] = useState<string>('all');
  const [maxPrice, setMaxPrice] = useState<string>('');

  const searchQuery = controlledSearch ?? internalSearch;
  const setSearchQuery = (val: string) => {
    if (onSearchChange) {
      onSearchChange(val);
    } else {
      setInternalSearch(val);
    }
  };

  const selectedCategory = controlledCategory ?? internalCategory;
  const setSelectedCategory = (cat: ShoeCategory | 'all') => {
    if (onSelectCategory) {
      onSelectCategory(cat);
    } else {
      setInternalCategory(cat);
    }
  };

  const availableColors = useMemo(() => {
    const set = new Set<string>();
    products.forEach((p) => (p.colors || []).forEach((c) => c.trim() && set.add(c.trim())));
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'ar'));
  }, [products]);

  const availableMaterials = useMemo(() => {
    const set = new Set<string>();
    products.forEach((p) => p.material?.trim() && set.add(p.material.trim()));
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'ar'));
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const indexedList = products
      .map((product, originalIndex) => ({ product, originalIndex }))
      .filter(({ product: p }) => {
        if (selectedCategory !== 'all' && p.category !== selectedCategory) return false;
        if (selectedSize !== 'all' && !(Number(p.sizes?.[selectedSize] || 0) > 0)) return false;
        if (selectedColor !== 'all' && !(p.colors || []).some((c) => c.trim() === selectedColor)) return false;
        if (selectedMaterial !== 'all' && (p.material || '').trim() !== selectedMaterial) return false;
        if (maxPrice && Number(maxPrice) > 0 && p.price > Number(maxPrice)) return false;
        if (q) {
          const hay = `${p.name} ${p.sku || ''} ${p.description} ${p.material} ${CATEGORY_LABELS[p.category]} ${(p.colors || []).join(' ')}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });

    const sorted = [...indexedList];
    if (sortBy === 'price_asc') {
      sorted.sort((a, b) => a.product.price - b.product.price || a.originalIndex - b.originalIndex);
    } else if (sortBy === 'price_desc') {
      sorted.sort((a, b) => b.product.price - a.product.price || a.originalIndex - b.originalIndex);
    } else if (sortBy === 'newest') {
      sorted.sort((a, b) => {
        const timeDiff = getMillis(b.product.createdAt) - getMillis(a.product.createdAt);
        if (timeDiff !== 0) return timeDiff;
        const skuDiff = getSkuOrder(b.product.sku) - getSkuOrder(a.product.sku);
        if (skuDiff !== 0) return skuDiff;
        return b.originalIndex - a.originalIndex;
      });
    } else {
      sorted.sort((a, b) => {
        const scoreDiff = getBestSellingScore(b.product) - getBestSellingScore(a.product);
        if (scoreDiff !== 0) return scoreDiff;
        return a.originalIndex - b.originalIndex;
      });
    }
    return sorted.map((entry) => entry.product);
  }, [products, searchQuery, selectedCategory, selectedSize, selectedColor, selectedMaterial, maxPrice, sortBy]);

  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    selectedCategory !== 'all' ||
    selectedSize !== 'all' ||
    selectedColor !== 'all' ||
    selectedMaterial !== 'all' ||
    maxPrice !== '';

  const resetFilters = () => {
    setSearchQuery('');
    setSelectedCategory('all');
    setSelectedSize('all');
    setSelectedColor('all');
    setSelectedMaterial('all');
    setMaxPrice('');
    setSortBy('best_selling');
  };

  return (
    <section id="catalog" className="py-12 lg:py-16">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        {/* Section Heading */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
          className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#1D3A72]/15 dark:border-[#E6C08A]/15 pb-6"
        >
          <div className="space-y-1.5">
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#0F172A] dark:text-zinc-50">
              تشكيلة الأحذية
            </h2>
            <p className="text-sm text-zinc-600 dark:text-zinc-400">
              اختر القسم أو المقاس المناسب لك وتصفح الموديلات المتوفرة للشحن الفوري.
            </p>
          </div>
          <motion.p
            key={filteredProducts.length}
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-xs text-zinc-600 dark:text-zinc-400 font-mono-num whitespace-nowrap"
          >
            <strong className="text-[#0F172A] dark:text-zinc-100">{filteredProducts.length}</strong>{' '}
            منتج متاح
          </motion.p>
        </motion.div>

        {/* Top Sort & Filter Bar + Search & Category Controls */}
        <div className="glass-card rounded-2xl p-4 sm:p-5 space-y-4">
          {/* Dedicated Top Sort Bar */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-4 border-b border-[#1D3A72]/12 dark:border-[#E6C08A]/15">
            <div className="flex flex-wrap items-center gap-3">
              <div className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[#0F172A] dark:text-zinc-200 whitespace-nowrap shrink-0">
                <ArrowUpDown className="w-4 h-4 text-[#1D3A72] dark:text-[#E6C08A]" />
                <span>فرز حسب:</span>
              </div>

              <div
                role="group"
                aria-label="خيارات فرز المنتجات"
                className="flex items-center gap-1 p-1 glass-chip rounded-xl overflow-x-auto max-w-full"
              >
                {SORT_OPTIONS.map((option) => {
                  const Icon = option.icon;
                  const active = sortBy === option.id;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      onClick={() => setSortBy(option.id)}
                      aria-pressed={active}
                      className={`relative inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        active
                          ? 'text-white dark:text-[#0B101B] font-semibold'
                          : 'text-zinc-700 dark:text-zinc-300 hover:text-[#0F172A] dark:hover:text-white'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="catalog-sort-pill"
                          transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                          className="absolute inset-0 bg-brown-cta rounded-lg shadow-sm"
                        />
                      )}
                      <Icon className="relative z-10 w-3.5 h-3.5 shrink-0" />
                      <span className="relative z-10">{option.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="self-start md:self-auto inline-flex items-center gap-1.5 text-xs font-semibold text-[#1D3A72] dark:text-[#E6C08A] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>إعادة ضبط الفلاتر</span>
              </button>
            )}
          </div>

          <div className="flex flex-col lg:flex-row gap-4 lg:items-center justify-between">
            {/* Search Input */}
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-zinc-500 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ابحث باسم الحذاء، كود المنتج (مثل NS-101)، الخامة، أو اللون..."
                aria-label="البحث في الأحذية"
                className="w-full pr-10 pl-9 py-2.5 glass-chip rounded-xl text-sm text-[#0F172A] dark:text-zinc-100 placeholder:text-zinc-500 dark:placeholder:text-zinc-400 focus:outline-none focus:border-[#1D3A72] dark:focus:border-[#E6C08A] focus:ring-2 focus:ring-[#1D3A72]/18 transition-all"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="مسح البحث"
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {/* Size Filter Control */}
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="w-4 h-4 text-zinc-600 dark:text-zinc-400 shrink-0" />
                <select
                  value={selectedSize}
                  onChange={(e) => setSelectedSize(e.target.value)}
                  aria-label="تصفية حسب المقاس"
                  className="glass-chip rounded-xl px-3 py-2 text-sm text-[#0F172A] dark:text-zinc-100 focus:outline-none focus:border-[#1D3A72] cursor-pointer"
                >
                  <option value="all">كل المقاسات</option>
                  {ALL_EU_SIZES.map((sz) => (
                    <option key={sz} value={sz}>
                      مقاس {sz}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-2">
                <select
                  value={selectedColor}
                  onChange={(e) => setSelectedColor(e.target.value)}
                  aria-label="تصفية حسب اللون"
                  className="glass-chip rounded-xl px-3 py-2 text-sm text-[#0F172A] dark:text-zinc-100 focus:outline-none focus:border-[#1D3A72] cursor-pointer"
                >
                  <option value="all">كل الألوان</option>
                  {availableColors.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-2">
                <select
                  value={selectedMaterial}
                  onChange={(e) => setSelectedMaterial(e.target.value)}
                  aria-label="تصفية حسب الخامة"
                  className="glass-chip rounded-xl px-3 py-2 text-sm text-[#0F172A] dark:text-zinc-100 focus:outline-none focus:border-[#1D3A72] cursor-pointer"
                >
                  <option value="all">كل الخامات</option>
                  {availableMaterials.map((m) => (
                    <option key={m} value={m}>{m}</option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="number"
                  inputMode="numeric"
                  min="0"
                  value={maxPrice}
                  onChange={(e) => setMaxPrice(e.target.value)}
                  placeholder="أقصى سعر (ج.م)"
                  aria-label="أقصى سعر"
                  className="w-36 glass-chip rounded-xl px-3 py-2 text-sm text-[#0F172A] dark:text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-[#1D3A72] font-mono-num"
                />
              </div>
            </div>
          </div>

          {/* Interactive Category Filter Segmented Control with Sliding Glass Pill */}
          <div className="flex items-center gap-1 p-1 glass-chip rounded-xl overflow-x-auto w-fit max-w-full">
            {CATEGORIES.map((cat) => {
              const active = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`relative px-4 py-2 text-xs sm:text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'text-white dark:text-[#0B101B] font-semibold'
                      : 'text-zinc-700 dark:text-zinc-300 hover:text-[#0F172A] dark:hover:text-white'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="catalog-category-pill"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="absolute inset-0 bg-brown-cta rounded-lg shadow-sm"
                    />
                  )}
                  <span className="relative z-10">{CATEGORY_LABELS[cat]}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Product Grid */}
        {productsLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-8">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div
                key={n}
                className="glass-card rounded-2xl overflow-hidden animate-pulse"
              >
                <div className="aspect-[4/3] bg-zinc-200/60 dark:bg-zinc-800/60" />
                <div className="p-5 space-y-3">
                  <div className="h-3 w-24 bg-zinc-200/70 dark:bg-zinc-800/70 rounded" />
                  <div className="h-5 w-48 bg-zinc-200/70 dark:bg-zinc-800/70 rounded" />
                  <div className="h-4 w-28 bg-zinc-200/70 dark:bg-zinc-800/70 rounded" />
                </div>
              </div>
            ))}
          </div>
        ) : filteredProducts.length === 0 ? (
          <motion.div
            initial={{ opacity: 0, y: 12, rotateX: 6 }}
            animate={{ opacity: 1, y: 0, rotateX: 0 }}
            className="glass-card rounded-2xl p-12 text-center space-y-4"
          >
            <h3 className="font-display text-lg font-bold text-[#0F172A] dark:text-zinc-100">
              لم نجد أحذية مطابقة لخيارات البحث
            </h3>
            <p className="text-sm text-zinc-600 dark:text-zinc-400">
              جرب تعديل كلمة البحث أو اختيار قسم ومقاس آخر لعرض جميع الموديلات المتوفرة.
            </p>
            {hasActiveFilters && (
              <motion.button
                type="button"
                whileHover={{ scale: 1.04, y: -1 }}
                whileTap={{ scale: 0.96 }}
                onClick={resetFilters}
                className="btn-shine px-5 py-2.5 bg-brown-cta text-white dark:text-[#0B101B] text-sm font-medium rounded-xl transition-all cursor-pointer"
              >
                إعادة ضبط الفلاتر
              </motion.button>
            )}
          </motion.div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-8">
            {filteredProducts.map((product, index) => (
              <ProductCard
                key={product.id}
                product={product}
                index={index}
                onSelect={onSelectProduct}
                onQuickView={onQuickView}
                isCompared={compareIds.includes(product.id)}
                onToggleCompare={onToggleCompare}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  );
};
