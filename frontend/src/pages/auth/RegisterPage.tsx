import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useAuth } from '../../context/AuthContext';
import { Button, Input } from '../../components/ui';

const schema = z.object({
  firstName: z.string().min(1, 'First name is required'),
  lastName: z.string().min(1, 'Last name is required'),
  email: z.string().email('Valid email required'),
  phone: z.string().optional(),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  confirmPassword: z.string(),
}).refine(data => data.password === data.confirmPassword, {
  message: 'Passwords do not match',
  path: ['confirmPassword'],
});

type FormData = z.infer<typeof schema>;

export default function RegisterPage() {
  const { register: registerUser } = useAuth();
  const navigate = useNavigate();

  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<FormData>({
    resolver: zodResolver(schema),
  });

  const onSubmit = async (data: FormData) => {
    await registerUser({
      email: data.email,
      password: data.password,
      firstName: data.firstName,
      lastName: data.lastName,
      phone: data.phone,
    });
    navigate('/portal');
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-light px-4 py-8">
      <div className="w-full max-w-md">
        <div className="text-center">
          <Link to="/">
            <img src="/images/logo.png" alt="Logo" className="mx-auto h-16" />
          </Link>
          <h1 className="mt-4 text-2xl font-bold">Create Account</h1>
          <p className="mt-1 text-gray">Join our customer portal</p>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="card mt-8 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="First Name" {...register('firstName')} error={errors.firstName?.message} />
            <Input label="Last Name" {...register('lastName')} error={errors.lastName?.message} />
          </div>
          <Input label="Email" type="email" {...register('email')} error={errors.email?.message} />
          <Input label="Phone" {...register('phone')} />
          <Input label="Password" type="password" {...register('password')} error={errors.password?.message} />
          <Input label="Confirm Password" type="password" {...register('confirmPassword')} error={errors.confirmPassword?.message} />
          <Button type="submit" loading={isSubmitting} className="w-full">Create Account</Button>
        </form>

        <p className="mt-4 text-center text-sm text-gray">
          Already have an account? <Link to="/login" className="font-semibold text-primary hover:underline">Sign In</Link>
        </p>
      </div>
    </div>
  );
}
