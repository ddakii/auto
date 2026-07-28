import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft } from 'lucide-react';
import { api } from '../../lib/api';
import { Card, StatusBadge } from '../../components/ui';
import { Skeleton } from '../../components/ui/Motion';
import { money } from '../../lib/totals';
import type { Customer } from '../../types';

export default function CustomerDetail() {
  const { id } = useParams<{ id: string }>();

  const { data: customer, isLoading } = useQuery({
    queryKey: ['customer', id],
    queryFn: () => api.get<Customer>(`/customers/${id}`),
    enabled: !!id,
  });

  if (isLoading || !customer) return <Skeleton className="h-96" />;

  const payments = (customer.invoices || []).flatMap(inv =>
    (inv.payments || []).map(p => ({ ...p, invoiceNumber: inv.invoiceNumber }))
  );

  return (
    <div className="space-y-6">
      <div>
        <Link to="/admin/customers" className="mb-2 inline-flex items-center gap-1 text-sm text-gray hover:text-primary">
          <ArrowLeft className="h-4 w-4" /> Back to Customers
        </Link>
        <h1 className="text-2xl font-bold">{customer.firstName} {customer.lastName}</h1>
        <p className="text-gray">{customer.phone} · {customer.email}</p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <h2 className="mb-3 font-bold">Vehicles</h2>
          {!customer.vehicles?.length ? <p className="text-gray">No vehicles.</p> : customer.vehicles.map(v => (
            <p key={v.id} className="border-b py-2 text-sm last:border-0">
              {v.year} {v.make} {v.model} {v.licensePlate ? `· ${v.licensePlate}` : ''}
            </p>
          ))}
        </Card>

        <Card>
          <h2 className="mb-3 font-bold">Appointments</h2>
          {!customer.appointments?.length ? <p className="text-gray">No appointments.</p> : customer.appointments.map(a => (
            <div key={a.id} className="flex justify-between border-b py-2 text-sm last:border-0">
              <span>{a.appointmentNumber} · {a.serviceName}</span>
              <StatusBadge status={a.status} />
            </div>
          ))}
        </Card>

        <Card>
          <h2 className="mb-3 font-bold">Quotes</h2>
          {!customer.quoteRequests?.length ? <p className="text-gray">No quotes.</p> : customer.quoteRequests.map(q => (
            <div key={q.id} className="flex justify-between border-b py-2 text-sm last:border-0">
              <span>{q.quoteNumber}</span>
              <StatusBadge status={q.status} />
            </div>
          ))}
        </Card>

        <Card>
          <h2 className="mb-3 font-bold">Repair Orders</h2>
          {!customer.repairOrders?.length ? <p className="text-gray">No repair orders.</p> : customer.repairOrders.map(r => (
            <Link key={r.id} to={`/admin/repairs/${r.id}`} className="flex justify-between border-b py-2 text-sm last:border-0 hover:text-primary">
              <span>{r.orderNumber}</span>
              <span>{money(r.grandTotal)} · {r.status.replace(/_/g, ' ')}</span>
            </Link>
          ))}
        </Card>

        <Card>
          <h2 className="mb-3 font-bold">Invoices</h2>
          {!customer.invoices?.length ? <p className="text-gray">No invoices.</p> : customer.invoices.map(inv => (
            <Link key={inv.id} to={`/admin/invoices/${inv.id}`} className="flex justify-between border-b py-2 text-sm last:border-0 hover:text-primary">
              <span>{inv.invoiceNumber}</span>
              <span>{money(inv.total)} · {inv.status.replace(/_/g, ' ')}</span>
            </Link>
          ))}
        </Card>

        <Card>
          <h2 className="mb-3 font-bold">Payment History</h2>
          {!payments.length ? <p className="text-gray">No payments.</p> : payments.map(p => (
            <div key={p.id} className="flex justify-between border-b py-2 text-sm last:border-0">
              <span>{p.invoiceNumber} · {new Date(p.paidAt).toLocaleDateString()} · {p.method.replace(/_/g, ' ')}</span>
              <span className="font-semibold">{money(p.amount)}</span>
            </div>
          ))}
        </Card>
      </div>
    </div>
  );
}
