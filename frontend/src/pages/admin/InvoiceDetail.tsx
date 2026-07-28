import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Download, Mail, Printer } from 'lucide-react';
import { api } from '../../lib/api';
import { Button, Card, Input, Select, StatusBadge } from '../../components/ui';
import { Skeleton } from '../../components/ui/Motion';
import { money } from '../../lib/totals';
import type { Invoice } from '../../types';

export default function InvoiceDetail() {
  const { id } = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState('CASH');
  const [message, setMessage] = useState('');

  const { data: invoice, isLoading } = useQuery({
    queryKey: ['invoice', id],
    queryFn: () => api.get<Invoice>(`/invoices/${id}`),
    enabled: !!id,
  });

  const addPayment = useMutation({
    mutationFn: () => api.post<Invoice>(`/invoices/${id}/payments`, {
      amount: Number(amount),
      method,
      paidAt: new Date().toISOString(),
    }),
    onSuccess: (data) => {
      queryClient.setQueryData(['invoice', id], data);
      queryClient.invalidateQueries({ queryKey: ['invoices'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] });
      setAmount('');
      setMessage('Payment recorded');
    },
  });

  const markPaid = useMutation({
    mutationFn: () => api.post<Invoice>(`/invoices/${id}/mark-paid`, { method }),
    onSuccess: (data) => {
      queryClient.setQueryData(['invoice', id], data);
      queryClient.invalidateQueries({ queryKey: ['invoices'] });
      setMessage('Invoice marked paid');
    },
  });

  const emailInvoice = useMutation({
    mutationFn: () => api.post(`/invoices/${id}/email`, {}),
    onSuccess: () => setMessage('Invoice emailed to customer'),
  });

  if (isLoading || !invoice) return <Skeleton className="h-96" />;

  const labor = invoice.items?.filter(i => i.type === 'LABOR') || [];
  const parts = invoice.items?.filter(i => i.type === 'PART') || [];
  const fees = invoice.items?.filter(i => i.type === 'FEE') || [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link to="/admin/invoices" className="mb-2 inline-flex items-center gap-1 text-sm text-gray hover:text-primary">
            <ArrowLeft className="h-4 w-4" /> Back to Invoices
          </Link>
          <h1 className="text-2xl font-bold">{invoice.invoiceNumber}</h1>
          <StatusBadge status={invoice.status} />
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => api.download(`/invoices/${id}/pdf`, `${invoice.invoiceNumber}.pdf`)}>
            <Download className="h-4 w-4" /> Download PDF
          </Button>
          <Button variant="outline" onClick={() => window.print()}>
            <Printer className="h-4 w-4" /> Print
          </Button>
          <Button variant="outline" onClick={() => emailInvoice.mutate()} loading={emailInvoice.isPending}>
            <Mail className="h-4 w-4" /> Email
          </Button>
          {invoice.status !== 'PAID' && (
            <Button onClick={() => markPaid.mutate()} loading={markPaid.isPending}>Mark Paid</Button>
          )}
        </div>
      </div>

      {message && <p className="text-sm text-green-600">{message}</p>}

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <h2 className="mb-2 font-bold">Customer</h2>
          <p>{invoice.customer?.firstName} {invoice.customer?.lastName}</p>
          <p className="text-sm text-gray">{invoice.customer?.phone}</p>
          <p className="text-sm text-gray">{invoice.customer?.email}</p>
        </Card>
        <Card>
          <h2 className="mb-2 font-bold">Vehicle</h2>
          {invoice.vehicle ? (
            <>
              <p>{invoice.vehicle.year} {invoice.vehicle.make} {invoice.vehicle.model}</p>
              <p className="text-sm text-gray">VIN: {invoice.vehicle.vin || '-'}</p>
              <p className="text-sm text-gray">Plate: {invoice.vehicle.licensePlate || '-'}</p>
            </>
          ) : <p className="text-gray">-</p>}
          {invoice.repairOrder && (
            <Link to={`/admin/repairs/${invoice.repairOrder.id}`} className="mt-2 inline-block text-sm text-primary hover:underline">
              From {invoice.repairOrder.orderNumber}
            </Link>
          )}
        </Card>
      </div>

      {labor.length > 0 && (
        <Card>
          <h2 className="mb-3 font-bold">Labor</h2>
          {labor.map(item => (
            <div key={item.id} className="flex justify-between border-b py-2 text-sm last:border-0">
              <span>{item.description} ({item.quantity} hrs @ {money(item.unitPrice)})</span>
              <span className="font-semibold">{money(item.total)}</span>
            </div>
          ))}
        </Card>
      )}

      {parts.length > 0 && (
        <Card>
          <h2 className="mb-3 font-bold">Parts</h2>
          {parts.map(item => (
            <div key={item.id} className="flex justify-between border-b py-2 text-sm last:border-0">
              <span>{item.description} × {item.quantity}</span>
              <span className="font-semibold">{money(item.total)}</span>
            </div>
          ))}
        </Card>
      )}

      {fees.length > 0 && (
        <Card>
          <h2 className="mb-3 font-bold">Fees</h2>
          {fees.map(item => (
            <div key={item.id} className="flex justify-between border-b py-2 text-sm last:border-0">
              <span>{item.description}</span>
              <span className="font-semibold">{money(item.total)}</span>
            </div>
          ))}
        </Card>
      )}

      <Card>
        <div className="ml-auto max-w-sm space-y-1 text-sm">
          <div className="flex justify-between"><span>Subtotal</span><span>{money(invoice.subtotal)}</span></div>
          {invoice.discountTotal > 0 && <div className="flex justify-between text-red-600"><span>Discount</span><span>-{money(invoice.discountTotal)}</span></div>}
          <div className="flex justify-between"><span>Tax</span><span>{money(invoice.taxAmount)}</span></div>
          <div className="flex justify-between border-t pt-2 text-lg font-bold text-primary"><span>Grand Total</span><span>{money(invoice.total)}</span></div>
          <div className="flex justify-between"><span>Amount Paid</span><span>{money(invoice.amountPaid)}</span></div>
          <div className="flex justify-between font-semibold"><span>Balance Remaining</span><span>{money(invoice.balanceDue)}</span></div>
        </div>
      </Card>

      <Card>
        <h2 className="mb-3 font-bold">Payments</h2>
        {(invoice.payments || []).length === 0 ? (
          <p className="mb-4 text-sm text-gray">No payments yet.</p>
        ) : (
          <div className="mb-4 space-y-2">
            {invoice.payments!.map(p => (
              <div key={p.id} className="flex justify-between text-sm border-b pb-2">
                <span>{new Date(p.paidAt).toLocaleString()} · {p.method.replace(/_/g, ' ')}</span>
                <span className="font-semibold">{money(p.amount)}</span>
              </div>
            ))}
          </div>
        )}

        {invoice.balanceDue > 0 && (
          <div className="grid gap-3 sm:grid-cols-3">
            <Input label="Amount Paid" type="number" step="0.01" value={amount} onChange={e => setAmount(e.target.value)} />
            <Select
              label="Payment Method"
              options={[
                { value: 'CASH', label: 'Cash' },
                { value: 'CREDIT_CARD', label: 'Card' },
                { value: 'BANK_TRANSFER', label: 'Bank Transfer' },
                { value: 'CHECK', label: 'Check' },
                { value: 'OTHER', label: 'Other' },
              ]}
              value={method}
              onChange={e => setMethod(e.target.value)}
            />
            <div className="flex items-end">
              <Button className="w-full" onClick={() => addPayment.mutate()} loading={addPayment.isPending} disabled={!amount}>
                Record Payment
              </Button>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}
