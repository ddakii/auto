import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Download } from 'lucide-react';
import { api } from '../../lib/api';
import { StatusBadge, Button, Card } from '../../components/ui';
import { Skeleton } from '../../components/ui/Motion';
import type { Invoice, PaginatedResponse } from '../../types';

export default function Invoices() {
  const [page] = useState(1);

  const { data, isLoading } = useQuery({
    queryKey: ['invoices', page],
    queryFn: () => api.get<PaginatedResponse<Invoice>>(`/invoices?page=${page}`),
  });

  const downloadPdf = (id: string, number: string) => {
    api.download(`/invoices/${id}/pdf`, `${number}.pdf`);
  };

  return (
    <div>
      <h1 className="text-2xl font-bold">Invoices</h1>
      <p className="text-gray">Manage billing and payments</p>

      <div className="mt-6 space-y-4">
        {isLoading ? (
          Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-20" />)
        ) : (
          data?.data.map(inv => (
            <Card key={inv.id} className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="font-bold text-primary">{inv.invoiceNumber}</p>
                <p className="font-semibold">{inv.customer?.user.firstName} {inv.customer?.user.lastName}</p>
                <p className="text-sm text-gray">{new Date(inv.createdAt).toLocaleDateString()}</p>
              </div>
              <div className="flex items-center gap-4">
                <StatusBadge status={inv.status} />
                <span className="text-xl font-bold">${inv.total.toFixed(2)}</span>
                <Button size="sm" variant="outline" onClick={() => downloadPdf(inv.id, inv.invoiceNumber)}>
                  <Download className="h-4 w-4" /> PDF
                </Button>
              </div>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}
