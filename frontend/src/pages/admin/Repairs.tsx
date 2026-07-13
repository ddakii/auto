import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/api';
import { StatusBadge, Select, Card } from '../../components/ui';
import { Skeleton } from '../../components/ui/Motion';
import type { RepairOrder, PaginatedResponse } from '../../types';

const statuses = ['SCHEDULED', 'DIAGNOSING', 'WAITING_FOR_PARTS', 'IN_PROGRESS', 'READY_FOR_PICKUP', 'COMPLETED', 'CANCELLED'];

export default function Repairs() {
  const queryClient = useQueryClient();
  const [page] = useState(1);

  const { data, isLoading } = useQuery({
    queryKey: ['repairs', page],
    queryFn: () => api.get<PaginatedResponse<RepairOrder>>(`/repairs?page=${page}`),
  });

  const updateStatus = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      api.put(`/repairs/${id}`, { status }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['repairs'] }),
  });

  return (
    <div>
      <h1 className="text-2xl font-bold">Repair Orders</h1>
      <p className="text-gray">Track and manage repair jobs</p>

      <div className="mt-6 space-y-4">
        {isLoading ? (
          Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-24" />)
        ) : (
          data?.data.map(order => (
            <Card key={order.id}>
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <p className="font-bold text-primary">{order.orderNumber}</p>
                  <p className="font-semibold">{order.customer?.user.firstName} {order.customer?.user.lastName}</p>
                  <p className="text-sm text-gray">
                    {order.vehicle?.year} {order.vehicle?.make} {order.vehicle?.model}
                  </p>
                  <p className="text-sm text-gray">{order.description}</p>
                  {order.technician && (
                    <p className="text-sm text-gray">Tech: {order.technician.user.firstName} {order.technician.user.lastName}</p>
                  )}
                </div>
                <div className="text-right">
                  <StatusBadge status={order.status} />
                  <p className="mt-2 font-bold">{order.finalCost ? `$${order.finalCost}` : order.estimatedCost ? `Est. $${order.estimatedCost}` : '-'}</p>
                  <Select
                    options={statuses.map(s => ({ value: s, label: s.replace(/_/g, ' ') }))}
                    value={order.status}
                    onChange={e => updateStatus.mutate({ id: order.id, status: e.target.value })}
                    className="mt-2 !w-44 !py-1.5"
                  />
                </div>
              </div>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}
