import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, Search } from 'lucide-react';
import { api } from '../../lib/api';
import { Input, Card, Badge } from '../../components/ui';
import { Skeleton } from '../../components/ui/Motion';
import type { Part, PaginatedResponse } from '../../types';

export default function Inventory() {
  const [search, setSearch] = useState('');
  const [showLowStock, setShowLowStock] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ['inventory', search, showLowStock],
    queryFn: () => api.get<PaginatedResponse<Part>>(`/inventory?search=${search}&lowStock=${showLowStock}`),
  });

  const { data: alerts } = useQuery({
    queryKey: ['inventory-alerts'],
    queryFn: () => api.get<Part[]>('/inventory/alerts'),
  });

  return (
    <div>
      <h1 className="text-2xl font-bold">Inventory</h1>
      <p className="text-gray">Manage parts and supplies</p>

      {alerts && alerts.length > 0 && (
        <Card className="mt-4 border-l-4 border-red-500 bg-red-50">
          <div className="flex items-center gap-2 text-red-700">
            <AlertTriangle className="h-5 w-5" />
            <span className="font-semibold">{alerts.length} items low on stock</span>
          </div>
        </Card>
      )}

      <div className="mt-6 flex flex-wrap gap-4">
        <div className="relative max-w-md flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray" />
          <Input placeholder="Search parts..." className="pl-10" value={search} onChange={e => setSearch(e.target.value)} />
        </div>
        <button
          onClick={() => setShowLowStock(!showLowStock)}
          className={`rounded-lg px-4 py-2 text-sm font-medium ${showLowStock ? 'bg-red-500 text-white' : 'bg-gray-200'}`}
        >
          Low Stock Only
        </button>
      </div>

      <div className="mt-6 overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b bg-gray-50">
            <tr>
              <th className="p-3">Part</th>
              <th className="p-3">SKU</th>
              <th className="p-3">Supplier</th>
              <th className="p-3">Stock</th>
              <th className="p-3">Min</th>
              <th className="p-3">Purchase</th>
              <th className="p-3">Selling</th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              <tr><td colSpan={7} className="p-4"><Skeleton className="h-8" /></td></tr>
            ) : (
              data?.data.map(part => (
                <tr key={part.id} className={`border-b hover:bg-gray-50 ${part.stock <= part.minimumStock ? 'bg-red-50' : ''}`}>
                  <td className="p-3 font-medium">{part.name}</td>
                  <td className="p-3 font-mono text-xs">{part.sku}</td>
                  <td className="p-3">{part.supplier || '-'}</td>
                  <td className="p-3">
                    {part.stock <= part.minimumStock ? (
                      <Badge variant="danger">{part.stock}</Badge>
                    ) : part.stock}
                  </td>
                  <td className="p-3">{part.minimumStock}</td>
                  <td className="p-3">${part.purchasePrice}</td>
                  <td className="p-3">${part.sellingPrice}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
