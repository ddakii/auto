import { useState } from 'react';
import { Link, useLocation, Navigate, Outlet } from 'react-router-dom';
import {
  LayoutDashboard, Users, Car, Wrench, Package, FileText, UserCog,
  BarChart3, Search, Menu, X, LogOut, Calendar, MessageSquareQuote,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { LoadingSpinner } from '../ui/Motion';

const navItems = [
  { to: '/admin', icon: LayoutDashboard, label: 'Dashboard', roles: ['ADMIN', 'MANAGER', 'MECHANIC', 'RECEPTIONIST'] },
  { to: '/admin/appointments', icon: Calendar, label: 'Appointments', roles: ['ADMIN', 'MANAGER', 'RECEPTIONIST'] },
  { to: '/admin/quotes', icon: MessageSquareQuote, label: 'Quotes', roles: ['ADMIN', 'MANAGER', 'RECEPTIONIST'] },
  { to: '/admin/customers', icon: Users, label: 'Customers', roles: ['ADMIN', 'MANAGER', 'RECEPTIONIST'] },
  { to: '/admin/vehicles', icon: Car, label: 'Vehicles', roles: ['ADMIN', 'MANAGER', 'MECHANIC', 'RECEPTIONIST'] },
  { to: '/admin/repairs', icon: Wrench, label: 'Repair Orders', roles: ['ADMIN', 'MANAGER', 'MECHANIC'] },
  { to: '/admin/inventory', icon: Package, label: 'Inventory', roles: ['ADMIN', 'MANAGER'] },
  { to: '/admin/invoices', icon: FileText, label: 'Invoices', roles: ['ADMIN', 'MANAGER', 'RECEPTIONIST'] },
  { to: '/admin/employees', icon: UserCog, label: 'Employees', roles: ['ADMIN', 'MANAGER'] },
  { to: '/admin/reports', icon: BarChart3, label: 'Reports', roles: ['ADMIN', 'MANAGER'] },
];

export function AdminLayout() {
  const { user, isLoading, isStaff, logout } = useAuth();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  if (isLoading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  if (!user || !isStaff) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  const filteredNav = navItems.filter(item => item.roles.includes(user.role));

  return (
    <div className="flex h-screen bg-light">
      <aside className={`fixed inset-y-0 left-0 z-50 w-64 transform bg-dark text-white transition-transform lg:static lg:translate-x-0 ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="flex h-16 items-center justify-between px-4">
          <Link to="/admin" className="flex items-center gap-2">
            <img src="/images/logo.png" alt="Logo" className="h-10 brightness-0 invert" />
          </Link>
          <button className="lg:hidden" onClick={() => setSidebarOpen(false)}>
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="mt-4 space-y-1 px-3">
          {filteredNav.map(item => {
            const Icon = item.icon;
            const active = location.pathname === item.to;
            return (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setSidebarOpen(false)}
                className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                  active ? 'bg-primary text-white' : 'text-gray-300 hover:bg-dark-gray hover:text-white'
                }`}
              >
                <Icon className="h-5 w-5" />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="absolute bottom-0 w-full border-t border-gray-700 p-4">
          <div className="mb-2 text-sm">
            <p className="font-medium">{user.firstName} {user.lastName}</p>
            <p className="text-xs text-gray-400">{user.role}</p>
          </div>
          <button onClick={logout} className="flex items-center gap-2 text-sm text-gray-400 hover:text-white">
            <LogOut className="h-4 w-4" /> Logout
          </button>
        </div>
      </aside>

      <div className="flex flex-1 flex-col overflow-hidden">
        <header className="flex h-16 items-center justify-between border-b bg-white px-4 shadow-sm">
          <div className="flex items-center gap-4">
            <button className="lg:hidden" onClick={() => setSidebarOpen(true)}>
              <Menu className="h-6 w-6" />
            </button>
            <div className="relative hidden sm:block">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray" />
              <input
                type="text"
                placeholder="Search customers, vehicles, orders..."
                className="w-64 rounded-lg border py-2 pl-10 pr-4 text-sm focus:border-primary focus:outline-none lg:w-96"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                onKeyDown={e => {
                  if (e.key === 'Enter' && searchQuery.trim()) {
                    window.location.href = `/admin/search?q=${encodeURIComponent(searchQuery)}`;
                  }
                }}
              />
            </div>
          </div>
          <Link to="/" className="text-sm text-gray hover:text-primary">View Website</Link>
        </header>

        <main className="flex-1 overflow-y-auto p-4 md:p-6">
          <Outlet />
        </main>
      </div>

      {sidebarOpen && (
        <div className="fixed inset-0 z-40 bg-black/50 lg:hidden" onClick={() => setSidebarOpen(false)} />
      )}
    </div>
  );
}

export function CustomerLayout() {
  const { user, isLoading, isCustomer, logout } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  if (!user || !isCustomer) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  const portalLinks = [
    { to: '/portal', label: 'Overview' },
    { to: '/portal/appointments', label: 'Appointments' },
    { to: '/portal/quotes', label: 'Quotes' },
    { to: '/portal/repairs', label: 'Repairs' },
    { to: '/portal/invoices', label: 'Invoices' },
    { to: '/portal/profile', label: 'Profile' },
  ];

  return (
    <div className="min-h-screen bg-light">
      <header className="bg-dark text-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4">
          <Link to="/portal">
            <img src="/images/logo.png" alt="Logo" className="h-10 brightness-0 invert" />
          </Link>
          <div className="flex items-center gap-4">
            <span className="hidden text-sm sm:block">Welcome, {user.firstName}</span>
            <button onClick={logout} className="text-sm hover:text-primary">Logout</button>
          </div>
        </div>
        <nav className="border-t border-gray-700">
          <div className="mx-auto flex max-w-7xl gap-1 overflow-x-auto px-4">
            {portalLinks.map(link => (
              <Link
                key={link.to}
                to={link.to}
                className={`whitespace-nowrap px-4 py-3 text-sm font-medium transition-colors ${
                  location.pathname === link.to ? 'border-b-2 border-primary text-primary' : 'text-gray-300 hover:text-white'
                }`}
              >
                {link.label}
              </Link>
            ))}
          </div>
        </nav>
      </header>
      <main className="mx-auto max-w-7xl p-4 md:p-6">
        <Outlet />
      </main>
    </div>
  );
}

export function ProtectedRoute({ children, staffOnly = false }: { children: React.ReactNode; staffOnly?: boolean }) {
  const { user, isLoading, isStaff } = useAuth();

  if (isLoading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  if (!user) return <Navigate to="/login" replace />;
  if (staffOnly && !isStaff) return <Navigate to="/portal" replace />;

  return <>{children}</>;
}
