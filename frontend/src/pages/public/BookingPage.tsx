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
  fullName: z.string().min(1, 'Full name is required'),
  phone: z.string().min(1, 'Phone is required'),
  email: z.string().email('Valid email required'),
  vehicleMake: z.string().min(1, 'Make is required'),
  vehicleModel: z.string().min(1, 'Model is required'),
  vehicleYear: z.coerce.number().int().min(1900).max(2030),
  vin: z.string().optional(),
  licensePlate: z.string().optional(),
  serviceName: z.string().min(1, 'Service is required'),
  preferredDate: z.string().min(1, 'Date is required'),
  preferredTime: z.string().min(1, 'Time is required'),
  notes: z.string().optional(),
});

type FormData = z.infer<typeof schema>;

export default function BookingPage() {
  const [submitted, setSubmitted] = useState(false);
  const [selectedDate, setSelectedDate] = useState('');
  const [error, setError] = useState('');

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
    try {
      setError('');
      await api.post('/appointments', data);
      setSubmitted(true);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to book appointment');
    }
  };

  if (submitted) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center py-12">
        <FadeIn>
          <div className="text-center">
            <CheckCircle className="mx-auto h-16 w-16 text-green-500" />
            <h2 className="mt-4 text-2xl font-bold">Booking Request Received!</h2>
            <p className="mt-2 text-gray">
              We've received your request and will review it shortly.
              You'll get a confirmation email once your appointment is approved.
            </p>
          </div>
        </FadeIn>
      </div>
    );
  }

  const minDate = new Date().toISOString().split('T')[0];
  const currentYear = new Date().getFullYear();

  return (
    <div className="py-12">
      <div className="mx-auto max-w-3xl px-4">
        <FadeIn>
          <div className="text-center">
            <Calendar className="mx-auto h-12 w-12 text-primary" />
            <h1 className="section-title mt-4">Book an Appointment</h1>
            <p className="section-subtitle">No login required — just fill out the form</p>
          </div>
        </FadeIn>

        <form onSubmit={handleSubmit(onSubmit)} className="mt-8 space-y-6">
          {error && <div className="rounded-lg bg-red-50 p-3 text-sm text-red-600">{error}</div>}

          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Full Name" {...register('fullName')} error={errors.fullName?.message} />
            <Input label="Phone Number" {...register('phone')} error={errors.phone?.message} />
          </div>
          <Input label="Email" type="email" {...register('email')} error={errors.email?.message} />

          <div className="grid gap-4 sm:grid-cols-3">
            <Input label="Vehicle Make" placeholder="Toyota" {...register('vehicleMake')} error={errors.vehicleMake?.message} />
            <Input label="Vehicle Model" placeholder="Camry" {...register('vehicleModel')} error={errors.vehicleModel?.message} />
            <Input label="Vehicle Year" type="number" placeholder={String(currentYear)} {...register('vehicleYear')} error={errors.vehicleYear?.message} />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="VIN (optional)" {...register('vin')} />
            <Input label="License Plate (optional)" {...register('licensePlate')} />
          </div>

          <Select
            label="Service Needed"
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

          <Textarea label="Additional Notes" {...register('notes')} />

          <Button type="submit" loading={isSubmitting} className="w-full">Book Appointment</Button>
        </form>
      </div>
    </div>
  );
}
