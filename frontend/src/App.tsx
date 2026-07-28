import { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Outlet } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider } from './context/AuthContext';
import { PublicLayout } from './components/layout/PublicLayout';
import { AdminLayout } from './components/layout/AdminLayout';
import { PageTransition, LoadingSpinner } from './components/ui/Motion';

const HomePage = lazy(() => import('./pages/public/HomePage'));
const ServicesPage = lazy(() => import('./pages/public/ServicesPage'));
const QuotePage = lazy(() => import('./pages/public/QuotePage'));
const BookingPage = lazy(() => import('./pages/public/BookingPage'));
const ContactPage = lazy(() => import('./pages/public/ContactPage'));
const LoginPage = lazy(() => import('./pages/auth/LoginPage'));

const AdminDashboard = lazy(() => import('./pages/admin/Dashboard'));
const AdminAppointments = lazy(() => import('./pages/admin/Appointments'));
const AdminQuotes = lazy(() => import('./pages/admin/Quotes'));
const AdminCustomers = lazy(() => import('./pages/admin/Customers'));
const AdminVehicles = lazy(() => import('./pages/admin/Vehicles'));
const AdminRepairs = lazy(() => import('./pages/admin/Repairs'));
const AdminRepairDetail = lazy(() => import('./pages/admin/RepairDetail'));
const AdminInvoices = lazy(() => import('./pages/admin/Invoices'));
const AdminInvoiceDetail = lazy(() => import('./pages/admin/InvoiceDetail'));
const AdminReports = lazy(() => import('./pages/admin/Reports'));
const AdminSearch = lazy(() => import('./pages/admin/Search'));
const AdminCustomerDetail = lazy(() => import('./pages/admin/CustomerDetail'));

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

              <Route path="admin" element={<AdminLayout />}>
                <Route index element={<AdminDashboard />} />
                <Route path="appointments" element={<AdminAppointments />} />
                <Route path="quotes" element={<AdminQuotes />} />
                <Route path="customers" element={<AdminCustomers />} />
                <Route path="customers/:id" element={<AdminCustomerDetail />} />
                <Route path="vehicles" element={<AdminVehicles />} />
                <Route path="repairs" element={<AdminRepairs />} />
                <Route path="repairs/:id" element={<AdminRepairDetail />} />
                <Route path="invoices" element={<AdminInvoices />} />
                <Route path="invoices/:id" element={<AdminInvoiceDetail />} />
                <Route path="reports" element={<AdminReports />} />
                <Route path="search" element={<AdminSearch />} />
              </Route>
            </Routes>
          </Suspense>
        </BrowserRouter>
      </AuthProvider>
    </QueryClientProvider>
  );
}
