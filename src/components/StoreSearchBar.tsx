import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowLeft, Camera, Search, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { CATEGORY_LABELS, formatEGP, type Product } from '../types/store';
import { ShoeImage } from './ShoeImage';

interface StoreSearchBarProps {
  query: string;
  onQueryChange: (value: string) => void;
  onSubmitSearch: () => void;
  onSelectProduct: (product: Product) => void;
}

export const StoreSearchBar: React.FC<StoreSearchBarProps> = ({
  query,
  onQueryChange,
  onSubmitSearch,
  onSelectProduct,
}) => {
  const { products } = useStore();
  const [focused, setFocused] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setFocused(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const trimmed = query.trim().toLowerCase();

  const quickMatches = useMemo(() => {
    if (!trimmed) return [];
    return products
      .filter((p) => {
        const hay = `${p.name} ${p.sku || ''} ${p.material} ${CATEGORY_LABELS[p.category]} ${(p.colors || []).join(' ')}`.toLowerCase();
        return hay.includes(trimmed);
      })
      .slice(0, 5);
  }, [products, trimmed]);

  const [imageMatches, setImageMatches] = useState<Product[] | null>(null);
  const [imageBusy, setImageBusy] = useState(false);
  const [imageError, setImageError] = useState('');
  const imageInputRef = useRef<HTMLInputElement>(null);

  const showDropdown = focused && (trimmed.length > 0 || imageMatches !== null);

  const extractHistogram = async (file: File): Promise<number[]> => {
    const url = URL.createObjectURL(file);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      const size = 32;
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      if (!ctx) return [];
      ctx.drawImage(img, 0, 0, size, size);
      const data = ctx.getImageData(0, 0, size, size).data;
      const hist = new Array<number>(64).fill(0);
      let count = 0;
      for (let i = 0; i < data.length; i += 16) {
        const r = data[i] >> 6;
        const g = data[i + 1] >> 6;
        const b = data[i + 2] >> 6;
        hist[(r << 4) | (g << 2) | b] += 1;
        count += 1;
      }
      if (count > 0) hist.forEach((_, i) => { hist[i] /= count; });
      return hist;
    } finally {
      URL.revokeObjectURL(url);
    }
  };

  const histogramForProduct = async (product: Product): Promise<number[]> => {
    try {
      const res = await fetch(product.imageUrl);
      const blob = await res.blob();
      return await extractHistogram(new File([blob], 'product-image', { type: blob.type || 'image/jpeg' }));
    } catch {
      return [];
    }
  };

  const handleImageSearch = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setImageBusy(true);
    setImageError('');
    setImageMatches([]);
    setFocused(true);
    try {
      const target = await extractHistogram(file);
      if (!target.length) throw new Error('empty');
      const scored = await Promise.all(
        products.map(async (product) => {
          const hist = await histogramForProduct(product);
          if (!hist.length) return { product, score: Number.POSITIVE_INFINITY };
          let score = 0;
          for (let i = 0; i < 64; i += 1) score += Math.abs(target[i] - hist[i]);
          return { product, score };
        })
      );
      scored.sort((a, b) => a.score - b.score);
      setImageMatches(scored.slice(0, 5).map((x) => x.product));
    } catch {
      setImageError('تعذّرت قراءة الصورة. جرّب صورة JPG أو PNG أوضح.');
      setImageMatches([]);
    } finally {
      setImageBusy(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFocused(false);
    onSubmitSearch();
  };

  return (
    <div className="glass-panel border-b border-white/50 dark:border-[#E6C08A]/15 transition-colors relative z-20">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-3">
        <div ref={containerRef} className="relative max-w-2xl mx-auto perspective-stage">
          <form onSubmit={handleSubmit} role="search" aria-label="البحث السريع في الكتالوج">
            <div className="relative flex items-center gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-zinc-500 dark:text-zinc-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={query}
                  onFocus={() => setFocused(true)}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') setFocused(false);
                  }}
                  onChange={(e) => {
                    onQueryChange(e.target.value);
                    setFocused(true);
                  }}
                  placeholder="ابحث باسم الحذاء أو كود المنتج داخل الكتالوج (مثال: سنيكرز، NS-101)..."
                  aria-label="ابحث باسم الحذاء أو كود المنتج"
                  className="w-full pr-10 pl-9 py-2.5 glass-chip rounded-xl text-sm text-[#0F172A] dark:text-zinc-100 placeholder:text-zinc-500 dark:placeholder:text-zinc-400 focus:outline-none focus:border-[#1D3A72] dark:focus:border-[#E6C08A] focus:ring-2 focus:ring-[#1D3A72]/20 transition-all"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => {
                      onQueryChange('');
                      setFocused(false);
                    }}
                    aria-label="مسح البحث"
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200 cursor-pointer p-0.5"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={() => imageInputRef.current?.click()}
                disabled={imageBusy}
                title="بحث بالصورة"
                aria-label="بحث بالصورة: ارفع صورة حذاء وسنعرض الشبيه له"
                className="h-[42px] w-[42px] glass-chip rounded-xl inline-flex items-center justify-center text-[#1D3A72] dark:text-[#E6C08A] hover:border-[#1D3A72] dark:hover:border-[#E6C08A] transition-colors cursor-pointer shrink-0 disabled:opacity-50"
              >
                <Camera className="w-4 h-4" />
              </button>
              <input
                ref={imageInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => void handleImageSearch(e)}
                aria-label="رفع صورة للبحث عن حذاء شبيه"
              />

              <motion.button
                type="submit"
                whileHover={{ scale: 1.04, y: -1 }}
                whileTap={{ scale: 0.96 }}
                className="btn-shine px-4 sm:px-5 py-2.5 bg-brown-cta text-white dark:text-[#0B101B] text-xs sm:text-sm font-semibold rounded-xl transition-all whitespace-nowrap shrink-0 cursor-pointer"
              >
                بحث
              </motion.button>
            </div>
          </form>

          {/* Instant 3D Frosted Glass Live Results Dropdown */}
          <AnimatePresence>
            {showDropdown && (
              <motion.div
                initial={{ opacity: 0, y: 8, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 4, scale: 0.98 }}
                transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                style={{ transformOrigin: 'top center' }}
                className="absolute left-0 right-0 top-full mt-2.5 z-30 glass-modal rounded-2xl overflow-hidden"
              >
                {imageBusy ? (
                  <div className="p-5 text-center text-sm text-zinc-600 dark:text-zinc-400">
                    جاري تحليل الصورة ومقارنتها بمنتجات المتجر...
                  </div>
                ) : imageError ? (
                  <div className="p-5 text-center text-sm text-red-600 dark:text-red-400">{imageError}</div>
                ) : (imageMatches && imageMatches.length > 0 ? imageMatches : quickMatches).length === 0 ? (
                  <div className="p-5 text-center space-y-1">
                    <p className="text-sm font-semibold text-[#0F172A] dark:text-zinc-100">
                      لا توجد نتائج مطابقة لـ «{query.trim()}»
                    </p>
                    <p className="text-xs text-zinc-600 dark:text-zinc-400">
                      تأكد من اسم الحذاء أو كود المنتج وحاول مرة أخرى.
                    </p>
                  </div>
                ) : (
                  <>
                    <div className="divide-y divide-[#1D3A72]/10 dark:divide-[#E6C08A]/15">
                      {(imageMatches && imageMatches.length > 0 ? imageMatches : quickMatches).map((product) => (
                        <motion.button
                          key={product.id}
                          type="button"
                          whileHover={{ x: -3 }}
                          onClick={() => {
                            setFocused(false);
                            onSelectProduct(product);
                          }}
                          className="w-full px-4 py-3 flex items-center justify-between gap-3 text-right hover:bg-white/45 dark:hover:bg-[#17233D]/55 transition-colors cursor-pointer"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-12 h-10 rounded-lg bg-[#EEF3FB] dark:bg-zinc-800 border border-white/60 dark:border-[#E6C08A]/20 overflow-hidden shrink-0">
                              <ShoeImage
                                src={product.imageUrl}
                                alt={product.name}
                                className="w-full h-full object-cover"
                              />
                            </div>
                            <div className="min-w-0 space-y-0.5">
                              <p className="text-sm font-semibold text-[#0F172A] dark:text-zinc-100 truncate">
                                {product.name}
                              </p>
                              <div className="flex items-center gap-2 text-xs text-zinc-600 dark:text-zinc-400">
                                <span>{CATEGORY_LABELS[product.category]}</span>
                                {product.sku && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span className="font-mono-num font-medium text-zinc-700 dark:text-zinc-300">
                                      كود: {product.sku}
                                    </span>
                                  </>
                                )}
                              </div>
                            </div>
                          </div>

                          <span className="font-mono-num text-sm font-bold text-[#0F172A] dark:text-zinc-100 whitespace-nowrap shrink-0">
                            {formatEGP(product.price)}
                          </span>
                        </motion.button>
                      ))}
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setFocused(false);
                        onSubmitSearch();
                      }}
                      className="w-full px-4 py-2.5 bg-white/40 dark:bg-black/25 border-t border-[#1D3A72]/12 dark:border-[#E6C08A]/15 flex items-center justify-center gap-1.5 text-xs font-semibold text-[#1D3A72] dark:text-[#E6C08A] hover:bg-white/60 dark:hover:bg-black/35 transition-colors cursor-pointer"
                    >
                      <span>عرض جميع النتائج في الكتالوج</span>
                      <ArrowLeft className="w-3.5 h-3.5" />
                    </button>
                  </>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
};
