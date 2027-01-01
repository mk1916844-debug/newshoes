import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { AccountOrdersView } from './components/AccountOrdersView';
import { AdminDashboard } from './components/AdminDashboard';
import { AmbientGlassBackdrop } from './components/AmbientGlassBackdrop';
import { BrandIntro } from './components/BrandIntro';
import { CartDrawer } from './components/CartDrawer';
import { CategoryShowcase } from './components/CategoryShowcase';
import { CheckoutView } from './components/CheckoutView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { FlyToCartOverlay } from './components/FlyToCartOverlay';
import { HeroSection } from './components/HeroSection';
import { Navbar, type ActivePage } from './components/Navbar';
import { ProductCatalog } from './components/ProductCatalog';
import { ProductCompareModal, ProductCompareTray } from './components/ProductCompareModal';
import { ProductDetailView } from './components/ProductDetailView';
import { ProductQuickViewModal } from './components/ProductQuickViewModal';
import { QuickHelpFab } from './components/QuickHelpFab';
import { RecentlyViewedSection } from './components/RecentlyViewedSection';
import { Showroom3DModal } from './components/Showroom3DModal';
import { SizeGuideModal } from './components/SizeGuideModal';
import { StoreFooter } from './components/StoreFooter';
import { StoreSearchBar } from './components/StoreSearchBar';
import { ToastContainer } from './components/ToastContainer';
import { WishlistDrawer } from './components/WishlistDrawer';
import { StoreProvider, useStore } from './context/StoreContext';
import type { Coupon, Product, ShoeCategory } from './types/store';

const RECENTLY_VIEWED_KEY = 'new_shoes_recently_viewed';
const MAX_COMPARE_ITEMS = 3;

