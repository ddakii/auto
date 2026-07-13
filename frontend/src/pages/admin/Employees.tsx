import { useQuery } from '@tanstack/react-query';
import { api } from '../../lib/api';
import { Badge, Card } from '../../components/ui';
import { Skeleton } from '../../components/ui/Motion';
import type { Employee, PaginatedResponse } from '../../types';

export default function Employees() {
  const { data, isLoading } = useQuery({
    queryKey: ['employees'],
    queryFn: () => api.get<PaginatedResponse<Employee>>('/employees'),
  });

  const roleColors: Record<string, 'default' | 'success' | 'warning' | 'danger' | 'info'> = {
    ADMIN: 'danger',
    MANAGER: 'warning',
    MECHANIC: 'info',
    RECEPTIONIST: 'success',
  };

  return (
    <div>
      <h1 className="text-2xl font-bold">Employees</h1>
      <p className="text-gray">Manage staff and roles</p>

      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {isLoading ? (
          Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-32" />)
        ) : (
          data?.data.map(emp => (
            <Card key={emp.id}>
              <div className="flex items-start justify-between">
                <div>
                  <p className="font-bold">{emp.user.firstName} {emp.user.lastName}</p>
                  <p className="text-sm text-gray">{emp.user.email}</p>
                  <p className="text-sm text-gray">{emp.user.phone || '-'}</p>
                </div>
                <Badge variant={roleColors[emp.user.role] || 'default'}>{emp.user.role}</Badge>
              </div>
              <div className="mt-3 flex justify-between text-sm text-gray">
                <span>{emp.department || 'General'}</span>
                <span>{emp._count?.repairOrders || 0} repairs</span>
              </div>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}
