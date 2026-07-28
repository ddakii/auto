import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Search } from 'lucide-react';
import { api } from '../../lib/api';
import { Input } from '../../components/ui';
import { Skeleton } from '../../components/ui/Motion';
import type { Customer, PaginatedResponse } from '../../types';

export default function Customers() {
  const navigate = useNavigate();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['customers', page, search],
    queryFn: () => api.get<PaginatedResponse<Customer>>(`/customers?page=${page}&search=${search}`),
  });

  return (
    <div>
      <div>
        <h1 className="text-2xl font-bold">Customers</h1>
        <p className="text-gray">Customers are created automatically from bookings and quotes</p>
      </div>

      <div className="relative mt-6 max-w-md">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray" />
        <Input
          placeholder="Search by name, phone, email, or vehicle..."
          className="pl-10"
          value={search}
          onChange={e => { setSearch(e.target.value); setPage(1); }}
        />
      </div>

      <div className="mt-6 overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b bg-gray-50">
            <tr>
              <th className="p-3">Name</th>
              <th className="p-3">Email</th>
              <th className="p-3">Phone</th>
              <th className="p-3">Vehicles</th>
              <th className="p-3">Repairs</th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              <tr><td colSpan={5} className="p-4"><Skeleton className="h-8" /></td></tr>
            ) : !data?.data.length ? (
              <tr>
                <td colSpan={5} className="p-8 text-center text-gray">No customers yet.</td>
              </tr>
            ) : (
              data.data.map(c => (
                <tr
                  key={c.id}
                  className="cursor-pointer border-b hover:bg-gray-50"
                  onClick={() => navigate(`/admin/customers/${c.id}`)}
                >
                  <td className="p-3 font-medium text-primary">{c.firstName} {c.lastName}</td>
                  <td className="p-3">{c.email}</td>
                  <td className="p-3">{c.phone || '-'}</td>
                  <td className="p-3">{c._count?.vehicles || 0}</td>
                  <td className="p-3">{c._count?.repairOrders || 0}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {data && data.pagination.totalPages > 1 && (
        <div className="mt-4 flex justify-center gap-2">
          {Array.from({ length: data.pagination.totalPages }).map((_, i) => (
            <button key={i} onClick={() => setPage(i + 1)} className={`rounded px-3 py-1 ${page === i + 1 ? 'bg-primary text-white' : 'bg-gray-200'}`}>{i + 1}</button>
          ))}
        </div>
      )}
    </div>
  );
}
