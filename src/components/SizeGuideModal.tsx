import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Footprints, Ruler, X } from 'lucide-react';
import { getSizeFromFootCm, SIZE_GUIDE_ROWS } from '../types/store';

interface SizeGuideModalProps {
  open: boolean;
  onClose: () => void;
}

export const SizeGuideModal: React.FC<SizeGuideModalProps> = ({ open, onClose }) => {
  const [footCm, setFootCm] = useState('');
  const recommended = useMemo(() => getSizeFromFootCm(Number(footCm)), [footCm]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#140B06]/55 backdrop-blur-[4px] p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="size-guide-title"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="glass-modal rounded-2xl max-w-xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-6 shadow-2xl will-change-transform"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#1D3A72]/15 dark:border-[#E6C08A]/15 pb-4">
              <div className="flex items-center gap-2.5">
                <Ruler className="w-5 h-5 text-[#1D3A72] dark:text-[#E6C08A]" />
                <h2
                  id="size-guide-title"
                  className="font-display text-lg font-bold text-[#0F172A] dark:text-zinc-100"
                >
                  دليل مقاسات الأحذية (New Shoes)
                </h2>
              </div>
              <motion.button
                type="button"
                whileHover={{ rotate: 90, scale: 1.08 }}
                whileTap={{ scale: 0.9 }}
                onClick={onClose}
                aria-label="إغلاق"
                className="p-2 rounded-xl text-zinc-600 dark:text-zinc-400 hover:bg-white/50 dark:hover:bg-white/10 hover:text-[#0F172A] dark:hover:text-zinc-100 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </motion.button>
            </div>

            <div className="text-sm text-zinc-700 dark:text-zinc-300 space-y-2 leading-relaxed">
              <p className="font-medium text-[#0F172A] dark:text-zinc-100">
                كيف تقيس قدمك بدقة في المنزل؟
              </p>
              <p>
                1. ضع ورقة بيضاء على الأرض بجانب الحائط وقف عليها وكعبك ملامس للحائط.
              </p>
              <p>
                2. ضع علامة عند أطول إصبع في القدم، ثم قس المسافة من طرف الورقة حتى العلامة بالسنتيمتر.
              </p>
              <p>
                3. إذا كان المقاس بين رقمين، ننصح باختيار المقاس الأكبر لراحة أفضل طوال اليوم.
              </p>
            </div>


            <div className="glass-chip rounded-xl p-4 space-y-3">
              <p className="inline-flex items-center gap-2 text-sm font-bold text-[#0F172A] dark:text-zinc-100">
                <Footprints className="w-4 h-4 text-[#1D3A72] dark:text-[#E6C08A]" />
                محدّد المقاس حسب طول قدمك
              </p>
              <div className="flex flex-col sm:flex-row gap-3 sm:items-end">
                <label className="flex-1 space-y-1.5">
                  <span className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
                    طول القدم بالسنتيمتر (سم)
                  </span>
                  <input
                    type="number"
                    inputMode="decimal"
                    min="20"
                    max="33"
                    step="0.1"
                    value={footCm}
                    onChange={(e) => setFootCm(e.target.value)}
                    placeholder="مثال: 27"
                    aria-label="طول القدم بالسنتيمتر"
                    className="w-full px-3 py-2.5 glass-chip rounded-xl text-sm text-[#0F172A] dark:text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-[#1D3A72] dark:focus:border-[#E6C08A] font-mono-num"
                  />
                </label>
                <div className="text-sm rounded-xl px-4 py-2.5 bg-white/50 dark:bg-black/25 border border-[#1D3A72]/15 dark:border-[#E6C08A]/20 min-w-[170px]">
                  {recommended ? (
                    <span>
                      مقاسك المناسب: <strong className="font-mono-num">EU {recommended.eu}</strong>{' '}
                      <span className="text-xs text-zinc-500 dark:text-zinc-400">(حتى {recommended.cm} سم)</span>
                    </span>
                  ) : (
                    <span className="text-zinc-500 dark:text-zinc-400 text-xs">
                      اكتب طول قدمك بالسنتيمتر وهنقولك المقاس.
                    </span>
                  )}
                </div>
              </div>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                لو قدمك العريضة أو هتلبس شراب سميك، اختار المقاس الأكبر درجة.
              </p>
            </div>

            <div className="overflow-x-auto glass-chip rounded-xl">
              <table className="w-full text-sm text-right">
                <thead className="bg-white/40 dark:bg-black/25 text-zinc-700 dark:text-zinc-300 border-b border-[#1D3A72]/15 dark:border-[#E6C08A]/15">
                  <tr>
                    <th className="py-2.5 px-4 font-semibold">المقاس الأوروبي (EU)</th>
                    <th className="py-2.5 px-4 font-semibold">طول القدم (سم)</th>
                    <th className="py-2.5 px-4 font-semibold">UK</th>
                    <th className="py-2.5 px-4 font-semibold">US</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1D3A72]/10 dark:divide-[#E6C08A]/12 font-mono-num">
                  {SIZE_GUIDE_ROWS.map((row) => (
                    <tr key={row.eu} className="hover:bg-white/40 dark:hover:bg-white/5">
                      <td className="py-2.5 px-4 font-semibold text-[#0F172A] dark:text-zinc-100">
                        {row.eu}
                      </td>
                      <td className="py-2.5 px-4 text-zinc-700 dark:text-zinc-300">{row.cm} سم</td>
                      <td className="py-2.5 px-4 text-zinc-600 dark:text-zinc-400">{row.uk}</td>
                      <td className="py-2.5 px-4 text-zinc-600 dark:text-zinc-400">{row.us}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex justify-end">
              <motion.button
                type="button"
                whileHover={{ scale: 1.04, y: -1 }}
                whileTap={{ scale: 0.96 }}
                onClick={onClose}
                className="btn-shine px-5 py-2.5 bg-brown-cta text-white dark:text-[#0B101B] text-sm font-medium rounded-xl transition-all cursor-pointer"
              >
                فهمت، إغلاق
              </motion.button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
