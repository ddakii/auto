import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/api';
import { StatusBadge, Select, Card, Button, Input, Modal } from '../../components/ui';
import { Skeleton } from '../../components/ui/Motion';
import type { Appointment, PaginatedResponse } from '../../types';

export default function Appointments() {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<Appointment | null>(null);
  const [rescheduleDate, setRescheduleDate] = useState('');
  const [rescheduleTime, setRescheduleTime] = useState('');
  const [message, setMessage] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['admin-appointments', page],
    queryFn: () => api.get<PaginatedResponse<Appointment>>(`/appointments?page=${page}&limit=20`),
    staleTime: 15_000,
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['admin-appointments'] });
    queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] });
  };

  const updateStatus = useMutation({
    mutationFn: ({ id, status, preferredDate, preferredTime }: {
      id: string;
      status: string;
      preferredDate?: string;
      preferredTime?: string;
    }) => api.patch(`/appointments/${id}/status`, { status, preferredDate, preferredTime }),
    onSuccess: () => {
      invalidate();
      setMessage('Appointment updated');
    },
  });

  const convert = useMutation({
    mutationFn: (id: string) => api.post<{ id: string; orderNumber: string }>(`/appointments/${id}/convert`, {}),
    onSuccess: (order) => {
      invalidate();
      queryClient.invalidateQueries({ queryKey: ['repairs'] });
      setSelected(null);
      setMessage(`Converted to repair order ${order.orderNumber}`);
      window.location.href = `/admin/repairs/${order.id}`;
    },
  });

  const act = (status: string) => {
    if (!selected) return;
    if (status === 'RESCHEDULED') {
      if (!rescheduleDate || !rescheduleTime) {
        setMessage('Select a new date and time to reschedule');
        return;
      }
      updateStatus.mutate({
        id: selected.id,
        status,
        preferredDate: rescheduleDate,
        preferredTime: rescheduleTime,
      }, {
        onSuccess: (apt) => setSelected(apt as Appointment),
      });
      return;
    }
    updateStatus.mutate({ id: selected.id, status }, {
      onSuccess: (apt) => setSelected(apt as Appointment),
    });
  };

  return (
    <div>
      <h1 className="text-2xl font-bold">Appointments</h1>
      <p className="text-gray">Manage bookings and convert arrivals to repair orders</p>
      {message && <p className="mt-2 text-sm text-green-600">{message}</p>}

      <div className="mt-6 space-y-4">
        {isLoading ? (
          Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-20" />)
        ) : !data?.data.length ? (
          <Card><p className="py-8 text-center text-gray">No appointments yet.</p></Card>
        ) : (
          data.data.map(apt => (
            <Card
              key={apt.id}
              className="flex cursor-pointer flex-wrap items-center justify-between gap-4 hover:shadow-lg"
              onClick={() => {
                setSelected(apt);
                setRescheduleDate(apt.preferredDate.slice(0, 10));
                setRescheduleTime(apt.preferredTime);
                setMessage('');
              }}
            >
              <div>
                <p className="text-xs font-medium text-primary">{apt.appointmentNumber}</p>
                <p className="font-semibold">{apt.fullName}</p>
                <p className="text-sm text-gray">{apt.serviceName}</p>
                <p className="text-sm text-gray">
                  {apt.vehicleYear} {apt.vehicleMake} {apt.vehicleModel}
                </p>
                <p className="text-sm text-gray">
                  {new Date(apt.preferredDate).toLocaleDateString()} at {apt.preferredTime}
                </p>
              </div>
              <div className="flex items-center gap-3">
                {apt.repairOrder && (
                  <span className="text-xs text-green-600">{apt.repairOrder.orderNumber}</span>
                )}
                <StatusBadge status={apt.status} />
              </div>
            </Card>
          ))
        )}
      </div>

      {data && data.pagination.totalPages > 1 && (
        <div className="mt-4 flex justify-center gap-2">
          {Array.from({ length: data.pagination.totalPages }).map((_, i) => (
            <button key={i} onClick={() => setPage(i + 1)} className={`rounded px-3 py-1 ${page === i + 1 ? 'bg-primary text-white' : 'bg-gray-200'}`}>
              {i + 1}
            </button>
          ))}
        </div>
      )}

      <Modal isOpen={!!selected} onClose={() => setSelected(null)} title="Appointment Details">
        {selected && (
          <div className="space-y-4">
            <div className="space-y-1 text-sm">
              <p><strong>Number:</strong> {selected.appointmentNumber}</p>
              <p><strong>Customer:</strong> {selected.fullName}</p>
              <p><strong>Phone:</strong> {selected.phone}</p>
              <p><strong>Email:</strong> {selected.email}</p>
              <p><strong>Vehicle:</strong> {selected.vehicleYear} {selected.vehicleMake} {selected.vehicleModel}</p>
              {selected.vin && <p><strong>VIN:</strong> {selected.vin}</p>}
              {selected.licensePlate && <p><strong>Plate:</strong> {selected.licensePlate}</p>}
              <p><strong>Service:</strong> {selected.serviceName}</p>
              <p><strong>When:</strong> {new Date(selected.preferredDate).toLocaleDateString()} at {selected.preferredTime}</p>
              {selected.notes && <p><strong>Notes:</strong> {selected.notes}</p>}
              <p><StatusBadge status={selected.status} /></p>
            </div>

            {selected.status !== 'CONVERTED' && selected.status !== 'CANCELLED' && (
              <>
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" onClick={() => act('ACCEPTED')} loading={updateStatus.isPending}>Accept</Button>
                  <Button size="sm" variant="outline" onClick={() => act('ARRIVED')} loading={updateStatus.isPending}>Mark as Arrived</Button>
                  <Button size="sm" variant="outline" onClick={() => act('CANCELLED')} loading={updateStatus.isPending}>Cancel</Button>
                </div>

                <div className="grid gap-2 sm:grid-cols-2">
                  <Input label="Reschedule Date" type="date" value={rescheduleDate} onChange={e => setRescheduleDate(e.target.value)} />
                  <Select
                    label="Reschedule Time"
                    options={[
                      { value: '09:00', label: '09:00' },
                      { value: '10:00', label: '10:00' },
                      { value: '11:00', label: '11:00' },
                      { value: '13:00', label: '13:00' },
                      { value: '14:00', label: '14:00' },
                      { value: '15:00', label: '15:00' },
                      { value: '16:00', label: '16:00' },
                    ]}
                    value={rescheduleTime}
                    onChange={e => setRescheduleTime(e.target.value)}
                  />
                </div>
                <Button size="sm" variant="outline" onClick={() => act('RESCHEDULED')} loading={updateStatus.isPending}>
                  Reschedule
                </Button>

                {(selected.status === 'ARRIVED' || selected.status === 'ACCEPTED') && (
                  <Button
                    className="w-full"
                    onClick={() => convert.mutate(selected.id)}
                    loading={convert.isPending}
                  >
                    Convert to Repair Order
                  </Button>
                )}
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
