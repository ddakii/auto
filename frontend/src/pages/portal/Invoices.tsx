import { useQuery } from '@tanstack/react-query';
import { Download } from 'lucide-react';
import { api } from '../../lib/api';
import { Card, StatusBadge, Button } from '../../components/ui';
import { Skeleton } from '../../components/ui/Motion';
import type { Invoice, PaginatedResponse } from '../../types';

export default function Invoices() {
  const { data, isLoading } = useQuery({
    queryKey: ['my-invoices'],
    queryFn: () => api.get<PaginatedResponse<Invoice>>('/invoices/my'),
  });

  const downloadPdf = (id: string, number: string) => {
    api.download(`/invoices/${id}/pdf`, `${number}.pdf`);
  };

  return (
    <div>
      <h1 className="text-2xl font-bold">My Invoices</h1>
      <div className="mt-6 space-y-4">
        {isLoading ? (
          Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-20" />)
        ) : data?.data.length ? (
          data.data.map(inv => (
            <Card key={inv.id} className="flex items-center justify-between">
              <div>
                <p className="font-bold">{inv.invoiceNumber}</p>
                <p className="text-sm text-gray">{new Date(inv.createdAt).toLocaleDateString()}</p>
              </div>
              <div className="flex items-center gap-4">
                <StatusBadge status={inv.status} />
                <span className="font-bold">${inv.total.toFixed(2)}</span>
                <Button size="sm" variant="outline" onClick={() => downloadPdf(inv.id, inv.invoiceNumber)}>
                  <Download className="h-4 w-4" /> Download
                </Button>
              </div>
            </Card>
          ))
        ) : (
          <p className="text-gray">No invoices yet.</p>
        )}
      </div>
    </div>
  );
}
