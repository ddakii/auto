import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useQuery } from '@tanstack/react-query';
import { CheckCircle, Calendar } from 'lucide-react';
import { api } from '../../lib/api';
import { Button, Input, Textarea, Select } from '../../components/ui';
import { FadeIn } from '../../components/ui/Motion';
import type { Service } from '../../types';

const schema = z.object({
  guestName: z.string().min(1, 'Name is required'),
  guestEmail: z.string().email('Valid email required'),
  guestPhone: z.string().min(1, 'Phone is required'),
  guestVehicle: z.string().min(1, 'Vehicle info is required'),
  serviceName: z.string().min(1, 'Service is required'),
  preferredDate: z.string().min(1, 'Date is required'),
  preferredTime: z.string().min(1, 'Time is required'),
  notes: z.string().optional(),
});

type FormData = z.infer<typeof schema>;

export default function BookingPage() {
  const [submitted, setSubmitted] = useState(false);
  const [selectedDate, setSelectedDate] = useState('');

  const { data: services } = useQuery({
    queryKey: ['services'],
    queryFn: () => api.get<Service[]>('/services'),
  });

  const { data: slots } = useQuery({
    queryKey: ['slots', selectedDate],
    queryFn: () => api.get<{ available: string[] }>(`/appointments/available-slots?date=${selectedDate}`),
    enabled: !!selectedDate,
  });

  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<FormData>({
    resolver: zodResolver(schema),
  });
  const onSubmit = async (data: FormData) => {
    await api.post('/appointments', data);
    setSubmitted(true);
  };

  if (submitted) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center py-12">
        <FadeIn>
          <div className="text-center">
            <CheckCircle className="mx-auto h-16 w-16 text-green-500" />
            <h2 className="mt-4 text-2xl font-bold">Appointment Booked!</h2>
            <p className="mt-2 text-gray">You'll receive a confirmation email shortly.</p>
          </div>
        </FadeIn>
      </div>
    );
  }

  const minDate = new Date().toISOString().split('T')[0];

  return (
    <div className="py-12">
      <div className="mx-auto max-w-3xl px-4">
        <FadeIn>
          <div className="text-center">
            <Calendar className="mx-auto h-12 w-12 text-primary" />
            <h1 className="section-title mt-4">Book an Appointment</h1>
            <p className="section-subtitle">Schedule your service at a convenient time</p>
          </div>
        </FadeIn>

        <form onSubmit={handleSubmit(onSubmit)} className="mt-8 space-y-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Full Name" {...register('guestName')} error={errors.guestName?.message} />
            <Input label="Phone" {...register('guestPhone')} error={errors.guestPhone?.message} />
          </div>
          <Input label="Email" type="email" {...register('guestEmail')} error={errors.guestEmail?.message} />
          <Input label="Vehicle (Year Make Model)" placeholder="e.g. 2020 Toyota Camry" {...register('guestVehicle')} error={errors.guestVehicle?.message} />

          <Select
            label="Service"
            options={[
              { value: '', label: 'Select a service...' },
              ...(services?.map(s => ({ value: s.name, label: s.name })) || []),
            ]}
            {...register('serviceName')}
            error={errors.serviceName?.message}
          />

          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Preferred Date"
              type="date"
              min={minDate}
              {...register('preferredDate', {
                onChange: (e) => setSelectedDate(e.target.value),
              })}
              error={errors.preferredDate?.message}
            />
            <Select
              label="Preferred Time"
              options={[
                { value: '', label: selectedDate ? 'Select a time...' : 'Select date first' },
                ...(slots?.available.map(t => ({ value: t, label: t })) || []),
              ]}
              {...register('preferredTime')}
              error={errors.preferredTime?.message}
            />
          </div>

          <Textarea label="Notes (optional)" {...register('notes')} />

          <Button type="submit" loading={isSubmitting} className="w-full">Book Appointment</Button>
        </form>
      </div>
    </div>
  );
}
