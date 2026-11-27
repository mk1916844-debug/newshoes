import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { ArrowLeft, Footprints } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import type { ShoeCategory } from '../types/store';
import { Tilt3DCard } from './Tilt3DCard';

interface CategoryShowcaseProps {
  selectedCategory: ShoeCategory | 'all';
  onSelectCategory: (category: ShoeCategory | 'all') => void;
}

interface CategoryItem {
  id: ShoeCategory;
  title: string;
  subtitle: string;
  imageUrl: string;
  imageAlt: string;
}

const CATEGORY_CARDS: CategoryItem[] = [
  {
    id: 'running',
    title: 'أحذية رياضية',
    subtitle: 'خفة وتهوية فائقة للجري والتمارين اليومية',
    imageUrl: '/src/assets/images/shoe_runner_cobalt_1795317207380.jpg',
    imageAlt: 'حذاء رياضي للجري بتهوية عالية من New Shoes',
  },
  {
    id: 'classic',
    title: 'أحذية كلاسيكية',
    subtitle: 'جلد طبيعي فاخر لإطلالات العمل والمناسبات',
    imageUrl: '/src/assets/images/shoe_classic_oxford_1795317104864.jpg',
    imageAlt: 'حذاء كلاسيكي رسمي جلد طبيعي من New Shoes',
  },
  {
    id: 'summer',
    title: 'أحذية صيفية',
    subtitle: 'نسيج كتان خفيف ومهوّى لراحة أيام الصيف',
    imageUrl: '/src/assets/images/shoe_summer_loafer_1795324369417.jpg',
    imageAlt: 'حذاء صيفي خفيف من الكتان المهوّى من New Shoes',
  },
  {
    id: 'sneakers',
    title: 'سنيكرز عصري',
    subtitle: 'تصاميم يومية مريحة تناسب كل الإطلالات',
    imageUrl: '/src/assets/images/shoe_sneaker_urban_1795317107807.jpg',
    imageAlt: 'حذاء سنيكرز أبيض عصري من New Shoes',
  },
  {
    id: 'casual',
    title: 'أحذية كاجوال',
    subtitle: 'شمواه ناعم وأناقة هادئة للخروجات اليومية',
    imageUrl: '/src/assets/images/shoe_casual_suede_1795317104232.jpg',
    imageAlt: 'حذاء كاجوال شمواه رملي من New Shoes',
  },
  {
    id: 'boots',
    title: 'بوت شتوي',
    subtitle: 'جلد متين ونعل ثابت ومقاوم للانزلاق',
    imageUrl: '/src/assets/images/shoe_chelsea_boot_1795317105837.jpg',
    imageAlt: 'تشيلسي بوت جلد أسود من New Shoes',
  },
];

