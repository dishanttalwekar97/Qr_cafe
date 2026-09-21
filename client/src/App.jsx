import { Navigate, Route, Routes } from 'react-router-dom';
import ProtectedRoute from './components/ProtectedRoute';

import MenuPage from './pages/customer/MenuPage';
import CartPage from './pages/customer/CartPage';
import CheckoutPage from './pages/customer/CheckoutPage';
import OrderStatusPage from './pages/customer/OrderStatusPage';
import LoginPage from './pages/admin/LoginPage';
import RegisterPage from './pages/admin/RegisterPage';
import DashboardPage from './pages/admin/DashboardPage';
import OrdersPage from './pages/admin/OrdersPage';
import OrderTrackingPage from './pages/admin/OrderTrackingPage';
import MenuManagerPage from './pages/admin/MenuManagerPage';
import TablesPage from './pages/admin/TablesPage';
import AnalyticsPage from './pages/admin/AnalyticsPage';
import KitchenDisplayPage from './pages/kitchen/KitchenDisplayPage';
import SuperAdminDashboard from './pages/superadmin/SuperAdminDashboard';
import MarketingDashboardPage from './pages/admin/marketing/MarketingDashboardPage';
import CreateCampaignPage from './pages/admin/marketing/CreateCampaignPage';
import CampaignDetailsPage from './pages/admin/marketing/CampaignDetailsPage';
import UnsubscribePage from './pages/customer/UnsubscribePage';

function App() {
  return (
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
  );
}

export default App;
