import { Component, lazy, Suspense, type ReactNode } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import { isConfigured } from './lib/supabase';
import { AuthProvider, useAuth } from './context/Auth';
import { StoreProvider } from './context/Store';
import { ToastProvider } from './context/Toast';
import { Header } from './components/Header';
import { Footer } from './components/Footer';
import { CartDrawer } from './components/CartDrawer';
import { SmoothScroll, scrollTop } from './components/Motion';
import { Empty, Loader } from './components/ui';
import { Home } from './pages/Home';
import { Shop } from './pages/Shop';
import { Product } from './pages/Product';
import { Cart, Wishlist } from './pages/Bag';
import { Checkout, Confirmation, Handoff } from './pages/Checkout';
import { Login, Register, Verify } from './pages/Auth';
import { AccountLayout, Addresses, Orders, OrderDetail, Overview, ProfileSettings } from './pages/Account';
import { About, Contact, Faqs, NotFound, Policy } from './pages/Content';

const AdminApp = lazy(() => import('./admin/AdminApp'));

class Boundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    return this.state.failed
      ? <Empty title="This page tripped up" text="Please reload to continue." action="Reload" onAction={() => window.location.reload()} />
      : this.props.children;
  }
}

function Private({ children }: { children: ReactNode }) {
  const { session, ready } = useAuth();
  const { pathname } = useLocation();
  if (!ready) return <Loader />;
  return session ? <>{children}</> : <Navigate to="/login" replace state={{ from: pathname }} />;
}

function Storefront() {
  const location = useLocation();
  // Account sub-pages share a layout, so they do not trigger a full page transition
  const key = location.pathname.startsWith('/account') ? '/account' : location.pathname;
  return (
    <AuthProvider>
      <StoreProvider>
        <SmoothScroll />
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:bg-ink focus:p-3 focus:text-paper">Skip to content</a>
        <Header />
        <AnimatePresence mode="wait" onExitComplete={scrollTop}>
          {/* Opacity only: transforms here would break pinned scroll sections */}
          <motion.main id="main" key={key} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.3 }} className="min-h-screen">
            <Boundary>
              <Routes location={location}>
                <Route path="/" element={<Home />} />
                <Route path="/shop" element={<Shop key="shop" title="Shop All" />} />
                <Route path="/new-arrivals" element={<Shop key="new" title="New Arrivals" flag="new" />} />
                <Route path="/collections/:category" element={<Shop key={location.pathname} />} />
                <Route path="/search" element={<Shop key="search" title="Search" search />} />
                <Route path="/product/:slug" element={<Product key={location.pathname} />} />
                <Route path="/wishlist" element={<Wishlist />} />
                <Route path="/cart" element={<Cart />} />
                <Route path="/checkout" element={<Checkout />} />
                <Route path="/order/handoff/:orderNumber" element={<Handoff />} />
                <Route path="/order/confirmation/:orderNumber" element={<Confirmation />} />
                <Route path="/register" element={<Register />} />
                <Route path="/login" element={<Login />} />
                <Route path="/verify" element={<Verify />} />
                <Route path="/account" element={<Private><AccountLayout /></Private>}>
                  <Route index element={<Overview />} />
                  <Route path="orders" element={<Orders />} />
                  <Route path="orders/:orderNumber" element={<OrderDetail />} />
                  <Route path="addresses" element={<Addresses />} />
                  <Route path="wishlist" element={<Wishlist embedded />} />
                  <Route path="profile" element={<ProfileSettings />} />
                </Route>
                <Route path="/about" element={<About />} />
                <Route path="/contact" element={<Contact />} />
                <Route path="/faqs" element={<Faqs />} />
                <Route path="/shipping-policy" element={<Policy key="shipping" kind="shipping" />} />
                <Route path="/returns-policy" element={<Policy key="returns" kind="returns" />} />
                <Route path="/privacy-policy" element={<Policy key="privacy" kind="privacy" />} />
                <Route path="/terms" element={<Policy key="terms" kind="terms" />} />
                <Route path="*" element={<NotFound />} />
              </Routes>
            </Boundary>
            <Footer />
          </motion.main>
        </AnimatePresence>
        <CartDrawer />
      </StoreProvider>
    </AuthProvider>
  );
}

export function App() {
  const { pathname } = useLocation();
  if (!isConfigured) {
    return <Empty title="Setup needed" text="Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to frontend/.env, then restart. See docs/SETUP.md." />;
  }
  return (
    <MotionConfig reducedMotion="user">
      <ToastProvider>
        {pathname.startsWith('/admin')
          ? <Suspense fallback={<Loader />}><AdminApp /></Suspense>
          : <Storefront />}
      </ToastProvider>
    </MotionConfig>
  );
}
