import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { LanguageProvider } from './contexts/LanguageContext';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { SyncProvider } from './contexts/SyncContext';
import { ProtectedRoute } from './routes/ProtectedRoute';
import { LoginPage } from './pages/auth/LoginPage';
import { OperatorDashboard } from './pages/operator/OperatorDashboard';
import { QuickJobPage } from './pages/jobs/QuickJobPage';
import { NewOrderPage } from './pages/orders/NewOrderPage';
import { OrdersListPage } from './pages/orders/OrdersListPage';
import { OrderDetailsPage } from './pages/orders/OrderDetailsPage';
import { ReceivePaymentPage } from './pages/payments/ReceivePaymentPage';
import { OutstandingPaymentsPage } from './pages/payments/OutstandingPaymentsPage';
import { AddExpensePage } from './pages/expenses/AddExpensePage';
import { DailyClosingPage } from './pages/closing/DailyClosingPage';
import { IncomeExpenseHistoryPage } from './pages/history/IncomeExpenseHistoryPage';
import {
  NotificationsPage,
  ActivityLogsPage,
  ShopSettingsPage,
  ProfileSettingsPage,
  SyncStatusPage,
} from './pages/admin/SettingsAndLogsPages';

const AdminDashboard = lazy(() =>
  import('./pages/admin/AdminDashboard').then((m) => ({ default: m.AdminDashboard }))
);
const CustomersPage = lazy(() =>
  import('./pages/customers/CustomersPage').then((m) => ({ default: m.CustomersPage }))
);
const InventoryPage = lazy(() =>
  import('./pages/inventory/InventoryPage').then((m) => ({ default: m.InventoryPage }))
);
const ReportsPage = lazy(() =>
  import('./pages/reports/ReportsPage').then((m) => ({ default: m.ReportsPage }))
);

const RoleRedirect: React.FC = () => {
  const { profile, loading, session } = useAuth();
  if (loading) return <div className="min-h-screen bg-white flex items-center justify-center">Loading...</div>;
  if (!session) return <Navigate to="/login" replace />;
  return <Navigate to={profile?.role === 'admin' ? '/admin' : '/operator'} replace />;
};

export function App() {
  return (
    <LanguageProvider>
      <AuthProvider>
        <SyncProvider>
          <BrowserRouter>
            <Suspense fallback={<div className="min-h-screen bg-white flex items-center justify-center">Loading...</div>}>
              <Routes>
                <Route path="/login" element={<LoginPage />} />
                <Route path="/" element={<RoleRedirect />} />

                <Route path="/operator" element={<ProtectedRoute><OperatorDashboard /></ProtectedRoute>} />
                <Route path="/admin" element={<ProtectedRoute allowedRoles={['admin']}><AdminDashboard /></ProtectedRoute>} />

                <Route path="/jobs/quick" element={<ProtectedRoute><QuickJobPage /></ProtectedRoute>} />
                <Route path="/orders" element={<ProtectedRoute><OrdersListPage defaultFilter="all" /></ProtectedRoute>} />
                <Route path="/orders/pending" element={<ProtectedRoute><OrdersListPage defaultFilter="pending" /></ProtectedRoute>} />
                <Route path="/orders/new" element={<ProtectedRoute><NewOrderPage /></ProtectedRoute>} />
                <Route path="/orders/:id" element={<ProtectedRoute><OrderDetailsPage /></ProtectedRoute>} />

                <Route path="/payments/receive" element={<ProtectedRoute><ReceivePaymentPage /></ProtectedRoute>} />
                <Route path="/payments/outstanding" element={<ProtectedRoute><OutstandingPaymentsPage /></ProtectedRoute>} />

                <Route path="/expenses/add" element={<ProtectedRoute><AddExpensePage /></ProtectedRoute>} />
                <Route path="/history/income" element={<ProtectedRoute><IncomeExpenseHistoryPage defaultTab="income" /></ProtectedRoute>} />
                <Route path="/history/expenses" element={<ProtectedRoute><IncomeExpenseHistoryPage defaultTab="expense" /></ProtectedRoute>} />

                <Route path="/closing" element={<ProtectedRoute><DailyClosingPage /></ProtectedRoute>} />
                <Route path="/customers" element={<ProtectedRoute allowedRoles={['admin']}><CustomersPage /></ProtectedRoute>} />
                <Route path="/inventory" element={<ProtectedRoute allowedRoles={['admin']}><InventoryPage /></ProtectedRoute>} />
                <Route path="/reports" element={<ProtectedRoute allowedRoles={['admin']}><ReportsPage /></ProtectedRoute>} />
                <Route path="/notifications" element={<ProtectedRoute><NotificationsPage /></ProtectedRoute>} />
                <Route path="/admin/logs" element={<ProtectedRoute allowedRoles={['admin']}><ActivityLogsPage /></ProtectedRoute>} />
                <Route path="/admin/settings" element={<ProtectedRoute allowedRoles={['admin']}><ShopSettingsPage /></ProtectedRoute>} />
                <Route path="/settings/profile" element={<ProtectedRoute><ProfileSettingsPage /></ProtectedRoute>} />
                <Route path="/sync" element={<ProtectedRoute><SyncStatusPage /></ProtectedRoute>} />

                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </Suspense>
          </BrowserRouter>
        </SyncProvider>
      </AuthProvider>
    </LanguageProvider>
  );
}

export default App;
