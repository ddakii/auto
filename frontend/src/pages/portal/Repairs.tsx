import { useQuery } from '@tanstack/react-query';
import { api } from '../../lib/api';
import { Card, StatusBadge } from '../../components/ui';
import { Skeleton } from '../../components/ui/Motion';
import type { RepairOrder, PaginatedResponse } from '../../types';

const statusSteps = ['SCHEDULED', 'DIAGNOSING', 'WAITING_FOR_PARTS', 'IN_PROGRESS', 'READY_FOR_PICKUP', 'COMPLETED'];

export default function Repairs() {
  const { data, isLoading } = useQuery({
    queryKey: ['my-repairs'],
    queryFn: () => api.get<PaginatedResponse<RepairOrder>>('/repairs/my'),
  });

  return (
    <div>
      <h1 className="text-2xl font-bold">Repair Status</h1>
      <p className="text-gray">Track your vehicle repairs</p>

      <div className="mt-6 space-y-6">
        {isLoading ? (
          Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-32" />)
        ) : data?.data.length ? (
          data.data.map(repair => {
            const currentStep = statusSteps.indexOf(repair.status);
            return (
              <Card key={repair.id}>
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-bold text-primary">{repair.orderNumber}</p>
                    <p className="font-semibold">{repair.vehicle?.year} {repair.vehicle?.make} {repair.vehicle?.model}</p>
                    <p className="text-sm text-gray">{repair.description}</p>
                  </div>
                  <StatusBadge status={repair.status} />
                </div>

                {repair.status !== 'CANCELLED' && (
                  <div className="mt-4 flex items-center gap-1">
                    {statusSteps.slice(0, -1).map((step, i) => (
                      <div key={step} className="flex flex-1 items-center">
                        <div className={`h-2 flex-1 rounded-full ${i <= currentStep ? 'bg-primary' : 'bg-gray-200'}`} />
                      </div>
                    ))}
                  </div>
                )}

                {repair.finalCost && (
                  <p className="mt-3 font-bold">Total: ${repair.finalCost.toFixed(2)}</p>
                )}
              </Card>
            );
          })
        ) : (
          <p className="text-gray">No repair orders yet.</p>
        )}
      </div>
    </div>
  );
}
