import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../lib/api';
import { Button, Input, Card } from '../../components/ui';

const schema = z.object({
  firstName: z.string().min(1),
  lastName: z.string().min(1),
  phone: z.string().optional(),
  address: z.string().optional(),
  city: z.string().optional(),
  state: z.string().optional(),
  zipCode: z.string().optional(),
});

type FormData = z.infer<typeof schema>;

export default function Profile() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const { register, handleSubmit, formState: { isSubmitting } } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      firstName: user?.firstName || '',
      lastName: user?.lastName || '',
      phone: user?.phone || '',
      address: user?.customer?.address || '',
      city: user?.customer?.city || '',
      state: user?.customer?.state || '',
      zipCode: user?.customer?.zipCode || '',
    },
  });

  const updateProfile = useMutation({
    mutationFn: (data: FormData) => api.put('/auth/profile', data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['auth'] }),
  });

  return (
    <div>
      <h1 className="text-2xl font-bold">My Profile</h1>
      <Card className="mt-6 max-w-lg">
        <form onSubmit={handleSubmit(data => updateProfile.mutate(data))} className="space-y-4">
          <p className="text-sm text-gray">Email: {user?.email}</p>
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="First Name" {...register('firstName')} />
            <Input label="Last Name" {...register('lastName')} />
          </div>
          <Input label="Phone" {...register('phone')} />
          <Input label="Address" {...register('address')} />
          <div className="grid gap-4 sm:grid-cols-3">
            <Input label="City" {...register('city')} />
            <Input label="State" {...register('state')} />
            <Input label="Zip Code" {...register('zipCode')} />
          </div>
          <Button type="submit" loading={isSubmitting || updateProfile.isPending}>
            {updateProfile.isSuccess ? 'Saved!' : 'Save Changes'}
          </Button>
        </form>
      </Card>
    </div>
  );
}
