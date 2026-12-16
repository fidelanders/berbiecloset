import React, { useState, useEffect, useCallback, lazy, Suspense } from 'react';
import { CartProvider } from './context/CartContext';
import { CatalogProvider, useCatalog } from './context/CatalogContext';
import { FirebaseAuthProvider } from './context/FirebaseAuthContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { HomeView } from './views/HomeView';
import { MessageCircle } from 'lucide-react';
import { getWhatsAppUrl } from './data/products';

const ShopView = lazy(() => import('./views/ShopView').then((m) => ({ default: m.ShopView })));
const ProductView = lazy(() => import('./views/ProductView').then((m) => ({ default: m.ProductView })));
const BagView = lazy(() => import('./views/BagView').then((m) => ({ default: m.BagView })));
const AboutView = lazy(() => import('./views/AboutView').then((m) => ({ default: m.AboutView })));
const ContactView = lazy(() => import('./views/ContactView').then((m) => ({ default: m.ContactView })));
const StudioView = lazy(() => import('./views/StudioView').then((m) => ({ default: m.StudioView })));
const CartDrawer = lazy(() => import('./components/CartDrawer').then((m) => ({ default: m.CartDrawer })));

type Page = 'home' | 'shop' | 'product' | 'bag' | 'about' | 'contact' | 'studio';

const PAGE_TITLES: Record<Page, string> = {
  home: 'BERBIECLOSET',
  shop: 'The Collection · BERBIECLOSET',
  product: 'Look · BERBIECLOSET',
  bag: 'Your Bag · BERBIECLOSET',
  about: 'Our Story · BERBIECLOSET',
  contact: 'Contact · BERBIECLOSET',
  studio: 'BERBIECLOSET',
};

function AppShell() {
  const { products } = useCatalog();
  const [currentPage, setCurrentPage] = useState<Page>('home');
  const [selectedProductId, setSelectedProductId] = useState<number>(1);

  const parseRoute = useCallback(() => {
    const hash = window.location.hash.replace(/^#\/?/, '');
    if (!hash) {
      setCurrentPage('home');
      return;
    }

    if (hash.startsWith('product')) {
      const match = hash.match(/(?:id=|\/)(\d+)/);
      if (match) {
        setSelectedProductId(parseInt(match[1], 10));
      }
      setCurrentPage('product');
    } else if (hash === 'bc-vault') {
      setCurrentPage('studio');
    } else if (['shop', 'bag', 'about', 'contact'].includes(hash)) {
      setCurrentPage(hash as Page);
    } else {
      setCurrentPage('home');
    }
  }, []);

  useEffect(() => {
    parseRoute();
    window.addEventListener('hashchange', parseRoute);
    window.addEventListener('popstate', parseRoute);
    return () => {
      window.removeEventListener('hashchange', parseRoute);
      window.removeEventListener('popstate', parseRoute);
    };
  }, [parseRoute]);

  useEffect(() => {
    if (currentPage === 'product') {
      const product = products.find((p) => p.id === selectedProductId);
      document.title = product ? `${product.name} · BERBIECLOSET` : PAGE_TITLES.product;
    } else {
      document.title = PAGE_TITLES[currentPage];
    }
  }, [currentPage, selectedProductId, products]);

  const navigateTo = useCallback((page: string, params?: { id?: number }) => {
    if (page === 'product' && params?.id) {
      setSelectedProductId(params.id);
      window.location.hash = `product/${params.id}`;
      setCurrentPage('product');
    } else {
      window.location.hash = page === 'home' ? '' : page === 'studio' ? 'bc-vault' : page;
      setCurrentPage(page as Page);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleBack = useCallback(() => {
    if (window.history.length > 1) {
      window.history.back();
    } else {
      navigateTo('home');
    }
  }, [navigateTo]);

  return (
    <main className="bc-site">
      <Navbar
        currentPage={currentPage}
        onNavigate={navigateTo}
        onBack={handleBack}
      />

      <Suspense fallback={<div className="bc-page" aria-busy="true" />}>
        {currentPage === 'home' && <HomeView onNavigate={navigateTo} />}
        {currentPage === 'shop' && <ShopView onNavigate={navigateTo} />}
        {currentPage === 'product' && (
          <ProductView key={selectedProductId} productId={selectedProductId} onNavigate={navigateTo} />
        )}
        {currentPage === 'bag' && <BagView onNavigate={navigateTo} />}
        {currentPage === 'about' && <AboutView />}
        {currentPage === 'contact' && <ContactView />}
        {currentPage === 'studio' && <StudioView onNavigate={navigateTo} />}
      </Suspense>

      <Footer currentPage={currentPage} onNavigate={navigateTo} />

      <Suspense fallback={null}>
        <CartDrawer onNavigate={navigateTo} />
      </Suspense>

      <a
        href={getWhatsAppUrl('Hello BERBIECLOSET, I have an enquiry about your collection.')}
        target="_blank"
        rel="noopener noreferrer"
        className="fixed bottom-5 right-5 z-30 md:hidden flex items-center gap-2 px-3.5 py-2.5 bg-[#25D366] text-[#0b0b0a] rounded-full shadow-2xl hover:scale-105 active:scale-95 transition-transform font-semibold text-xs tracking-wide"
        aria-label="Direct WhatsApp Concierge"
      >
        <MessageCircle className="w-4 h-4 fill-[#0b0b0a]" />
        <span>WhatsApp</span>
      </a>
    </main>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <FirebaseAuthProvider>
        <CatalogProvider>
          <CartProvider>
            <AppShell />
          </CartProvider>
        </CatalogProvider>
      </FirebaseAuthProvider>
    </ErrorBoundary>
  );
}
