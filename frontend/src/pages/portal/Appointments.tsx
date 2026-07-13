import { useQuery } from '@tanstack/react-query';
import { api } from '../../lib/api';
import { Card, StatusBadge } from '../../components/ui';
import { Skeleton } from '../../components/ui/Motion';
import type { Appointment, PaginatedResponse } from '../../types';

export default function Appointments() {
  const { data, isLoading } = useQuery({
    queryKey: ['my-appointments'],
    queryFn: () => api.get<PaginatedResponse<Appointment>>('/appointments/my'),
  });

  return (
    <div>
      <h1 className="text-2xl font-bold">My Appointments</h1>
      <div className="mt-6 space-y-4">
        {isLoading ? (
          Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-20" />)
        ) : data?.data.length ? (
          data.data.map(apt => (
            <Card key={apt.id} className="flex items-center justify-between">
              <div>
                <p className="font-semibold">{apt.serviceName}</p>
                <p className="text-sm text-gray">{new Date(apt.preferredDate).toLocaleDateString()} at {apt.preferredTime}</p>
              </div>
              <StatusBadge status={apt.status} />
            </Card>
          ))
        ) : (
          <p className="text-gray">No appointments yet.</p>
        )}
      </div>
    </div>
  );
}
