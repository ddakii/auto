import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Menu, X, Phone, Mail } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

const navLinks = [
  { to: '/', label: 'Home' },
  { to: '/services', label: 'Services' },
  { to: '/quote', label: 'Get Quote' },
  { to: '/booking', label: 'Book Appointment' },
  { to: '/contact', label: 'Contact' },
];

export function Header() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();
  const { user, isStaff, logout } = useAuth();

  return (
    <>
      <div className="bg-dark-gray py-2 text-sm text-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4">
          <div className="flex items-center gap-4">
            <a href="tel:+15551234567" className="flex items-center gap-1 hover:text-primary">
              <Phone className="h-3 w-3" /> (555) 123-4567
            </a>
            <a href="mailto:info@autorepair.com" className="hidden items-center gap-1 hover:text-primary sm:flex">
              <Mail className="h-3 w-3" /> info@autorepair.com
            </a>
          </div>
          <div className="flex items-center gap-3">
            {user ? (
              <>
                {isStaff ? (
                  <Link to="/admin" className="hover:text-primary">Dashboard</Link>
                ) : (
                  <Link to="/portal" className="hover:text-primary">My Portal</Link>
                )}
                <button onClick={logout} className="hover:text-primary">Logout</button>
              </>
            ) : (
              <>
                <Link to="/login" className="hover:text-primary">Login</Link>
                <Link to="/register" className="hover:text-primary">Register</Link>
              </>
            )}
          </div>
        </div>
      </div>

      <header className="sticky top-0 z-40 bg-white shadow-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4">
          <Link to="/" className="flex items-center gap-2">
            <img src="/images/logo.png" alt="AutoRepair Pro" className="h-12 w-auto" />
          </Link>

          <nav className="hidden items-center gap-8 lg:flex">
            {navLinks.map(link => (
              <Link
                key={link.to}
                to={link.to}
                className={`font-medium transition-colors hover:text-primary ${
                  location.pathname === link.to ? 'text-primary' : 'text-dark'
                }`}
              >
                {link.label}
              </Link>
            ))}
            <Link to="/booking" className="btn-primary !py-2 !text-sm">Book Now</Link>
          </nav>

          <button className="lg:hidden" onClick={() => setMobileOpen(!mobileOpen)}>
            {mobileOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
          </button>
        </div>

        {mobileOpen && (
          <nav className="border-t bg-white px-4 py-4 lg:hidden">
            {navLinks.map(link => (
              <Link
                key={link.to}
                to={link.to}
                className="block py-2 font-medium hover:text-primary"
                onClick={() => setMobileOpen(false)}
              >
                {link.label}
              </Link>
            ))}
            <Link to="/booking" className="btn-primary mt-2 w-full" onClick={() => setMobileOpen(false)}>
              Book Now
            </Link>
          </nav>
        )}
      </header>
    </>
  );
}

export function Footer() {
  return (
    <footer className="bg-dark text-white">
      <div className="mx-auto max-w-7xl px-4 py-12">
        <div className="grid gap-8 md:grid-cols-2 lg:grid-cols-4">
          <div>
            <img src="/images/logo.png" alt="AutoRepair Pro" className="mb-4 h-16 w-auto brightness-0 invert" />
            <p className="text-sm text-gray-400">
              Premium automotive repair services with expert technicians and honest pricing since 2005.
            </p>
          </div>
          <div>
            <h3 className="mb-4 text-lg font-bold">Quick Links</h3>
            <ul className="space-y-2 text-sm text-gray-400">
              {navLinks.map(link => (
                <li key={link.to}>
                  <Link to={link.to} className="hover:text-primary">{link.label}</Link>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h3 className="mb-4 text-lg font-bold">Services</h3>
            <ul className="space-y-2 text-sm text-gray-400">
              <li>Oil Change</li>
              <li>Brake Pad Replacement</li>
              <li>Engine Diagnostics</li>
              <li>Transmission Service</li>
              <li>AC Recharge</li>
              <li>
                <Link to="/services" className="hover:text-primary">View all 35+ services →</Link>
              </li>
            </ul>
          </div>
          <div>
            <h3 className="mb-4 text-lg font-bold">Contact</h3>
            <ul className="space-y-2 text-sm text-gray-400">
              <li className="flex items-center gap-2"><Phone className="h-4 w-4" /> (555) 123-4567</li>
              <li className="flex items-center gap-2"><Mail className="h-4 w-4" /> info@autorepair.com</li>
              <li>123 Auto Drive, Springfield, CA 90210</li>
              <li className="mt-2">
                <strong className="text-white">Hours:</strong><br />
                Mon-Fri: 7:30 AM - 6:00 PM<br />
                Sat: 8:00 AM - 4:00 PM<br />
                Sun: Closed
              </li>
            </ul>
          </div>
        </div>
        <div className="mt-8 border-t border-gray-800 pt-8 text-center text-sm text-gray-400">
          &copy; {new Date().getFullYear()} AutoRepair Pro. All rights reserved.
        </div>
      </div>
    </footer>
  );
}

export function PublicLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col">
      <Header />
      <main className="flex-1">{children}</main>
      <Footer />
    </div>
  );
}
