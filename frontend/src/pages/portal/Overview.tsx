import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Calendar, MessageSquareQuote, Wrench, FileText, ArrowRight } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../lib/api';
import { Card, StatusBadge } from '../../components/ui';
import type { Appointment, RepairOrder, QuoteRequest, Invoice, PaginatedResponse } from '../../types';

export default function Overview() {
  const { user } = useAuth();

  const { data: appointments } = useQuery({
    queryKey: ['my-appointments'],
    queryFn: () => api.get<PaginatedResponse<Appointment>>('/appointments/my?limit=3'),
  });

  const { data: repairs } = useQuery({
    queryKey: ['my-repairs'],
    queryFn: () => api.get<PaginatedResponse<RepairOrder>>('/repairs/my?limit=3'),
  });

  const { data: quotes } = useQuery({
    queryKey: ['my-quotes'],
    queryFn: () => api.get<PaginatedResponse<QuoteRequest>>('/quotes/my?limit=3'),
  });

  const { data: invoices } = useQuery({
    queryKey: ['my-invoices'],
    queryFn: () => api.get<PaginatedResponse<Invoice>>('/invoices/my?limit=3'),
  });

  const activeRepairs = repairs?.data.filter(r => !['COMPLETED', 'CANCELLED'].includes(r.status)) || [];

  return (
    <div>
      <h1 className="text-2xl font-bold">Welcome, {user?.firstName}!</h1>
      <p className="text-gray">Manage your vehicles, appointments, and repairs</p>

      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { icon: Calendar, label: 'Appointments', count: appointments?.pagination.total || 0, to: '/portal/appointments' },
          { icon: MessageSquareQuote, label: 'Quotes', count: quotes?.pagination.total || 0, to: '/portal/quotes' },
          { icon: Wrench, label: 'Active Repairs', count: activeRepairs.length, to: '/portal/repairs' },
          { icon: FileText, label: 'Invoices', count: invoices?.pagination.total || 0, to: '/portal/invoices' },
        ].map(item => (
          <Link key={item.to} to={item.to}>
            <Card className="flex items-center gap-4 hover:shadow-xl transition-shadow">
              <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <item.icon className="h-6 w-6" />
              </div>
              <div>
                <p className="text-sm text-gray">{item.label}</p>
                <p className="text-2xl font-bold">{item.count}</p>
              </div>
            </Card>
          </Link>
        ))}
      </div>

      {activeRepairs.length > 0 && (
        <div className="mt-8">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold">Active Repairs</h2>
            <Link to="/portal/repairs" className="text-sm text-primary hover:underline flex items-center gap-1">
              View All <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
          <div className="mt-4 space-y-3">
            {activeRepairs.map(repair => (
              <Card key={repair.id} className="flex items-center justify-between">
                <div>
                  <p className="font-semibold">{repair.orderNumber}</p>
                  <p className="text-sm text-gray">{repair.vehicle?.year} {repair.vehicle?.make} {repair.vehicle?.model}</p>
                </div>
                <StatusBadge status={repair.status} />
              </Card>
            ))}
          </div>
        </div>
      )}

      <div className="mt-8 flex gap-4">
        <Link to="/booking" className="btn-primary">Book Appointment</Link>
        <Link to="/quote" className="btn-outline">Request Quote</Link>
      </div>
    </div>
  );
}
