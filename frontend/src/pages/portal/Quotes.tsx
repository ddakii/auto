import { useQuery } from '@tanstack/react-query';
import { api } from '../../lib/api';
import { Card, StatusBadge } from '../../components/ui';
import { Skeleton } from '../../components/ui/Motion';
import type { QuoteRequest, PaginatedResponse } from '../../types';

export default function Quotes() {
  const { data, isLoading } = useQuery({
    queryKey: ['my-quotes'],
    queryFn: () => api.get<PaginatedResponse<QuoteRequest>>('/quotes/my'),
  });

  return (
    <div>
      <h1 className="text-2xl font-bold">My Quote Requests</h1>
      <div className="mt-6 space-y-4">
        {isLoading ? (
          Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-20" />)
        ) : data?.data.length ? (
          data.data.map(quote => (
            <Card key={quote.id}>
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-semibold">{quote.serviceNeeded}</p>
                  <p className="text-sm text-gray">{quote.vehicleYear} {quote.vehicleMake} {quote.vehicleModel}</p>
                  <p className="text-sm text-gray">{new Date(quote.createdAt).toLocaleDateString()}</p>
                </div>
                <div className="text-right">
                  <StatusBadge status={quote.status} />
                  {quote.quotedPrice && <p className="mt-2 font-bold text-primary">${quote.quotedPrice}</p>}
                </div>
              </div>
              {quote.quotedNotes && <p className="mt-2 text-sm text-gray">{quote.quotedNotes}</p>}
            </Card>
          ))
        ) : (
          <p className="text-gray">No quote requests yet.</p>
        )}
      </div>
    </div>
  );
}
