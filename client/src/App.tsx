import { lazy, Suspense } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MainLayout } from './layouts/MainLayout';
import { HomePage } from './pages/HomePage';
import { ShopPage } from './pages/ShopPage';
import { ProductDetailPage } from './pages/ProductDetailPage';
import { CartPage } from './pages/CartPage';
import { WishlistPage } from './pages/WishlistPage';
import { CheckoutPage } from './pages/CheckoutPage';
import {
  ForgotPasswordPage,
  LoginPage,
  RegisterPage,
  ResetPasswordPage,
  VerifyEmailPage,
} from './pages/AuthPages';
import { AccountDashboardPage } from './pages/AccountDashboardPage';
import {
  AboutPage,
  BlogDetailPage,
  BlogListPage,
  CertificationPage,
  CraftsmanshipPage,
  FaqPage,
  GuidePage,
  MaintenancePage,
  NotFoundPage,
  PolicyPage,
} from './pages/StaticEditorialPages';
import {
  ContactPage,
  InternationalOrdersPage,
  TrackOrderPage,
} from './pages/TrackAndContactPages';

const AdminDashboardPage = lazy(() =>
  import('./admin/AdminDashboardPage').then((m) => ({ default: m.AdminDashboardPage }))
);

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Suspense
          fallback={
            <div className="flex min-h-screen items-center justify-center bg-[#FAF7EF] text-xs uppercase tracking-[0.22em] text-[#063D30]">
              Loading VASTA Atelier...
            </div>
          }
        >
          <Routes>
            <Route path="/admin/*" element={<AdminDashboardPage />} />
            <Route path="/maintenance" element={<MaintenancePage />} />

            <Route element={<MainLayout />}>
              <Route path="/" element={<HomePage />} />
              <Route path="/shop" element={<ShopPage />} />
              <Route path="/product/:slug" element={<ProductDetailPage />} />
              <Route path="/cart" element={<CartPage />} />
              <Route path="/wishlist" element={<WishlistPage />} />
              <Route path="/checkout" element={<CheckoutPage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
              <Route path="/forgot-password" element={<ForgotPasswordPage />} />
              <Route path="/reset-password" element={<ResetPasswordPage />} />
              <Route path="/verify-email" element={<VerifyEmailPage />} />
              <Route path="/account" element={<AccountDashboardPage />} />

              <Route path="/about" element={<AboutPage />} />
              <Route path="/craftsmanship" element={<CraftsmanshipPage />} />
              <Route path="/certification" element={<CertificationPage />} />
              <Route path="/faq" element={<FaqPage />} />
              <Route path="/contact" element={<ContactPage />} />
              <Route path="/track-order" element={<TrackOrderPage />} />
              <Route path="/international-orders" element={<InternationalOrdersPage />} />
              <Route path="/blog" element={<BlogListPage />} />
              <Route path="/blog/:slug" element={<BlogDetailPage />} />

              <Route path="/guides/ring-size" element={<GuidePage kind="ring-size" />} />
              <Route path="/guides/diamond-buying" element={<GuidePage kind="diamond-buying" />} />
              <Route path="/guides/gold-purity" element={<GuidePage kind="gold-purity" />} />
              <Route path="/guides/jewellery-care" element={<GuidePage kind="jewellery-care" />} />

              <Route path="/policies/shipping" element={<PolicyPage policyKey="shippingPolicy" />} />
              <Route path="/policies/returns" element={<PolicyPage policyKey="returnPolicy" />} />
              <Route path="/policies/cancellation" element={<PolicyPage policyKey="cancellationPolicy" />} />
              <Route path="/policies/privacy" element={<PolicyPage policyKey="privacyPolicy" />} />
              <Route path="/policies/terms" element={<PolicyPage policyKey="termsConditions" />} />

              <Route path="*" element={<NotFoundPage />} />
            </Route>
          </Routes>
        </Suspense>
      </BrowserRouter>
    </QueryClientProvider>
  );
}

export default App;