export const CategoryShowcase: React.FC<CategoryShowcaseProps> = ({
  selectedCategory,
  onSelectCategory,
}) => {
  const { products } = useStore();
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  const countsByCategory = useMemo(() => {
    const counts: Record<ShoeCategory, number> = {
      sneakers: 0,
      running: 0,
      classic: 0,
      summer: 0,
      casual: 0,
      boots: 0,
    };
    products.forEach((p) => {
      if (p.category in counts) {
        counts[p.category] += 1;
      }
    });
    return counts;
  }, [products]);

  return (
    <section
      id="categories"
      aria-labelledby="categories-heading"
      className="py-10 lg:py-14 border-b border-white/40 dark:border-[#E6C08A]/15 transition-colors"
    >
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        {/* Section Header */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
          className="flex flex-col sm:flex-row sm:items-end justify-between gap-4"
        >
          <div className="space-y-1.5">
            <h2
              id="categories-heading"
              className="font-display text-2xl sm:text-3xl font-bold text-[#0F172A] dark:text-zinc-50"
            >
              تسوق حسب القسم
            </h2>
            <p className="text-sm text-zinc-600 dark:text-zinc-400">
              اختر فئة الحذاء المفضلة لديك لعرض الموديلات المطابقة مباشرة في الكتالوج.
            </p>
          </div>

          <motion.button
            type="button"
            whileHover={{ scale: 1.03, y: -1 }}
            whileTap={{ scale: 0.97 }}
            onClick={() => onSelectCategory('all')}
            className={`glass-chip px-4 py-2 rounded-xl self-start sm:self-auto inline-flex items-center gap-2 text-sm font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
              selectedCategory === 'all'
                ? 'text-[#1D3A72] dark:text-[#E6C08A] ring-1 ring-[#1D3A72]/35 dark:ring-[#E6C08A]/40'
                : 'text-zinc-700 dark:text-zinc-300 hover:text-[#0F172A] dark:hover:text-white'
            }`}
          >
            <span>عرض جميع الأقسام</span>
            <span className="font-mono-num text-xs text-zinc-500 dark:text-zinc-400">
              ({products.length})
            </span>
          </motion.button>
        </motion.div>

        {/* Symmetrical 3x2 Desktop / 2x3 Mobile 3D Glass Category Grid */}
        <div className="grid grid-cols-2 md:grid-cols-3 gap-4 sm:gap-6">
          {CATEGORY_CARDS.map((cat, index) => {
            const isActive = selectedCategory === cat.id;
            const count = countsByCategory[cat.id] || 0;
            const imgFailed = Boolean(failedImages[cat.id]);

            return (
              <Tilt3DCard
                key={cat.id}
                maxTilt={6}
                liftY={-5}
                revealDelay={Math.min((index % 3) * 0.04, 0.12)}
                innerClassName={`rounded-2xl overflow-hidden ${
                  isActive
                    ? 'glass-card ring-2 ring-[#1D3A72]/60 dark:ring-[#E6C08A]/60'
                    : 'glass-card hover:border-[#1D3A72]/40 dark:hover:border-[#E6C08A]/40'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelectCategory(cat.id)}
                  aria-pressed={isActive}
                  className="group w-full h-full text-right flex flex-col focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D3A72] cursor-pointer"
                >
                  {/* Studio Photo Container */}
                  <div className="relative aspect-[4/3] w-full bg-zinc-100/70 dark:bg-zinc-900/60 overflow-hidden">
                    {!imgFailed ? (
                      <img
                        src={cat.imageUrl}
                        alt={cat.imageAlt}
                        referrerPolicy="no-referrer"
                        loading="lazy"
                        onError={() =>
                          setFailedImages((prev) => ({
                            ...prev,
                            [cat.id]: true,
                          }))
                        }
                        className="w-full h-full object-cover group-hover:scale-108 transition-transform duration-500 ease-out"
                      />
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-zinc-400 dark:text-zinc-500 bg-gradient-to-br from-zinc-100 to-zinc-200 dark:from-zinc-800 dark:to-zinc-900">
                        <Footprints className="w-8 h-8" />
                        <span className="text-xs font-medium">{cat.title}</span>
                      </div>
                    )}

                    {/* Subtle glass sheen sweep on hover */}
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 -translate-x-full group-hover:translate-x-full transition-transform duration-700 ease-out bg-gradient-to-r from-transparent via-white/30 dark:via-white/12 to-transparent skew-x-[-18deg]"
                    />
                  </div>

                  {/* Clean Glass Category Metadata */}
                  <div className="p-4 sm:p-5 flex flex-col flex-1 justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-2 text-xs text-zinc-600 dark:text-zinc-400">
                        <span className="font-mono-num">
                          {count > 0 ? `${count} موديل متوفر` : 'قريباً'}
                        </span>
                        {isActive && (
                          <span className="font-semibold text-[#1D3A72] dark:text-[#E6C08A] whitespace-nowrap">
                            القسم النشط
                          </span>
                        )}
                      </div>

                      <h3 className="font-display text-base sm:text-lg font-bold text-[#0F172A] dark:text-zinc-50 group-hover:text-[#1D3A72] dark:group-hover:text-[#E6C08A] transition-colors">
                        {cat.title}
                      </h3>

                      <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed line-clamp-2">
                        {cat.subtitle}
                      </p>
                    </div>

                    <div className="pt-2.5 border-t border-[#1D3A72]/12 dark:border-[#E6C08A]/15 flex items-center justify-between text-xs font-semibold text-zinc-700 dark:text-zinc-300 group-hover:text-[#1D3A72] dark:group-hover:text-[#E6C08A] transition-colors">
                      <span>تصفح القسم</span>
                      <ArrowLeft className="w-3.5 h-3.5 transition-transform duration-200 group-hover:-translate-x-1" />
                    </div>
                  </div>
                </button>
              </Tilt3DCard>
            );
          })}
        </div>
      </div>
    </section>
  );
};
