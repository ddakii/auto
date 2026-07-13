import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/api';
import { StatusBadge, Input, Button, Modal, Card } from '../../components/ui';
import { Skeleton } from '../../components/ui/Motion';
import type { QuoteRequest, PaginatedResponse } from '../../types';

export default function Quotes() {
  const queryClient = useQueryClient();
  const [page] = useState(1);
  const [selected, setSelected] = useState<QuoteRequest | null>(null);
  const [quotedPrice, setQuotedPrice] = useState('');
  const [quotedNotes, setQuotedNotes] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['admin-quotes', page],
    queryFn: () => api.get<PaginatedResponse<QuoteRequest>>(`/quotes?page=${page}`),
  });

  const updateQuote = useMutation({
    mutationFn: (data: { id: string; status: string; quotedPrice?: number; quotedNotes?: string }) =>
      api.patch(`/quotes/${data.id}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-quotes'] });
      setSelected(null);
    },
  });

  return (
    <div>
      <h1 className="text-2xl font-bold">Quote Requests</h1>
      <p className="text-gray">Review and respond to quote requests</p>

      <div className="mt-6 space-y-4">
        {isLoading ? (
          Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-20" />)
        ) : (
          data?.data.map(quote => (
            <Card key={quote.id} className="flex flex-wrap items-center justify-between gap-4 cursor-pointer hover:shadow-xl" onClick={() => { setSelected(quote); setQuotedPrice(String(quote.quotedPrice || '')); setQuotedNotes(quote.quotedNotes || ''); }}>
              <div>
                <p className="font-semibold">{quote.name}</p>
                <p className="text-sm text-gray">{quote.vehicleYear} {quote.vehicleMake} {quote.vehicleModel}</p>
                <p className="text-sm text-gray">{quote.serviceNeeded}</p>
              </div>
              <div className="flex items-center gap-3">
                {quote.quotedPrice && <span className="font-bold text-primary">${quote.quotedPrice}</span>}
                <StatusBadge status={quote.status} />
              </div>
            </Card>
          ))
        )}
      </div>

      <Modal isOpen={!!selected} onClose={() => setSelected(null)} title="Quote Details">
        {selected && (
          <div className="space-y-4">
            <div className="text-sm space-y-1">
              <p><strong>Customer:</strong> {selected.name}</p>
              <p><strong>Email:</strong> {selected.email}</p>
              <p><strong>Phone:</strong> {selected.phone}</p>
              <p><strong>Vehicle:</strong> {selected.vehicleYear} {selected.vehicleMake} {selected.vehicleModel}</p>
              <p><strong>Service:</strong> {selected.serviceNeeded}</p>
              {selected.description && <p><strong>Description:</strong> {selected.description}</p>}
            </div>
            <Input label="Quoted Price" type="number" value={quotedPrice} onChange={e => setQuotedPrice(e.target.value)} />
            <Input label="Notes" value={quotedNotes} onChange={e => setQuotedNotes(e.target.value)} />
            <div className="flex gap-2">
              <Button onClick={() => updateQuote.mutate({ id: selected.id, status: 'QUOTED', quotedPrice: parseFloat(quotedPrice), quotedNotes })} loading={updateQuote.isPending}>
                Send Quote
              </Button>
              <Button variant="outline" onClick={() => updateQuote.mutate({ id: selected.id, status: 'REVIEWING' })}>Mark Reviewing</Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
