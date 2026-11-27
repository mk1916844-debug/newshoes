import React, { useEffect, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { AccountOrdersView } from './components/AccountOrdersView';
import { AdminDashboard } from './components/AdminDashboard';
import { AmbientGlassBackdrop } from './components/AmbientGlassBackdrop';
import { CartDrawer } from './components/CartDrawer';
import { CategoryShowcase } from './components/CategoryShowcase';
import { CheckoutView } from './components/CheckoutView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { FlyToCartOverlay } from './components/FlyToCartOverlay';
import { HeroSection } from './components/HeroSection';
import { Navbar, type ActivePage } from './components/Navbar';
import { ProductCatalog } from './components/ProductCatalog';
import { ProductDetailView } from './components/ProductDetailView';
import { QuickHelpFab } from './components/QuickHelpFab';
import { SizeGuideModal } from './components/SizeGuideModal';
import { StoreFooter } from './components/StoreFooter';
import { StoreSearchBar } from './components/StoreSearchBar';
import { ToastContainer } from './components/ToastContainer';
import { StoreProvider, useStore } from './context/StoreContext';
import type { Coupon, Product, ShoeCategory } from './types/store';

const StorefrontShell: React.FC = () => {
  const { products, settings } = useStore();
  const [activePage, setActivePage] = useState<ActivePage>(() => {
    const params = new URLSearchParams(window.location.search);
    return window.location.hash === '#admin' || params.get('admin') === '1' ? 'admin' : 'store';
  });
  const [selectedProductId, setSelectedProductId] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<ShoeCategory | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sizeGuideOpen, setSizeGuideOpen] = useState(false);
  const [appliedCoupon, setAppliedCoupon] = useState<Coupon | null>(null);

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

  const pageKey = activePage === 'product' ? `product-${selectedProductId || 'none'}` : activePage;

  return (
    <div
      dir="rtl"
      className="relative min-h-screen flex flex-col bg-brown-page text-[#0F172A] dark:text-zinc-100 transition-colors"
    >
      <AmbientGlassBackdrop />

      <div className="relative z-10 flex flex-col min-h-screen">
      <Navbar
        activePage={activePage}
        onNavigate={handleNavigate}
        onScrollToCatalog={scrollToCatalog}
        onOpenSizeGuide={() => setSizeGuideOpen(true)}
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
                />
                <CategoryShowcase
                  selectedCategory={selectedCategory}
                  onSelectCategory={handleSelectCategoryFromShowcase}
                />
                <ProductCatalog
                  onSelectProduct={handleSelectProduct}
                  selectedCategory={selectedCategory}
                  onSelectCategory={setSelectedCategory}
                  searchQuery={searchQuery}
                  onSearchChange={setSearchQuery}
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
                  onBrowseCategory={(category) => {
                    setSelectedCategory(category);
                    setActivePage('store');
                    scrollToCatalog();
                  }}
                  onOpenSizeGuide={() => setSizeGuideOpen(true)}
                />
              </>
            )}

            {activePage === 'product' && !selectedProduct && (
              <ProductCatalog
                onSelectProduct={handleSelectProduct}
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

      <SizeGuideModal open={sizeGuideOpen} onClose={() => setSizeGuideOpen(false)} />

      <FlyToCartOverlay />

      {activePage !== 'admin' && (
        <QuickHelpFab
          currentProduct={activePage === 'product' ? selectedProduct : null}
          onOpenSizeGuide={() => setSizeGuideOpen(true)}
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
