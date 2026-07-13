import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/api';
import { StatusBadge, Select, Card } from '../../components/ui';
import { Skeleton } from '../../components/ui/Motion';
import type { Appointment, PaginatedResponse } from '../../types';

export default function Appointments() {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);

  const { data, isLoading } = useQuery({
    queryKey: ['admin-appointments', page],
    queryFn: () => api.get<PaginatedResponse<Appointment>>(`/appointments?page=${page}`),
  });

  const updateStatus = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      api.patch(`/appointments/${id}/status`, { status }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['admin-appointments'] }),
  });

  return (
    <div>
      <h1 className="text-2xl font-bold">Appointments</h1>
      <p className="text-gray">Manage customer appointments</p>

      <div className="mt-6 space-y-4">
        {isLoading ? (
          Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-20" />)
        ) : (
          data?.data.map(apt => (
            <Card key={apt.id} className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="font-semibold">
                  {apt.customer?.user ? `${apt.customer.user.firstName} ${apt.customer.user.lastName}` : 'Guest'}
                </p>
                <p className="text-sm text-gray">{apt.serviceName}</p>
                <p className="text-sm text-gray">
                  {new Date(apt.preferredDate).toLocaleDateString()} at {apt.preferredTime}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <StatusBadge status={apt.status} />
                <Select
                  options={[
                    { value: 'PENDING', label: 'Pending' },
                    { value: 'CONFIRMED', label: 'Confirmed' },
                    { value: 'COMPLETED', label: 'Completed' },
                    { value: 'CANCELLED', label: 'Cancelled' },
                  ]}
                  value={apt.status}
                  onChange={e => updateStatus.mutate({ id: apt.id, status: e.target.value })}
                  className="!w-36 !py-1.5"
                />
              </div>
            </Card>
          ))
        )}
      </div>

      {data && data.pagination.totalPages > 1 && (
        <div className="mt-4 flex justify-center gap-2">
          {Array.from({ length: data.pagination.totalPages }).map((_, i) => (
            <button key={i} onClick={() => setPage(i + 1)} className={`rounded px-3 py-1 ${page === i + 1 ? 'bg-primary text-white' : 'bg-gray-200'}`}>
              {i + 1}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
