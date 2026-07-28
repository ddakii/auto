import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Search } from 'lucide-react';
import { api } from '../../lib/api';
import { Input } from '../../components/ui';
import { Skeleton } from '../../components/ui/Motion';
import type { Vehicle, PaginatedResponse } from '../../types';

export default function Vehicles() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['vehicles', page, search],
    queryFn: () => api.get<PaginatedResponse<Vehicle>>(`/vehicles?page=${page}&search=${search}`),
  });

  return (
    <div>
      <h1 className="text-2xl font-bold">Vehicles</h1>
      <p className="text-gray">Vehicles linked to customer records</p>

      <div className="relative mt-6 max-w-md">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray" />
        <Input placeholder="Search by make, model, VIN..." className="pl-10" value={search} onChange={e => { setSearch(e.target.value); setPage(1); }} />
      </div>

      <div className="mt-6 overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b bg-gray-50">
            <tr>
              <th className="p-3">Vehicle</th>
              <th className="p-3">Owner</th>
              <th className="p-3">VIN</th>
              <th className="p-3">License</th>
              <th className="p-3">Mileage</th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              <tr><td colSpan={5} className="p-4"><Skeleton className="h-8" /></td></tr>
            ) : !data?.data.length ? (
              <tr>
                <td colSpan={5} className="p-8 text-center text-gray">No vehicles yet.</td>
              </tr>
            ) : (
              data.data.map(v => (
                <tr key={v.id} className="border-b hover:bg-gray-50">
                  <td className="p-3 font-medium">{v.year} {v.make} {v.model}</td>
                  <td className="p-3">{v.customer ? `${v.customer.firstName} ${v.customer.lastName}` : '-'}</td>
                  <td className="p-3 font-mono text-xs">{v.vin || '-'}</td>
                  <td className="p-3">{v.licensePlate || '-'}</td>
                  <td className="p-3">{v.mileage?.toLocaleString() || '-'}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
