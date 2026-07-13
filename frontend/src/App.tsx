import { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Outlet } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider } from './context/AuthContext';
import { PublicLayout } from './components/layout/PublicLayout';
import { AdminLayout, CustomerLayout } from './components/layout/AdminLayout';
import { PageTransition, LoadingSpinner } from './components/ui/Motion';

const HomePage = lazy(() => import('./pages/public/HomePage'));
const ServicesPage = lazy(() => import('./pages/public/ServicesPage'));
const QuotePage = lazy(() => import('./pages/public/QuotePage'));
const BookingPage = lazy(() => import('./pages/public/BookingPage'));
const ContactPage = lazy(() => import('./pages/public/ContactPage'));
const LoginPage = lazy(() => import('./pages/auth/LoginPage'));
const RegisterPage = lazy(() => import('./pages/auth/RegisterPage'));

const AdminDashboard = lazy(() => import('./pages/admin/Dashboard'));
const AdminAppointments = lazy(() => import('./pages/admin/Appointments'));
const AdminQuotes = lazy(() => import('./pages/admin/Quotes'));
const AdminCustomers = lazy(() => import('./pages/admin/Customers'));
const AdminVehicles = lazy(() => import('./pages/admin/Vehicles'));
const AdminRepairs = lazy(() => import('./pages/admin/Repairs'));
const AdminInventory = lazy(() => import('./pages/admin/Inventory'));
const AdminInvoices = lazy(() => import('./pages/admin/Invoices'));
const AdminEmployees = lazy(() => import('./pages/admin/Employees'));
const AdminReports = lazy(() => import('./pages/admin/Reports'));
const AdminSearch = lazy(() => import('./pages/admin/Search'));

const PortalOverview = lazy(() => import('./pages/portal/Overview'));
const PortalAppointments = lazy(() => import('./pages/portal/Appointments'));
const PortalQuotes = lazy(() => import('./pages/portal/Quotes'));
const PortalRepairs = lazy(() => import('./pages/portal/Repairs'));
const PortalInvoices = lazy(() => import('./pages/portal/Invoices'));
const PortalProfile = lazy(() => import('./pages/portal/Profile'));

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 30000, retry: 1 },
  },
});

function LoadingFallback() {
  return (
    <div className="flex min-h-[50vh] items-center justify-center">
      <LoadingSpinner size="lg" />
    </div>
  );
}

function PublicWrapper() {
  return (
    <PublicLayout>
      <PageTransition>
        <Outlet />
      </PageTransition>
    </PublicLayout>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <BrowserRouter>
          <Suspense fallback={<LoadingFallback />}>
            <Routes>
              <Route element={<PublicWrapper />}>
                <Route index element={<HomePage />} />
                <Route path="services" element={<ServicesPage />} />
                <Route path="quote" element={<QuotePage />} />
                <Route path="booking" element={<BookingPage />} />
                <Route path="contact" element={<ContactPage />} />
              </Route>

              <Route path="login" element={<LoginPage />} />
              <Route path="register" element={<RegisterPage />} />

              <Route path="admin" element={<AdminLayout />}>
                <Route index element={<AdminDashboard />} />
                <Route path="appointments" element={<AdminAppointments />} />
                <Route path="quotes" element={<AdminQuotes />} />
                <Route path="customers" element={<AdminCustomers />} />
                <Route path="vehicles" element={<AdminVehicles />} />
                <Route path="repairs" element={<AdminRepairs />} />
                <Route path="inventory" element={<AdminInventory />} />
                <Route path="invoices" element={<AdminInvoices />} />
                <Route path="employees" element={<AdminEmployees />} />
                <Route path="reports" element={<AdminReports />} />
                <Route path="search" element={<AdminSearch />} />
              </Route>

              <Route path="portal" element={<CustomerLayout />}>
                <Route index element={<PortalOverview />} />
                <Route path="appointments" element={<PortalAppointments />} />
                <Route path="quotes" element={<PortalQuotes />} />
                <Route path="repairs" element={<PortalRepairs />} />
                <Route path="invoices" element={<PortalInvoices />} />
                <Route path="profile" element={<PortalProfile />} />
              </Route>
            </Routes>
          </Suspense>
        </BrowserRouter>
      </AuthProvider>
    </QueryClientProvider>
  );
}
