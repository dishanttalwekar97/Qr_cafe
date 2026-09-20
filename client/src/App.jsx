import { Suspense, lazy } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import ProtectedRoute from './components/ProtectedRoute';

const MenuPage = lazy(() => import('./pages/customer/MenuPage'));
const CartPage = lazy(() => import('./pages/customer/CartPage'));
const CheckoutPage = lazy(() => import('./pages/customer/CheckoutPage'));
const OrderStatusPage = lazy(() => import('./pages/customer/OrderStatusPage'));
const LoginPage = lazy(() => import('./pages/admin/LoginPage'));
const RegisterPage = lazy(() => import('./pages/admin/RegisterPage'));
const DashboardPage = lazy(() => import('./pages/admin/DashboardPage'));
const OrdersPage = lazy(() => import('./pages/admin/OrdersPage'));
const OrderTrackingPage = lazy(() => import('./pages/admin/OrderTrackingPage'));
const MenuManagerPage = lazy(() => import('./pages/admin/MenuManagerPage'));
const TablesPage = lazy(() => import('./pages/admin/TablesPage'));
const AnalyticsPage = lazy(() => import('./pages/admin/AnalyticsPage'));
const KitchenDisplayPage = lazy(() => import('./pages/kitchen/KitchenDisplayPage'));
const SuperAdminDashboard = lazy(() => import('./pages/superadmin/SuperAdminDashboard'));
const MarketingDashboardPage = lazy(() => import('./pages/admin/marketing/MarketingDashboardPage'));
const CreateCampaignPage = lazy(() => import('./pages/admin/marketing/CreateCampaignPage'));
const CampaignDetailsPage = lazy(() => import('./pages/admin/marketing/CampaignDetailsPage'));
const UnsubscribePage = lazy(() => import('./pages/customer/UnsubscribePage'));

const PageFallback = () => (
  <div className="min-h-screen grid place-items-center bg-[var(--bg-base)] px-4 text-[var(--text-primary)]">
    <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] px-6 py-4 shadow-[0_8px_30px_rgba(58,42,29,0.08)]">
      Loading page...
    </div>
  </div>
);

function App() {
  return (
    <Suspense fallback={<PageFallback />}>
      <Routes>
        <Route path="/" element={<LoginPage />} />

        <Route path="/scan/:qrToken" element={<MenuPage />} />
        <Route path="/cart" element={<CartPage />} />
        <Route path="/checkout" element={<CheckoutPage />} />
        <Route path="/order-status/:id" element={<OrderStatusPage />} />

        <Route path="/admin/login" element={<LoginPage />} />
        <Route path="/admin/register" element={<RegisterPage />} />
        <Route
          path="/admin"
          element={
            <ProtectedRoute>
              <DashboardPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/orders"
          element={
            <ProtectedRoute>
              <OrdersPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/order-tracking"
          element={
            <ProtectedRoute>
              <OrderTrackingPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/menu"
          element={
            <ProtectedRoute>
              <MenuManagerPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/tables"
          element={
            <ProtectedRoute>
              <TablesPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/analytics"
          element={
            <ProtectedRoute>
              <AnalyticsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/marketing"
          element={
            <ProtectedRoute>
              <MarketingDashboardPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/marketing/new"
          element={
            <ProtectedRoute>
              <CreateCampaignPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/marketing/campaigns/:id"
          element={
            <ProtectedRoute>
              <CampaignDetailsPage />
            </ProtectedRoute>
          }
        />
        <Route path="/unsubscribe" element={<UnsubscribePage />} />

        <Route path="/kitchen" element={<KitchenDisplayPage />} />
        <Route path="/super-admin" element={<SuperAdminDashboard />} />
        <Route path="/kitchenv" element={<Navigate to="/kitchen" replace />} />
        <Route path="*" element={<Navigate to="/admin/login" replace />} />
      </Routes>
    </Suspense>
  );
}

export default App;
