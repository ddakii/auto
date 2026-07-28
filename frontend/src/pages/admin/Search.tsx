import { useSearchParams, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { api } from '../../lib/api';
import { Card } from '../../components/ui';
import { Skeleton } from '../../components/ui/Motion';

interface SearchResults {
  customers: { id: string; firstName: string; lastName: string; email: string; phone: string }[];
  vehicles: { id: string; year: number; make: string; model: string; vin?: string }[];
  repairOrders: { id: string; orderNumber: string; status: string }[];
  appointments: { id: string; appointmentNumber: string; serviceName: string; fullName: string }[];
  quotes: { id: string; quoteNumber: string; name: string; status: string }[];
  invoices: { id: string; invoiceNumber: string; total: number }[];
}

export default function Search() {
  const [params] = useSearchParams();
  const q = params.get('q') || '';

  const { data, isLoading } = useQuery({
    queryKey: ['search', q],
    queryFn: () => api.get<SearchResults>(`/search?q=${encodeURIComponent(q)}`),
    enabled: q.length >= 2,
  });

  if (!q) {
    return <div className="text-center text-gray">Enter a search term in the header</div>;
  }

  if (isLoading) return <Skeleton className="h-40" />;

  const total =
    (data?.customers.length || 0) +
    (data?.vehicles.length || 0) +
    (data?.repairOrders.length || 0) +
    (data?.appointments.length || 0) +
    (data?.quotes.length || 0) +
    (data?.invoices.length || 0);

  return (
    <div>
      <h1 className="text-2xl font-bold">Search Results</h1>
      <p className="text-gray">"{q}" — {total} results</p>

      <div className="mt-6 space-y-6">
        {data?.customers.length ? (
          <div>
            <h2 className="font-bold">Customers</h2>
            <div className="mt-2 space-y-2">
              {data.customers.map(c => (
                <Card key={c.id} className="!p-3">
                  <Link to="/admin/customers" className="font-medium hover:text-primary">
                    {c.firstName} {c.lastName}
                  </Link>
                  <p className="text-sm text-gray">{c.email} · {c.phone}</p>
                </Card>
              ))}
            </div>
          </div>
        ) : null}

        {data?.vehicles.length ? (
          <div>
            <h2 className="font-bold">Vehicles</h2>
            <div className="mt-2 space-y-2">
              {data.vehicles.map(v => (
                <Card key={v.id} className="!p-3">
                  <p className="font-medium">{v.year} {v.make} {v.model}</p>
                  {v.vin && <p className="text-sm text-gray font-mono">{v.vin}</p>}
                </Card>
              ))}
            </div>
          </div>
        ) : null}

        {data?.appointments.length ? (
          <div>
            <h2 className="font-bold">Appointments</h2>
            <div className="mt-2 space-y-2">
              {data.appointments.map(a => (
                <Card key={a.id} className="!p-3">
                  <Link to="/admin/appointments" className="font-medium text-primary hover:underline">
                    {a.appointmentNumber}
                  </Link>
                  <p className="text-sm text-gray">{a.fullName} — {a.serviceName}</p>
                </Card>
              ))}
            </div>
          </div>
        ) : null}

        {data?.quotes.length ? (
          <div>
            <h2 className="font-bold">Quotes</h2>
            <div className="mt-2 space-y-2">
              {data.quotes.map(qItem => (
                <Card key={qItem.id} className="!p-3">
                  <Link to="/admin/quotes" className="font-medium text-primary hover:underline">
                    {qItem.quoteNumber}
                  </Link>
                  <p className="text-sm text-gray">{qItem.name} — {qItem.status}</p>
                </Card>
              ))}
            </div>
          </div>
        ) : null}

        {data?.repairOrders.length ? (
          <div>
            <h2 className="font-bold">Repair Orders</h2>
            <div className="mt-2 space-y-2">
              {data.repairOrders.map(r => (
                <Card key={r.id} className="!p-3">
                  <Link to="/admin/repairs" className="font-medium text-primary hover:underline">
                    {r.orderNumber}
                  </Link>
                  <p className="text-sm text-gray">{r.status}</p>
                </Card>
              ))}
            </div>
          </div>
        ) : null}

        {data?.invoices.length ? (
          <div>
            <h2 className="font-bold">Invoices</h2>
            <div className="mt-2 space-y-2">
              {data.invoices.map(i => (
                <Card key={i.id} className="!p-3">
                  <p className="font-medium">{i.invoiceNumber}</p>
                  <p className="text-sm text-gray">${i.total.toFixed(2)}</p>
                </Card>
              ))}
            </div>
          </div>
        ) : null}

        {total === 0 && <p className="text-gray">No results found</p>}
      </div>
    </div>
  );
}
