import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Upload, CheckCircle } from 'lucide-react';
import { api } from '../../lib/api';
import { Button, Input, Textarea } from '../../components/ui';
import { FadeIn } from '../../components/ui/Motion';

const schema = z.object({
  name: z.string().min(1, 'Full name is required'),
  phone: z.string().min(1, 'Phone is required'),
  email: z.string().email('Valid email required'),
  vehicleMake: z.string().min(1, 'Make is required'),
  vehicleModel: z.string().min(1, 'Model is required'),
  vehicleYear: z.coerce.number().int().min(1900).max(2030),
  description: z.string().min(1, 'Problem description is required'),
  notes: z.string().optional(),
});

type FormData = z.infer<typeof schema>;

export default function QuotePage() {
  const [submitted, setSubmitted] = useState(false);
  const [photos, setPhotos] = useState<File[]>([]);
  const [error, setError] = useState('');

  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<FormData>({
    resolver: zodResolver(schema),
  });

  const onSubmit = async (data: FormData) => {
    try {
      setError('');
      const formData = new FormData();
      Object.entries(data).forEach(([key, value]) => {
        if (value !== undefined && value !== '') formData.append(key, String(value));
      });
      photos.forEach(photo => formData.append('photos', photo));

      await api.post('/quotes', formData);
      setSubmitted(true);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to submit quote');
    }
  };

  if (submitted) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center py-12">
        <FadeIn>
          <div className="text-center">
            <CheckCircle className="mx-auto h-16 w-16 text-green-500" />
            <h2 className="mt-4 text-2xl font-bold">Quote Request Submitted!</h2>
            <p className="mt-2 text-gray">We'll review your request and get back to you within 24 hours.</p>
          </div>
        </FadeIn>
      </div>
    );
  }

  const currentYear = new Date().getFullYear();

  return (
    <div className="py-12">
      <div className="mx-auto max-w-3xl px-4">
        <FadeIn>
          <div className="text-center">
            <h1 className="section-title">Request a Quote</h1>
            <p className="section-subtitle">No login required — describe the issue and we'll send an estimate</p>
          </div>
        </FadeIn>

        <form onSubmit={handleSubmit(onSubmit)} className="mt-8 space-y-6">
          {error && <div className="rounded-lg bg-red-50 p-3 text-sm text-red-600">{error}</div>}

          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Full Name" {...register('name')} error={errors.name?.message} />
            <Input label="Phone Number" {...register('phone')} error={errors.phone?.message} />
          </div>
          <Input label="Email" type="email" {...register('email')} error={errors.email?.message} />

          <div className="grid gap-4 sm:grid-cols-3">
            <Input label="Vehicle Make" {...register('vehicleMake')} error={errors.vehicleMake?.message} />
            <Input label="Vehicle Model" {...register('vehicleModel')} error={errors.vehicleModel?.message} />
            <Input label="Vehicle Year" type="number" placeholder={String(currentYear)} {...register('vehicleYear')} error={errors.vehicleYear?.message} />
          </div>

          <Textarea label="Problem Description" {...register('description')} error={errors.description?.message} />

          <div>
            <label className="block text-sm font-medium">Upload Images (optional)</label>
            <div className="mt-2 flex items-center gap-4">
              <label className="flex cursor-pointer items-center gap-2 rounded-lg border-2 border-dashed border-gray-300 px-4 py-3 hover:border-primary">
                <Upload className="h-5 w-5 text-gray" />
                <span className="text-sm">Choose files</span>
                <input
                  type="file"
                  multiple
                  accept="image/*"
                  className="hidden"
                  onChange={e => setPhotos(Array.from(e.target.files || []))}
                />
              </label>
              {photos.length > 0 && <span className="text-sm text-gray">{photos.length} file(s) selected</span>}
            </div>
          </div>

          <Textarea label="Additional Notes" {...register('notes')} />

          <Button type="submit" loading={isSubmitting} className="w-full">Submit Quote Request</Button>
        </form>
      </div>
    </div>
  );
}