const StorefrontShell: React.FC = () => {
  const { products, settings, showToast } = useStore();
  const [activePage, setActivePage] = useState<ActivePage>(() => {
    const params = new URLSearchParams(window.location.search);
    return window.location.hash === '#admin' || params.get('admin') === '1' ? 'admin' : 'store';
  });
  // Intro replays on every full page load/refresh (no storage gate).
  // Only admin deep-links skip it so the dashboard opens instantly.
  const [introPhase, setIntroPhase] = useState<'playing' | 'leaving' | 'done'>(() => {
    const isAdminEntry =
      window.location.hash === '#admin' ||
      new URLSearchParams(window.location.search).get('admin') === '1';
    return isAdminEntry ? 'done' : 'playing';
  });
  const [selectedProductId, setSelectedProductId] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<ShoeCategory | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sizeGuideOpen, setSizeGuideOpen] = useState(false);
  const [showroom3D, setShowroom3D] = useState<{ open: boolean; productId?: string | null }>({
    open: false,
    productId: null,
  });
  const [appliedCoupon, setAppliedCoupon] = useState<Coupon | null>(null);
  const [quickViewProduct, setQuickViewProduct] = useState<Product | null>(null);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [compareModalOpen, setCompareModalOpen] = useState(false);
  const [recentlyViewedIds, setRecentlyViewedIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(RECENTLY_VIEWED_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          return parsed.filter((id): id is string => typeof id === 'string').slice(0, 8);
        }
      }
    } catch {
      // Ignore storage errors
    }
    return [];
  });

  useEffect(() => {
    try {
      localStorage.setItem(RECENTLY_VIEWED_KEY, JSON.stringify(recentlyViewedIds));
    } catch {
      // Ignore storage errors
    }
  }, [recentlyViewedIds]);

  const recordRecentlyViewed = useCallback((productId: string) => {
    setRecentlyViewedIds((prev) => [productId, ...prev.filter((id) => id !== productId)].slice(0, 8));
  }, []);

  const recentlyViewedProducts = useMemo(
    () =>
      recentlyViewedIds
        .map((id) => products.find((p) => p.id === id))
        .filter((p): p is Product => Boolean(p)),
    [recentlyViewedIds, products]
  );

  const comparedProducts = useMemo(
    () =>
      compareIds
        .map((id) => products.find((p) => p.id === id))
        .filter((p): p is Product => Boolean(p)),
    [compareIds, products]
  );

  const handleToggleCompare = useCallback(
    (product: Product) => {
      setCompareIds((prev) => {
        if (prev.includes(product.id)) {
          const next = prev.filter((id) => id !== product.id);
          if (next.length < 2) setCompareModalOpen(false);
          showToast(`تمت إزالة «${product.name}» من المقارنة`, 'info');
          return next;
        }
        if (prev.length >= MAX_COMPARE_ITEMS) {
          showToast(`يمكنك مقارنة حتى ${MAX_COMPARE_ITEMS} أحذية في نفس الوقت`, 'info');
          return prev;
        }
        const next = [...prev, product.id];
        showToast(
          next.length >= 2
            ? `تمت إضافة «${product.name}» — اضغط «قارن الآن» بالأسفل`
            : `تمت إضافة «${product.name}» للمقارنة — اختر حذاءً ثانياً`
        );
        return next;
      });
    },
    [showToast]
  );

  const handleRemoveCompare = useCallback((productId: string) => {
    setCompareIds((prev) => {
      const next = prev.filter((id) => id !== productId);
      if (next.length < 2) setCompareModalOpen(false);
      return next;
    });
  }, []);

  const handleQuickView = useCallback(
    (product: Product) => {
      recordRecentlyViewed(product.id);
      setQuickViewProduct(product);
    },
    [recordRecentlyViewed]
  );

  useEffect(() => {
    document.title = `${settings.storeName || 'New Shoes'} | متجر الأحذية العصرية`;
  }, [settings.storeName]);

  useEffect(() => {
    const onHashChange = () => {
      if (window.location.hash === '#admin') {
        setActivePage('admin');
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        setActivePage('admin');
        window.history.replaceState(null, '', '#admin');
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    };
    window.addEventListener('hashchange', onHashChange);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('hashchange', onHashChange);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  const selectedProduct = selectedProductId
    ? products.find((p) => p.id === selectedProductId) || null
    : null;

  const handleSelectProduct = (product: Product, scrollToReviews = false) => {
    recordRecentlyViewed(product.id);
    setSelectedProductId(product.id);
    setActivePage('product');
    if (scrollToReviews) {
      window.setTimeout(() => {
        document.getElementById('reviews-section')?.scrollIntoView({ behavior: 'smooth' });
      }, 220);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleNavigate = (page: ActivePage) => {
    setActivePage(page);
    if (page === 'admin') {
      window.history.replaceState(null, '', '#admin');
    } else if (window.location.hash === '#admin') {
      window.history.replaceState(null, '', window.location.pathname);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const scrollToCatalog = () => {
    window.setTimeout(() => {
      document.getElementById('catalog')?.scrollIntoView({ behavior: 'smooth' });
    }, 80);
  };

  const handleSelectCategoryFromShowcase = (category: ShoeCategory | 'all') => {
    setSelectedCategory(category);
    scrollToCatalog();
  };

  const handleSubmitTopSearch = () => {
    setSelectedCategory('all');
    if (activePage !== 'store') {
      setActivePage('store');
    }
    scrollToCatalog();
  };

  useEffect(() => {
    if (introPhase === 'done') return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.scrollTo({ top: 0 });
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [introPhase]);

  // Smooth exit: play the CSS curtain-lift, then unmount after it ends.
  const handleIntroFinish = useCallback(() => {
    setIntroPhase((prev) => (prev === 'playing' ? 'leaving' : prev));
  }, []);
  useEffect(() => {
    if (introPhase !== 'leaving') return;
    const t = window.setTimeout(() => setIntroPhase('done'), 560);
    return () => window.clearTimeout(t);
  }, [introPhase]);

  const pageKey = activePage === 'product' ? `product-${selectedProductId || 'none'}` : activePage;

  return (
    <div
      dir="rtl"
      className="relative min-h-screen flex flex-col bg-brown-page text-[#0F172A] dark:text-zinc-100 transition-colors"
    >
      {introPhase !== 'done' && (
        <div key="brand-intro" className={introPhase === 'leaving' ? 'bi-leaving-wrap' : undefined} style={{ display: 'contents' }}>
          <BrandIntro leaving={introPhase === 'leaving'} onFinish={handleIntroFinish} />
        </div>
      )}
      <AmbientGlassBackdrop />

      <div className="relative z-10 flex flex-col min-h-screen">
      <Navbar
        activePage={activePage}
        onNavigate={handleNavigate}
        onScrollToCatalog={scrollToCatalog}
        onOpenSizeGuide={() => setSizeGuideOpen(true)}
        onOpenShowroom3D={() => setShowroom3D({ open: true, productId: selectedProductId })}
        onSelectProductById={(productId) => {
          const found = products.find((p) => p.id === productId);
          if (found) {
            handleSelectProduct(found);
          } else {
            handleNavigate('account');
          }
        }}
      />

      <main className="flex-1">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={pageKey}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
          >
            {activePage === 'store' && (
              <>
                <StoreSearchBar
                  query={searchQuery}
                  onQueryChange={setSearchQuery}
                  onSubmitSearch={handleSubmitTopSearch}
                  onSelectProduct={handleSelectProduct}
                />
                <HeroSection
                  onShopNow={scrollToCatalog}
                  onOpenSizeGuide={() => setSizeGuideOpen(true)}
                  onOpenShowroom3D={(productId) => setShowroom3D({ open: true, productId })}
                />
                <CategoryShowcase
                  selectedCategory={selectedCategory}
                  onSelectCategory={handleSelectCategoryFromShowcase}
                />
                <ProductCatalog
                  onSelectProduct={handleSelectProduct}
                  onQuickView={handleQuickView}
                  compareIds={compareIds}
                  onToggleCompare={handleToggleCompare}
                  selectedCategory={selectedCategory}
                  onSelectCategory={setSelectedCategory}
                  searchQuery={searchQuery}
                  onSearchChange={setSearchQuery}
                />
                <RecentlyViewedSection
                  products={recentlyViewedProducts}
                  onSelectProduct={handleSelectProduct}
                  onQuickView={handleQuickView}
                  compareIds={compareIds}
                  onToggleCompare={handleToggleCompare}
                  onClearHistory={() => setRecentlyViewedIds([])}
                />
              </>
            )}

            {activePage === 'product' && selectedProduct && (
              <>
                <StoreSearchBar
                  query={searchQuery}
                  onQueryChange={setSearchQuery}
                  onSubmitSearch={handleSubmitTopSearch}
                  onSelectProduct={handleSelectProduct}
                />
                <ProductDetailView
                  product={selectedProduct}
                  onBack={() => handleNavigate('store')}
                  onSelectProduct={handleSelectProduct}
                  onQuickView={handleQuickView}
                  compareIds={compareIds}
                  onToggleCompare={handleToggleCompare}
                  recentlyViewedProducts={recentlyViewedProducts}
                  onClearRecentlyViewed={() => setRecentlyViewedIds([])}
                  onBrowseCategory={(category) => {
                    setSelectedCategory(category);
                    setActivePage('store');
                    scrollToCatalog();
                  }}
                  onOpenSizeGuide={() => setSizeGuideOpen(true)}
                  onOpenShowroom3D={(productId) => setShowroom3D({ open: true, productId })}
                />
              </>
            )}

            {activePage === 'product' && !selectedProduct && (
              <ProductCatalog
                onSelectProduct={handleSelectProduct}
                onQuickView={handleQuickView}
                compareIds={compareIds}
                onToggleCompare={handleToggleCompare}
                selectedCategory={selectedCategory}
                onSelectCategory={setSelectedCategory}
                searchQuery={searchQuery}
                onSearchChange={setSearchQuery}
              />
            )}

            {activePage === 'checkout' && (
              <CheckoutView
                appliedCoupon={appliedCoupon}
                onClearCoupon={() => setAppliedCoupon(null)}
                onBackToStore={() => handleNavigate('store')}
                onGoToOrders={() => handleNavigate('account')}
              />
            )}

            {activePage === 'account' && (
              <AccountOrdersView onSelectProduct={handleSelectProduct} />
            )}

            {activePage === 'admin' && <AdminDashboard />}
          </motion.div>
        </AnimatePresence>
      </main>

      <StoreFooter
        onNavigate={handleNavigate}
        onOpenSizeGuide={() => setSizeGuideOpen(true)}
      />

      <CartDrawer
        appliedCoupon={appliedCoupon}
        onApplyCoupon={setAppliedCoupon}
        onProceedToCheckout={() => handleNavigate('checkout')}
      />

      <WishlistDrawer
        onSelectProduct={handleSelectProduct}
        onBrowseCatalog={() => {
          handleNavigate('store');
          scrollToCatalog();
        }}
      />

      <SizeGuideModal open={sizeGuideOpen} onClose={() => setSizeGuideOpen(false)} />

      <Showroom3DModal
        open={showroom3D.open}
        initialProductId={showroom3D.productId}
        onClose={() => setShowroom3D({ open: false, productId: null })}
        onSelectProduct={handleSelectProduct}
      />

      <ProductQuickViewModal
        product={quickViewProduct}
        onClose={() => setQuickViewProduct(null)}
        onViewFullProduct={handleSelectProduct}
        onOpenSizeGuide={() => setSizeGuideOpen(true)}
        isCompared={quickViewProduct ? compareIds.includes(quickViewProduct.id) : false}
        onToggleCompare={handleToggleCompare}
      />

      <ProductCompareModal
        open={compareModalOpen}
        items={comparedProducts}
        onClose={() => setCompareModalOpen(false)}
        onRemove={handleRemoveCompare}
        onSelectProduct={handleSelectProduct}
        onQuickView={handleQuickView}
      />

      {activePage !== 'admin' && (
        <ProductCompareTray
          items={comparedProducts}
          onRemove={handleRemoveCompare}
          onClear={() => {
            setCompareIds([]);
            setCompareModalOpen(false);
          }}
          onOpenModal={() => setCompareModalOpen(true)}
          liftAboveMobileBar={activePage === 'product' && Boolean(selectedProduct)}
        />
      )}

      <FlyToCartOverlay />

      {activePage !== 'admin' && (
        <QuickHelpFab
          currentProduct={activePage === 'product' ? selectedProduct : null}
          onOpenSizeGuide={() => setSizeGuideOpen(true)}
          liftAboveMobileBar={activePage === 'product' && Boolean(selectedProduct)}
        />
      )}

      <ToastContainer />
      </div>
    </div>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <MotionConfig reducedMotion="user">
        <StoreProvider>
          <StorefrontShell />
        </StoreProvider>
      </MotionConfig>
    </ErrorBoundary>
  );
}
