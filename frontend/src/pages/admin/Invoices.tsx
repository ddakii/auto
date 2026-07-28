import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Download, Eye, Mail, Copy, CheckCircle2 } from 'lucide-react';
import { api } from '../../lib/api';
import { StatusBadge, Button } from '../../components/ui';
import { Skeleton } from '../../components/ui/Motion';
import { money } from '../../lib/totals';
import type { Invoice, PaginatedResponse } from '../../types';

export default function Invoices() {
  const [page] = useState(1);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [message, setMessage] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['invoices', page],
    queryFn: () => api.get<PaginatedResponse<Invoice>>(`/invoices?page=${page}`),
  });

  const markPaid = useMutation({
    mutationFn: (id: string) => api.post(`/invoices/${id}/mark-paid`, {}),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['invoices'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] });
      setMessage('Invoice marked paid');
    },
  });

  const duplicate = useMutation({
    mutationFn: (id: string) => api.post<{ id: string }>(`/invoices/${id}/duplicate`, {}),
    onSuccess: (inv) => {
      queryClient.invalidateQueries({ queryKey: ['invoices'] });
      navigate(`/admin/invoices/${inv.id}`);
    },
  });

  const emailInvoice = useMutation({
    mutationFn: (id: string) => api.post(`/invoices/${id}/email`, {}),
    onSuccess: () => setMessage('Invoice email sent'),
  });

  return (
    <div>
      <h1 className="text-2xl font-bold">Invoices</h1>
      <p className="text-gray">Invoices are generated from completed repair orders</p>
      {message && <p className="mt-2 text-sm text-green-600">{message}</p>}

      <div className="mt-6 overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b bg-gray-50">
            <tr>
              <th className="p-3">Invoice #</th>
              <th className="p-3">Customer</th>
              <th className="p-3">Vehicle</th>
              <th className="p-3">Date</th>
              <th className="p-3">Amount</th>
              <th className="p-3">Payment Status</th>
              <th className="p-3">Actions</th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              <tr><td colSpan={7} className="p-4"><Skeleton className="h-8" /></td></tr>
            ) : !data?.data.length ? (
              <tr><td colSpan={7} className="p-8 text-center text-gray">No invoices yet. Complete a repair order and generate an invoice.</td></tr>
            ) : (
              data.data.map(inv => (
                <tr key={inv.id} className="border-b hover:bg-gray-50">
                  <td className="p-3 font-medium text-primary">
                    <Link to={`/admin/invoices/${inv.id}`}>{inv.invoiceNumber}</Link>
                  </td>
                  <td className="p-3">{inv.customer?.firstName} {inv.customer?.lastName}</td>
                  <td className="p-3">
                    {inv.vehicle ? `${inv.vehicle.year} ${inv.vehicle.make} ${inv.vehicle.model}` : '-'}
                  </td>
                  <td className="p-3">{new Date(inv.createdAt).toLocaleDateString()}</td>
                  <td className="p-3 font-semibold">{money(inv.total)}</td>
                  <td className="p-3"><StatusBadge status={inv.status} /></td>
                  <td className="p-3">
                    <div className="flex flex-wrap gap-1">
                      <Button size="sm" variant="ghost" onClick={() => navigate(`/admin/invoices/${inv.id}`)}><Eye className="h-4 w-4" /></Button>
                      <Button size="sm" variant="ghost" onClick={() => api.download(`/invoices/${inv.id}/pdf`, `${inv.invoiceNumber}.pdf`)}><Download className="h-4 w-4" /></Button>
                      <Button size="sm" variant="ghost" onClick={() => emailInvoice.mutate(inv.id)}><Mail className="h-4 w-4" /></Button>
                      {inv.status !== 'PAID' && (
                        <Button size="sm" variant="ghost" onClick={() => markPaid.mutate(inv.id)}><CheckCircle2 className="h-4 w-4" /></Button>
                      )}
                      <Button size="sm" variant="ghost" onClick={() => duplicate.mutate(inv.id)}><Copy className="h-4 w-4" /></Button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
