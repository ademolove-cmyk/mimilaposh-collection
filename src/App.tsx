import { useEffect } from 'react';
import { AuthModal } from './components/AuthModal';
import { CartDrawer } from './components/CartDrawer';
import { Footer } from './components/Footer';
import { Navbar } from './components/Navbar';
import { QuickViewModal } from './components/QuickViewModal';
import { StoreProvider, useStore } from './context/StoreContext';
import { AboutPage } from './pages/AboutPage';
import { AccountPage } from './pages/AccountPage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { CartPage } from './pages/CartPage';
import { CheckoutPage } from './pages/CheckoutPage';
import { ContactPage } from './pages/ContactPage';
import { HomePage } from './pages/HomePage';
import { PaymentVerifyPage } from './pages/PaymentVerifyPage';
import { PoliciesPage } from './pages/PoliciesPage';
import { ProductDetailPage } from './pages/ProductDetailPage';
import { ShopPage } from './pages/ShopPage';
import { SizeGuidePage } from './pages/SizeGuidePage';
import { TrackOrderPage } from './pages/TrackOrderPage';

function AppRouter() {
  const { currentPath, toast } = useStore();
  const pathname = currentPath.split('?')[0] || '/';

  // Route-level SEO document title & canonical updates
  useEffect(() => {
    const titles: Record<string, string> = {
      '/': 'Mimlaposh Collection – Style That Speaks. Elegance That Lasts.',
      '/shop': 'Shop All Collections | Mimlaposh Collection',
      '/cart': 'Shopping Bag | Mimlaposh Collection',
      '/checkout': 'Secure Checkout | Mimlaposh Collection',
      '/track-order': 'Track Your Order | Mimlaposh Collection',
      '/account': 'Client Account | Mimlaposh Collection',
      '/admin': 'Admin Operations | Mimlaposh Collection',
      '/about': 'About Us | Mimlaposh Collection',
      '/contact': 'Contact Concierge | Mimlaposh Collection',
      '/size-guide': 'Size Guide | Mimlaposh Collection',
      '/faq': 'Frequently Asked Questions | Mimlaposh Collection',
      '/privacy-policy': 'Privacy Policy | Mimlaposh Collection',
      '/terms': 'Terms & Conditions | Mimlaposh Collection',
      '/shipping-policy': 'Shipping & Delivery Policy | Mimlaposh Collection',
      '/returns-policy': 'Returns & Refund Policy | Mimlaposh Collection',
    };
    if (!pathname.startsWith('/product/')) {
      document.title = titles[pathname] || 'Mimlaposh Collection';
    }
  }, [pathname]);

  const renderPage = () => {
    if (pathname === '/' || pathname === '') return <HomePage />;
    if (pathname === '/shop') return <ShopPage />;
    if (pathname.startsWith('/product/')) {
      const slug = decodeURIComponent(pathname.slice('/product/'.length));
      return <ProductDetailPage slug={slug} />;
    }
    if (pathname === '/cart') return <CartPage />;
    if (pathname === '/checkout') return <CheckoutPage />;
    if (pathname === '/checkout/verify') return <PaymentVerifyPage />;
    if (pathname === '/track-order') return <TrackOrderPage />;
    if (pathname === '/account') return <AccountPage />;
    if (pathname === '/admin') return <AdminDashboardPage />;
    if (pathname === '/about') return <AboutPage />;
    if (pathname === '/contact') return <ContactPage />;
    if (pathname === '/size-guide') return <SizeGuidePage />;
    if (pathname === '/faq') return <PoliciesPage type="faq" />;
    if (pathname === '/privacy-policy') return <PoliciesPage type="privacy" />;
    if (pathname === '/terms') return <PoliciesPage type="terms" />;
    if (pathname === '/shipping-policy') return <PoliciesPage type="shipping" />;
    if (pathname === '/returns-policy') return <PoliciesPage type="returns" />;
    return <HomePage />;
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FFFFFF] text-[#111111]">
      <Navbar />
      <div className="flex-1">{renderPage()}</div>
      <Footer />
      <CartDrawer />
      <AuthModal />
      <QuickViewModal />

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-5 right-5 z-50 max-w-sm px-4 py-3 text-xs font-medium shadow-lg border ${
            toast.type === 'error'
              ? 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]'
              : toast.type === 'success'
              ? 'bg-[#111111] border-[#C5A059] text-white'
              : 'bg-[#FFFFFF] border-[#E5E0D8] text-[#111111]'
          }`}
        >
          {toast.message}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <StoreProvider>
      <AppRouter />
    </StoreProvider>
  );
}
