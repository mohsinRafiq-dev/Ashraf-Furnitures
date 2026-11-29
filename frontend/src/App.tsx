import React, { Suspense, useEffect } from "react";
import { BrowserRouter as Router, Routes, Route } from "react-router-dom";
import { MotionConfig } from "framer-motion";
import MainLayout from "./layouts/Layout";
import PageLoader from "./components/PageLoader";
import ScrollToTop from "./components/ScrollToTop";
import SplashScreen from "./components/SplashScreen";
import { ToastContainer } from "./components/Toast";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { SplashProvider, useSplash } from "./context/SplashContext";

// Admin-only: importing these pulls in the Firebase Auth SDK, so they stay out
// of the bundle every visitor downloads.
const ProtectedRoute = React.lazy(() => import("./components/ProtectedRoute"));

// Lazy load page components
const Home = React.lazy(() => import("./pages/Home"));
const About = React.lazy(() => import("./pages/About"));
const Products = React.lazy(() => import("./pages/Products"));
const Categories = React.lazy(() => import("./pages/Categories"));
const CategoryDetail = React.lazy(() => import("./pages/CategoryDetail"));
const ProductDetail = React.lazy(() => import("./pages/ProductDetail"));
const Search = React.lazy(() => import("./pages/Search"));
const Cart = React.lazy(() => import("./pages/Cart"));
const CustomOrder = React.lazy(() => import("./pages/CustomOrder"));
const Wishlist = React.lazy(() => import("./pages/Wishlist"));
const Checkout = React.lazy(() => import("./pages/Checkout"));
const Login = React.lazy(() => import("./pages/Login"));
const AdminDashboard = React.lazy(() => import("./pages/AdminDashboard"));
// Developer tools — never routed in production builds.
const SeedData = import.meta.env.DEV ? React.lazy(() => import("./pages/SeedData")) : null;
const DebugAuth = import.meta.env.DEV ? React.lazy(() => import("./pages/DebugAuth")) : null;

const AUTH_STORE_KEY = "furniture-auth-store";

/**
 * Auth only matters to the admin. Start it when this browser has a persisted
 * admin session or the visitor is on an auth screen; everyone else skips the
 * Auth SDK download entirely.
 */
const needsAuth = (): boolean => {
  const { pathname } = window.location;
  if (pathname.startsWith("/admin") || pathname.startsWith("/login")) return true;
  try {
    return localStorage.getItem(AUTH_STORE_KEY)?.includes('"isAuthenticated":true') ?? false;
  } catch {
    return false;
  }
};

// Phones and users who ask for reduced motion get instant layout: framer-motion
// skips transform/layout animations (fades still run). Decided once at startup.
const reducedMotion: "always" | "user" =
  typeof window !== "undefined" &&
  (window.matchMedia?.("(max-width: 767px)").matches ||
    window.matchMedia?.("(pointer: coarse)").matches)
    ? "always"
    : "user";

function AppContent() {
  const { showSplash, completeSplash } = useSplash();

  // Initialize authentication on app load (only once, only when needed)
  useEffect(() => {
    if (!needsAuth()) return;
    import("./store/authStore")
      .then(({ useAuthStore }) => useAuthStore.getState().initializeAuth())
      .catch((error: unknown) => {
        console.error('[App] Auth initialization error:', error);
      });
  }, []);

  // Track visitor session on app load
  useEffect(() => {
    let cancelled = false;
    let timeoutId: number | null = null;
    const win = window as Window & {
      requestIdleCallback?: (callback: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };

    const run = () => {
      if (cancelled) return;
      import("./services/firebase/analyticsService")
        .then((m) => m.initializeAnalytics())
        .catch((err: Error) => {
          // Silently fail - analytics is optional
          console.debug('Analytics not available:', err.message);
        });
    };

    if (typeof win.requestIdleCallback === 'function') {
      const idleId = win.requestIdleCallback(run, { timeout: 2000 });
      return () => {
        cancelled = true;
        if (typeof win.cancelIdleCallback === 'function') {
          win.cancelIdleCallback(idleId);
        }
      };
    }

    timeoutId = window.setTimeout(run, 1200);
    return () => {
      cancelled = true;
      if (timeoutId !== null) window.clearTimeout(timeoutId);
    };
  }, []);

  return (
    <MotionConfig reducedMotion={reducedMotion}>
      {showSplash && <SplashScreen onComplete={completeSplash} />}
      <Router
        future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
      >
        <ScrollToTop />
        <Routes>
          {/* Admin Routes - No MainLayout, Protected */}
          <Route 
            path="/admin/dashboard" 
            element={
              <Suspense fallback={<PageLoader />}>
                <ProtectedRoute requiresAdmin>
                  <AdminDashboard />
                </ProtectedRoute>
              </Suspense>
            } 
          />
          
          {/* Public Routes - With MainLayout */}
          <Route path="/*" element={
            <MainLayout>
              <Suspense fallback={<PageLoader />}>
                <Routes>
                  <Route path="/" element={<Home />} />
                  <Route path="/about" element={<About />} />
                  <Route path="/products" element={<Products />} />
                  <Route path="/categories" element={<Categories />} />
                  <Route
                    path="/categories/:categorySlug"
                    element={<CategoryDetail />}
                  />
                  <Route path="/product/:productId" element={<ProductDetail />} />
                  <Route path="/search" element={<Search />} />
                  <Route path="/cart" element={<Cart />} />
                  <Route path="/custom-order" element={<CustomOrder />} />
                  <Route path="/wishlist" element={<Wishlist />} />
                  <Route path="/checkout" element={<Checkout />} />
                  <Route path="/login" element={<Login />} />
                  {SeedData && <Route path="/seed-data" element={<SeedData />} />}
                  {DebugAuth && <Route path="/debug-auth" element={<DebugAuth />} />}
                  <Route path="*" element={<NotFound />} />
                </Routes>
              </Suspense>
            </MainLayout>
          } />
        </Routes>
      </Router>
      <ToastContainer />
    </MotionConfig>
  );
}

function NotFound() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-white">
      <div className="text-center">
        <h1 className="text-6xl font-bold text-gray-900 mb-4">404</h1>
        <p className="text-xl text-gray-600">Page not found</p>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <SplashProvider>
        <AppContent />
      </SplashProvider>
    </ErrorBoundary>
  );
}
