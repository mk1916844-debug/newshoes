import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useScroll } from 'motion/react';
import { Bell, CheckCheck, Heart, Mail, Moon, ShoppingBag, Sun, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatArabicDate } from '../services/storeService';

export type ActivePage = 'store' | 'product' | 'checkout' | 'account' | 'admin';

interface NavbarProps {
  activePage: ActivePage;
  onNavigate: (page: ActivePage) => void;
  onScrollToCatalog: () => void;
  onOpenSizeGuide: () => void;
  onOpenShowroom3D: () => void;
  onSelectProductById?: (productId: string) => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  activePage,
  onNavigate,
  onScrollToCatalog,
  onOpenSizeGuide,
  onOpenShowroom3D,
  onSelectProductById,
}) => {
  const {
    settings,
    cartCount,
    setCartOpen,
    user,
    userNotifications,
    unreadNotificationsCount,
    markNotificationAsRead,
    markAllNotificationsAsRead,
    theme,
    toggleTheme,
    cartBumpKey,
    wishlist,
    setWishlistOpen,
    wishlistBumpKey,
  } = useStore();
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!notifOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [notifOpen]);

  const { scrollYProgress } = useScroll();

  const isStoreActive = activePage === 'store' || activePage === 'product';

  return (
    <div className="sticky top-0 z-40">
      <AnimatePresence initial={false}>
        {!bannerDismissed && settings.announcementText && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden bg-gradient-to-l from-[#0E172A] via-[#1B2D52] to-[#0E172A] dark:from-[#0E1628] dark:via-[#1B2B4B] dark:to-[#0E1628] text-[#FDF6EE] border-b border-[#334C7D]/40 dark:border-[#E6C08A]/25 text-xs"
          >
            <div className="max-w-[1280px] mx-auto flex items-center justify-between gap-4 py-2 px-4">
              <span className="w-4 shrink-0 hidden sm:block" aria-hidden="true" />
              <p className="text-center truncate font-medium">{settings.announcementText}</p>
              <button
                type="button"
                onClick={() => setBannerDismissed(true)}
                aria-label="إغلاق الشريط العلوي"
                className="text-[#D8BFA5] hover:text-white transition-colors shrink-0 cursor-pointer p-0.5"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <header className="relative glass-panel border-b border-white/55 dark:border-[#E6C08A]/18 transition-colors">
        <div className="max-w-[1280px] mx-auto px-3 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3 md:gap-8">
          {/* Zone 1: Single-element brand wordmark */}
          <motion.button
            type="button"
            whileHover={{ scale: 1.04, y: -1 }}
            whileTap={{ scale: 0.96 }}
            onClick={() => onNavigate('store')}
            className="font-display text-lg sm:text-xl font-extrabold tracking-tight text-[#0F172A] dark:text-zinc-50 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {settings.storeName || 'New Shoes'}
          </motion.button>

          {/* Zone 2: Clean single-line text navigation links with sliding indicator */}
          <nav
            aria-label="التنقل الرئيسي"
            className="flex items-center gap-3 sm:gap-6 lg:gap-8 text-xs sm:text-sm font-medium"
          >
            <button
              type="button"
              onClick={() => {
                onNavigate('store');
                onScrollToCatalog();
              }}
              className={`relative whitespace-nowrap shrink-0 py-1.5 transition-colors cursor-pointer ${
                isStoreActive
                  ? 'text-[#0F172A] dark:text-white font-semibold'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-[#0F172A] dark:hover:text-white'
              }`}
            >
              <span>التشكيلة</span>
              {isStoreActive && (
                <motion.span
                  layoutId="navbar-active-underline"
                  transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  className="absolute bottom-0 inset-x-0 h-0.5 bg-[#142B57] dark:bg-[#E6C08A] rounded-full"
                />
              )}
            </button>

            <button
              type="button"
              onClick={onOpenShowroom3D}
              className="whitespace-nowrap shrink-0 py-1.5 text-[#1D3A72] dark:text-[#E6C08A] font-semibold hover:opacity-80 transition-opacity cursor-pointer"
            >
              استوديو 3D
            </button>

            <button
              type="button"
              onClick={onOpenSizeGuide}
              className="whitespace-nowrap shrink-0 py-1.5 text-zinc-600 dark:text-zinc-400 hover:text-[#0F172A] dark:hover:text-white transition-colors cursor-pointer hidden md:inline-block"
            >
              دليل المقاسات
            </button>

            <button
              type="button"
              onClick={() => onNavigate('account')}
              className={`relative whitespace-nowrap shrink-0 py-1.5 transition-colors cursor-pointer ${
                activePage === 'account'
                  ? 'text-[#0F172A] dark:text-white font-semibold'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-[#0F172A] dark:hover:text-white'
              }`}
            >
              <span>{user ? 'طلباتي' : 'حسابي'}</span>
              {activePage === 'account' && (
                <motion.span
                  layoutId="navbar-active-underline"
                  transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  className="absolute bottom-0 inset-x-0 h-0.5 bg-[#142B57] dark:bg-[#E6C08A] rounded-full"
                />
              )}
            </button>

            {activePage === 'admin' && (
              <button
                type="button"
                onClick={() => onNavigate('admin')}
                className="relative whitespace-nowrap shrink-0 py-1.5 transition-colors cursor-pointer text-[#1D3A72] dark:text-[#E6C08A] font-bold"
              >
                <span>الإدارة</span>
                <motion.span
                  layoutId="navbar-active-underline"
                  transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  className="absolute bottom-0 inset-x-0 h-0.5 bg-[#1D3A72] dark:bg-[#E6C08A] rounded-full"
                />
              </button>
            )}
          </nav>

          {/* Zone 3: Notifications (when signed in) + Theme switch + Primary Shopping Bag CTA */}
          <div className="flex items-center gap-2 shrink-0 perspective-stage">
            {user && (
              <div ref={notifRef} className="relative shrink-0">
                <motion.button
                  type="button"
                  whileHover={{ scale: 1.07, y: -1 }}
                  whileTap={{ scale: 0.92 }}
                  onClick={() => setNotifOpen((prev) => !prev)}
                  aria-label="إشعارات الطلبات"
                  title="إشعارات حالة طلباتك"
                  className="relative w-9 h-9 inline-flex items-center justify-center rounded-xl glass-chip text-zinc-700 dark:text-zinc-200 hover:brightness-105 transition-all cursor-pointer shrink-0"
                >
                  <Bell className="w-4 h-4" />
                  {unreadNotificationsCount > 0 && (
                    <span className="absolute -top-1 -left-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#1D3A72] dark:bg-[#E6C08A] text-white dark:text-[#0B101B] text-[10px] font-bold font-mono-num flex items-center justify-center shadow-sm">
                      {unreadNotificationsCount > 9 ? '9+' : unreadNotificationsCount}
                    </span>
                  )}
                </motion.button>

                <AnimatePresence>
                  {notifOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: 8, scale: 0.97 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 4, scale: 0.97 }}
                      transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                      style={{ transformOrigin: 'top left' }}
                      className="absolute left-0 mt-2.5 w-80 sm:w-96 glass-modal rounded-2xl overflow-hidden z-50"
                    >
                      <div className="px-4 py-3 border-b border-[#1D3A72]/15 dark:border-[#E6C08A]/15 flex items-center justify-between gap-2">
                        <span className="font-display text-sm font-bold text-[#0F172A] dark:text-zinc-100">
                          الإشعارات والتنبيهات
                        </span>
                        {unreadNotificationsCount > 0 && (
                          <button
                            type="button"
                            onClick={() => void markAllNotificationsAsRead()}
                            className="inline-flex items-center gap-1 text-[11px] font-medium text-[#1D3A72] dark:text-[#E6C08A] hover:underline cursor-pointer"
                          >
                            <CheckCheck className="w-3.5 h-3.5" />
                            <span>تحديد الكل كمقروء</span>
                          </button>
                        )}
                      </div>

                      <div className="max-h-80 overflow-y-auto divide-y divide-[#1D3A72]/10 dark:divide-[#E6C08A]/12">
                        {userNotifications.length === 0 ? (
                          <div className="p-6 text-center text-xs text-zinc-600 dark:text-zinc-400">
                            لا توجد إشعارات جديدة حالياً. ستصلك هنا تحديثات حالة طلباتك أولاً بأول.
                          </div>
                        ) : (
                          userNotifications.map((ntf) => (
                            <button
                              key={ntf.id}
                              type="button"
                              onClick={() => {
                                if (!ntf.read) void markNotificationAsRead(ntf.id);
                                setNotifOpen(false);
                                if (ntf.type === 'price_drop' && ntf.orderId && onSelectProductById) {
                                  onSelectProductById(ntf.orderId);
                                } else if (ntf.type === 'order_status') {
                                  onNavigate('account');
                                }
                              }}
                              className={`w-full text-right px-4 py-3 transition-colors hover:bg-white/45 dark:hover:bg-white/5 cursor-pointer space-y-1 ${
                                !ntf.read ? 'bg-[#E5EEF9]/55 dark:bg-[#1A2845]/45' : ''
                              }`}
                            >
                              <div className="flex items-start justify-between gap-2">
                                <span className="text-xs font-bold text-[#0F172A] dark:text-zinc-100">
                                  {ntf.title}
                                </span>
                                {!ntf.read && (
                                  <span className="text-[10px] font-semibold text-[#1D3A72] dark:text-[#E6C08A] shrink-0">
                                    جديد
                                  </span>
                                )}
                              </div>
                              <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
                                {ntf.message}
                              </p>
                              <div className="flex items-center justify-between text-[10px] text-zinc-500 dark:text-zinc-500 pt-0.5">
                                <span>{formatArabicDate(ntf.createdAt)}</span>
                                {ntf.emailSent && (
                                  <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400">
                                    <Mail className="w-3 h-3" />
                                    <span>أُرسل بالبريد</span>
                                  </span>
                                )}
                              </div>
                            </button>
                          ))
                        )}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )}

            <div className="relative shrink-0">
              {wishlistBumpKey > 0 && (
                <motion.span
                  key={`wish-ripple-${wishlistBumpKey}`}
                  aria-hidden="true"
                  initial={{ scale: 0.85, opacity: 0.7 }}
                  animate={{ scale: 1.55, opacity: 0 }}
                  transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
                  className="pointer-events-none absolute inset-0 rounded-xl border-2 border-red-500/80 dark:border-red-400/80"
                />
              )}
              <motion.button
                id="navbar-wishlist-button"
                key={`wish-btn-${wishlistBumpKey}`}
                type="button"
                initial={wishlistBumpKey > 0 ? { scale: 1.22 } : false}
                animate={{ scale: 1 }}
                transition={{ type: 'spring', stiffness: 480, damping: 16 }}
                whileHover={{ scale: 1.07, y: -1 }}
                whileTap={{ scale: 0.92 }}
                onClick={() => setWishlistOpen(true)}
                aria-label="قائمة الرغبات"
                title="قائمة الرغبات"
                className="relative w-9 h-9 inline-flex items-center justify-center rounded-xl glass-chip text-zinc-700 dark:text-zinc-200 hover:brightness-105 transition-all cursor-pointer shrink-0"
              >
                <Heart
                  className={`w-4 h-4 transition-colors ${
                    wishlist.length > 0
                      ? 'fill-red-500 text-red-500'
                      : 'text-zinc-700 dark:text-zinc-200'
                  }`}
                />
                {wishlist.length > 0 && (
                  <motion.span
                    key={wishlist.length}
                    initial={{ scale: 1.45 }}
                    animate={{ scale: 1 }}
                    transition={{ type: 'spring', stiffness: 520, damping: 16 }}
                    className="absolute -top-1 -left-1 min-w-[18px] h-[18px] px-1 rounded-full bg-red-500 text-white text-[10px] font-bold font-mono-num flex items-center justify-center shadow-sm"
                  >
                    {wishlist.length > 99 ? '99+' : wishlist.length}
                  </motion.span>
                )}
              </motion.button>
            </div>

            <motion.button
              type="button"
              whileHover={{ scale: 1.07, y: -1 }}
              whileTap={{ scale: 0.92 }}
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'التبديل إلى الوضع الفاتح' : 'التبديل إلى الوضع الداكن'}
              title={theme === 'dark' ? 'الوضع الفاتح' : 'الوضع الداكن'}
              className="w-9 h-9 inline-flex items-center justify-center rounded-xl glass-chip text-zinc-700 dark:text-zinc-200 hover:brightness-105 transition-all cursor-pointer shrink-0 overflow-hidden"
            >
              <AnimatePresence mode="wait" initial={false}>
                {theme === 'dark' ? (
                  <motion.span
                    key="sun"
                    initial={{ rotate: -90, opacity: 0, scale: 0.5 }}
                    animate={{ rotate: 0, opacity: 1, scale: 1 }}
                    exit={{ rotate: 90, opacity: 0, scale: 0.5 }}
                    transition={{ duration: 0.22 }}
                  >
                    <Sun className="w-4 h-4 text-amber-400" />
                  </motion.span>
                ) : (
                  <motion.span
                    key="moon"
                    initial={{ rotate: 90, opacity: 0, scale: 0.5 }}
                    animate={{ rotate: 0, opacity: 1, scale: 1 }}
                    exit={{ rotate: -90, opacity: 0, scale: 0.5 }}
                    transition={{ duration: 0.22 }}
                  >
                    <Moon className="w-4 h-4" />
                  </motion.span>
                )}
              </AnimatePresence>
            </motion.button>

            <div className="relative shrink-0">
              {cartBumpKey > 0 && (
                <motion.span
                  key={`ripple-${cartBumpKey}`}
                  aria-hidden="true"
                  initial={{ scale: 0.9, opacity: 0.75 }}
                  animate={{ scale: 1.55, opacity: 0 }}
                  transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
                  className="pointer-events-none absolute inset-0 rounded-lg border-2 border-[#1D3A72] dark:border-[#E6C08A]"
                />
              )}
              <motion.button
                id="navbar-cart-button"
                key={`cart-btn-${cartBumpKey}`}
                type="button"
                initial={cartBumpKey > 0 ? { scale: 1.18, rotate: -6 } : false}
                animate={{ scale: 1, rotate: 0 }}
                transition={{ type: 'spring', stiffness: 460, damping: 16 }}
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.96 }}
                onClick={() => setCartOpen(true)}
                className="btn-shine relative inline-flex items-center gap-2 px-3.5 sm:px-4 py-2 bg-brown-cta text-white dark:text-[#0B101B] text-xs sm:text-sm font-semibold rounded-lg transition-all whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ShoppingBag className="w-4 h-4" />
                <span className="hidden sm:inline">السلة</span>
                <motion.span
                  key={cartCount}
                  initial={{ scale: 1.55 }}
                  animate={{ scale: 1 }}
                  transition={{ type: 'spring', stiffness: 520, damping: 16 }}
                  className="font-mono-num text-xs bg-white/15 dark:bg-[#0B101B]/15 px-1.5 py-0.5 rounded"
                >
                  {cartCount}
                </motion.span>
              </motion.button>
            </div>
          </div>
        </div>

        {/* Scroll Progress Accent Bar */}
        <motion.div
          style={{ scaleX: scrollYProgress }}
          className="absolute bottom-0 inset-x-0 h-[2px] bg-gradient-to-l from-[#142B57] via-[#2A5096] to-[#DFB287] dark:from-[#E5B889] dark:via-[#C7854A] dark:to-[#784321] origin-right pointer-events-none will-change-transform"
        />
      </header>
    </div>
  );
};
