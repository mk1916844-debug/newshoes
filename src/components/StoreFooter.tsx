import React, { useRef } from 'react';
import { motion } from 'motion/react';
import { MessageCircle, Phone, Ruler } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { buildWhatsAppLink } from '../services/storeService';
import { formatEGP } from '../types/store';
import type { ActivePage } from './Navbar';
import { Tilt3DCard } from './Tilt3DCard';

interface StoreFooterProps {
  onNavigate: (page: ActivePage) => void;
  onOpenSizeGuide: () => void;
}

export const StoreFooter: React.FC<StoreFooterProps> = ({ onNavigate, onOpenSizeGuide }) => {
  const { settings } = useStore();
  const tapStateRef = useRef<{ count: number; lastTap: number }>({ count: 0, lastTap: 0 });

  const handleSecretAdminTap = () => {
    const now = Date.now();
    if (now - tapStateRef.current.lastTap > 2500) {
      tapStateRef.current = { count: 1, lastTap: now };
      return;
    }
    const nextCount = tapStateRef.current.count + 1;
    if (nextCount >= 5) {
      tapStateRef.current = { count: 0, lastTap: 0 };
      onNavigate('admin');
    } else {
      tapStateRef.current = { count: nextCount, lastTap: now };
    }
  };

  return (
    <>
      {/* Craftsmanship & Retail Assurance Strip with 3D Glass Cards */}
      <section className="border-t border-white/45 dark:border-[#E6C08A]/15 py-12">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <Tilt3DCard maxTilt={7} liftY={-5} revealDelay={0} innerClassName="glass-card rounded-2xl p-6 space-y-2">
              <h3 className="font-display text-base font-bold text-[#0F172A] dark:text-zinc-100">
                01. خامات مختارة وفحص قبل الشحن
              </h3>
              <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
                يُفحص كل حذاء يدوياً قبل التغليف لضمان سلامة الخياطة والنعال وتطابق المقاس المطلوب
                بدقة.
              </p>
            </Tilt3DCard>

            <Tilt3DCard maxTilt={7} liftY={-5} revealDelay={0.08} innerClassName="glass-card rounded-2xl p-6 space-y-2">
              <h3 className="font-display text-base font-bold text-[#0F172A] dark:text-zinc-100">
                02. دفع آمن ومرن عند الاستلام
              </h3>
              <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
                ادفع نقداً عند استلام طلبك ومعاينته، مع شحن مجاني للطلبات فوق{' '}
                <span className="font-mono-num text-[#0F172A] dark:text-zinc-100 font-medium">
                  {formatEGP(settings.freeShippingThreshold)}
                </span>
                .
              </p>
            </Tilt3DCard>

            <Tilt3DCard maxTilt={7} liftY={-5} revealDelay={0.16} innerClassName="glass-card rounded-2xl p-6 space-y-2">
              <h3 className="font-display text-base font-bold text-[#0F172A] dark:text-zinc-100">
                03. استبدال مريح للمقاس خلال 14 يوماً
              </h3>
              <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
                إذا لم يناسبك المقاس يمكنك استبداله بسهولة، أو مراجعة{' '}
                <button
                  type="button"
                  onClick={onOpenSizeGuide}
                  className="text-[#1D3A72] dark:text-[#E6C08A] font-medium hover:underline cursor-pointer"
                >
                  دليل المقاسات بالسنتيمتر
                </button>{' '}
                قبل الطلب.
              </p>
            </Tilt3DCard>
          </div>
        </div>
      </section>

      {/* Frosted Smoked-Brown Glass Footer */}
      <footer className="border-t border-white/50 dark:border-[#E6C08A]/18 bg-brown-footer py-10">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 space-y-8"
        >
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="space-y-2.5">
              <p className="font-display text-lg font-extrabold text-[#0F172A] dark:text-zinc-100">
                {settings.storeName}
              </p>
              <p className="text-sm text-zinc-700 dark:text-zinc-400 leading-relaxed max-w-xs">
                {settings.storeAddress}
              </p>
            </div>

            <div className="space-y-2.5">
              <p className="text-xs font-semibold text-zinc-600 dark:text-zinc-400">روابط سريعة</p>
              <div className="flex flex-col items-start gap-2 text-sm text-zinc-700 dark:text-zinc-300">
                <button
                  type="button"
                  onClick={() => onNavigate('store')}
                  className="hover:text-[#1D3A72] dark:hover:text-[#E6C08A] transition-colors cursor-pointer"
                >
                  تشكيلة الأحذية
                </button>
                <button
                  type="button"
                  onClick={onOpenSizeGuide}
                  className="inline-flex items-center gap-1.5 hover:text-[#1D3A72] dark:hover:text-[#E6C08A] transition-colors cursor-pointer"
                >
                  <Ruler className="w-3.5 h-3.5" />
                  <span>دليل المقاسات</span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('account')}
                  className="hover:text-[#1D3A72] dark:hover:text-[#E6C08A] transition-colors cursor-pointer"
                >
                  تتبع طلباتي والمفضلة
                </button>
              </div>
            </div>

            <div className="space-y-2.5">
              <p className="text-xs font-semibold text-zinc-600 dark:text-zinc-400">
                خدمة العملاء والتواصل
              </p>
              <div className="space-y-2 text-sm text-zinc-700 dark:text-zinc-300">
                {settings.supportPhone && (
                  <p className="flex items-center gap-2 font-mono-num">
                    <Phone className="w-4 h-4 text-zinc-600 dark:text-zinc-400" />
                    <span>{settings.supportPhone}</span>
                  </p>
                )}
                {settings.supportEmail && (
                  <p className="text-xs text-zinc-600 dark:text-zinc-400 font-mono-num">
                    {settings.supportEmail}
                  </p>
                )}
                {settings.whatsappNumber && (
                  <a
                    href={buildWhatsAppLink(
                      settings.whatsappNumber,
                      `مرحباً ${settings.storeName}، لدي استفسار بخصوص الأحذية.`
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 text-sm font-medium text-emerald-700 dark:text-emerald-400 hover:underline pt-1"
                  >
                    <MessageCircle className="w-4 h-4" />
                    <span>تواصل مباشر عبر واتساب</span>
                  </a>
                )}
              </div>
            </div>
          </div>

          <div className="pt-6 border-t border-[#1D3A72]/15 dark:border-[#E6C08A]/15 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-zinc-600 dark:text-zinc-400">
            <p onClick={handleSecretAdminTap} className="select-none cursor-default">
              © {new Date().getFullYear()} {settings.storeName}. جميع الحقوق محفوظة.
            </p>
            <p>الدفع عند الاستلام · الشحن لجميع المحافظات</p>
          </div>
        </motion.div>
      </footer>
    </>
  );
};
