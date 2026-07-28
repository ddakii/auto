import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { api } from '../../lib/api';
import { StatusBadge, Card } from '../../components/ui';
import { Skeleton } from '../../components/ui/Motion';
import { money } from '../../lib/totals';
import type { RepairOrder, PaginatedResponse } from '../../types';

export default function Repairs() {
  const [page] = useState(1);

  const { data, isLoading } = useQuery({
    queryKey: ['repairs', page],
    queryFn: () => api.get<PaginatedResponse<RepairOrder>>(`/repairs?page=${page}`),
  });

  return (
    <div>
      <h1 className="text-2xl font-bold">Repair Orders</h1>
      <p className="text-gray">Manage labor, parts, and generate invoices from completed work</p>

      <div className="mt-6 space-y-4">
        {isLoading ? (
          Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-24" />)
        ) : !data?.data.length ? (
          <Card><p className="py-8 text-center text-gray">No repair orders.</p></Card>
        ) : (
          data.data.map(order => (
            <Link key={order.id} to={`/admin/repairs/${order.id}`}>
              <Card className="mb-4 hover:shadow-lg">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <p className="font-bold text-primary">{order.orderNumber}</p>
                    <p className="font-semibold">{order.customer?.firstName} {order.customer?.lastName}</p>
                    <p className="text-sm text-gray">
                      {order.vehicle?.year} {order.vehicle?.make} {order.vehicle?.model}
                    </p>
                    <p className="text-sm text-gray line-clamp-1">{order.customerComplaint}</p>
                    {order.invoice && (
                      <p className="text-xs text-green-600">Invoice {order.invoice.invoiceNumber}</p>
                    )}
                  </div>
                  <div className="text-right">
                    <StatusBadge status={order.status} />
                    <p className="mt-2 font-bold">{money(order.grandTotal)}</p>
                  </div>
                </div>
              </Card>
            </Link>
          ))
        )}
      </div>
    </div>
  );
}
