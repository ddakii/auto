import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/api';
import { StatusBadge, Input, Button, Modal, Card, Textarea } from '../../components/ui';
import { Skeleton } from '../../components/ui/Motion';
import type { QuoteRequest, PaginatedResponse } from '../../types';
import { fileUrl } from '../../lib/totals';

export default function Quotes() {
  const queryClient = useQueryClient();
  const [page] = useState(1);
  const [selected, setSelected] = useState<QuoteRequest | null>(null);
  const [quotedPrice, setQuotedPrice] = useState('');
  const [quotedNotes, setQuotedNotes] = useState('');
  const [message, setMessage] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['admin-quotes', page],
    queryFn: () => api.get<PaginatedResponse<QuoteRequest>>(`/quotes?page=${page}`),
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['admin-quotes'] });
    queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] });
    queryClient.invalidateQueries({ queryKey: ['repairs'] });
  };

  const updateQuote = useMutation({
    mutationFn: (payload: { id: string; status: string; quotedPrice?: number; quotedNotes?: string }) =>
      api.patch(`/quotes/${payload.id}`, payload),
    onSuccess: (quote) => {
      invalidate();
      setSelected(quote as QuoteRequest);
      setMessage('Quote updated');
    },
  });

  const convert = useMutation({
    mutationFn: (id: string) =>
      api.post<{ id: string; orderNumber: string }>(`/quotes/${id}/convert`, {
        quotedPrice: quotedPrice ? parseFloat(quotedPrice) : undefined,
        quotedNotes,
      }),
    onSuccess: (order) => {
      invalidate();
      setSelected(null);
      setMessage(`Converted to repair order ${order.orderNumber}`);
      window.location.href = `/admin/repairs/${order.id}`;
    },
  });

  const approve = useMutation({
    mutationFn: (id: string) =>
      api.post<{ id: string; orderNumber: string }>(`/quotes/${id}/approve`, {
        quotedPrice: quotedPrice ? parseFloat(quotedPrice) : undefined,
        quotedNotes,
      }),
    onSuccess: (order) => {
      invalidate();
      setSelected(null);
      setMessage(`Approved and created repair order ${order.orderNumber}`);
      window.location.href = `/admin/repairs/${order.id}`;
    },
  });

  return (
    <div>
      <h1 className="text-2xl font-bold">Quote Requests</h1>
      <p className="text-gray">Review, approve, and convert quotes to repair orders</p>
      {message && <p className="mt-2 text-sm text-green-600">{message}</p>}

      <div className="mt-6 space-y-4">
        {isLoading ? (
          Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-20" />)
        ) : !data?.data.length ? (
          <Card><p className="py-8 text-center text-gray">No quotes yet.</p></Card>
        ) : (
          data.data.map(quote => (
            <Card
              key={quote.id}
              className="flex cursor-pointer flex-wrap items-center justify-between gap-4 hover:shadow-xl"
              onClick={() => {
                setSelected(quote);
                setQuotedPrice(String(quote.quotedPrice || ''));
                setQuotedNotes(quote.quotedNotes || '');
                setMessage('');
              }}
            >
              <div>
                <p className="text-xs font-medium text-primary">{quote.quoteNumber}</p>
                <p className="font-semibold">{quote.name}</p>
                <p className="text-sm text-gray">{quote.vehicleYear} {quote.vehicleMake} {quote.vehicleModel}</p>
                <p className="text-sm text-gray line-clamp-1">{quote.description}</p>
              </div>
              <div className="flex items-center gap-3">
                {quote.repairOrder && (
                  <span className="text-xs text-green-600">{quote.repairOrder.orderNumber}</span>
                )}
                <StatusBadge status={quote.status} />
              </div>
            </Card>
          ))
        )}
      </div>

      <Modal isOpen={!!selected} onClose={() => setSelected(null)} title="Quote Details">
        {selected && (
          <div className="space-y-4">
            <div className="space-y-1 text-sm">
              <p><strong>Number:</strong> {selected.quoteNumber}</p>
              <p><strong>Customer:</strong> {selected.name}</p>
              <p><strong>Email:</strong> {selected.email}</p>
              <p><strong>Phone:</strong> {selected.phone}</p>
              <p><strong>Vehicle:</strong> {selected.vehicleYear} {selected.vehicleMake} {selected.vehicleModel}</p>
              <p><strong>Service:</strong> {selected.serviceNeeded}</p>
              <p><strong>Problem:</strong> {selected.description}</p>
              {selected.notes && <p><strong>Notes:</strong> {selected.notes}</p>}
              {selected.photos?.length > 0 && (
                <div className="flex flex-wrap gap-2 pt-2">
                  {selected.photos.map((photo, i) => (
                    <img key={i} src={fileUrl(photo)} alt="" className="h-20 w-20 rounded object-cover" />
                  ))}
                </div>
              )}
              <p><StatusBadge status={selected.status} /></p>
            </div>

            {selected.status !== 'CONVERTED' && selected.status !== 'REJECTED' && (
              <>
                <Input label="Quoted Price (optional)" type="number" value={quotedPrice} onChange={e => setQuotedPrice(e.target.value)} />
                <Textarea label="Internal Notes" value={quotedNotes} onChange={e => setQuotedNotes(e.target.value)} />

                <div className="flex flex-wrap gap-2">
                  <Button
                    onClick={() => approve.mutate(selected.id)}
                    loading={approve.isPending}
                  >
                    Approve → Repair Order
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => updateQuote.mutate({ id: selected.id, status: 'REJECTED', quotedNotes })}
                    loading={updateQuote.isPending}
                  >
                    Reject
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => updateQuote.mutate({ id: selected.id, status: 'MORE_INFO_NEEDED', quotedNotes })}
                    loading={updateQuote.isPending}
                  >
                    Request More Info
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => convert.mutate(selected.id)}
                    loading={convert.isPending}
                  >
                    Convert to Repair Order
                  </Button>
                </div>
              </>
            )}

            {selected.repairOrder && (
              <p className="text-sm text-green-600">
                Already converted to {selected.repairOrder.orderNumber}
              </p>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
