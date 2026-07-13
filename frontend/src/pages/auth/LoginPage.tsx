import { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useAuth } from '../../context/AuthContext';
import { Button, Input } from '../../components/ui';

const schema = z.object({
  email: z.string().email('Valid email required'),
  password: z.string().min(1, 'Password is required'),
});

type FormData = z.infer<typeof schema>;

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [error, setError] = useState('');

  const from = (location.state as { from?: { pathname: string } })?.from?.pathname;

  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<FormData>({
    resolver: zodResolver(schema),
  });

  const onSubmit = async (data: FormData) => {
    try {
      setError('');
      const user = await login(data.email, data.password);
      const staffRoles = ['ADMIN', 'MANAGER', 'MECHANIC', 'RECEPTIONIST'];
      if (from) {
        navigate(from);
      } else if (staffRoles.includes(user.role)) {
        navigate('/admin');
      } else {
        navigate('/portal');
      }
    } catch {
      setError('Invalid email or password');
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-light px-4">
      <div className="w-full max-w-md">
        <div className="text-center">
          <Link to="/">
            <img src="/images/logo.png" alt="Logo" className="mx-auto h-16" />
          </Link>
          <h1 className="mt-4 text-2xl font-bold">Sign In</h1>
          <p className="mt-1 text-gray">Access your account</p>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="card mt-8 space-y-4">
          {error && <div className="rounded-lg bg-red-50 p-3 text-sm text-red-600">{error}</div>}
          <Input label="Email" type="email" {...register('email')} error={errors.email?.message} />
          <Input label="Password" type="password" {...register('password')} error={errors.password?.message} />
          <Button type="submit" loading={isSubmitting} className="w-full">Sign In</Button>
        </form>

        <p className="mt-4 text-center text-sm text-gray">
          Don't have an account? <Link to="/register" className="font-semibold text-primary hover:underline">Register</Link>
        </p>

        <div className="mt-6 rounded-lg bg-gray-100 p-4 text-xs text-gray">
          <p className="font-semibold">Demo Accounts:</p>
          <p>Admin: admin@autorepair.com / admin123</p>
          <p>Customer: customer1@example.com / admin123</p>
        </div>
      </div>
    </div>
  );
}
