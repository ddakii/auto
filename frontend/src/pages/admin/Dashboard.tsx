import { useQuery } from '@tanstack/react-query';
import { Calendar, MessageSquareQuote, Wrench, DollarSign, Users, Car, AlertTriangle } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, LineChart, Line, PieChart, Pie, Cell } from 'recharts';
import { api } from '../../lib/api';
import { Card } from '../../components/ui';
import { Skeleton } from '../../components/ui/Motion';
import type { DashboardStats } from '../../types';

const COLORS = ['#dc2626', '#1f2937', '#6b7280', '#f59e0b', '#10b981', '#3b82f6', '#8b5cf6'];

function StatCard({ icon: Icon, label, value, color }: { icon: typeof Calendar; label: string; value: string | number; color: string }) {
  return (
    <Card className="flex items-center gap-4">
      <div className={`flex h-12 w-12 items-center justify-center rounded-lg ${color}`}>
        <Icon className="h-6 w-6 text-white" />
      </div>
      <div>
        <p className="text-sm text-gray">{label}</p>
        <p className="text-2xl font-bold">{value}</p>
      </div>
    </Card>
  );
}

export default function Dashboard() {
  const { data: stats, isLoading } = useQuery({
    queryKey: ['dashboard-stats'],
    queryFn: () => api.get<DashboardStats>('/dashboard/stats'),
  });

  const { data: revenueChart } = useQuery({
    queryKey: ['revenue-chart'],
    queryFn: () => api.get<{ month: string; revenue: number }[]>('/dashboard/charts/revenue'),
  });

  const { data: appointmentsChart } = useQuery({
    queryKey: ['appointments-chart'],
    queryFn: () => api.get<{ date: string; count: number }[]>('/dashboard/charts/appointments'),
  });

  const { data: repairsChart } = useQuery({
    queryKey: ['repairs-chart'],
    queryFn: () => api.get<{ status: string; count: number }[]>('/dashboard/charts/repairs'),
  });

  if (isLoading) {
    return (
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-24" />)}
      </div>
    );
  }

  return (
    <div>
      <h1 className="text-2xl font-bold">Dashboard</h1>
      <p className="text-gray">Welcome back! Here's what's happening today.</p>

      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard icon={Calendar} label="Today's Appointments" value={stats?.todayAppointments || 0} color="bg-blue-500" />
        <StatCard icon={MessageSquareQuote} label="Pending Quotes" value={stats?.pendingQuotes || 0} color="bg-yellow-500" />
        <StatCard icon={Wrench} label="Active Repairs" value={stats?.activeRepairs || 0} color="bg-primary" />
        <StatCard icon={DollarSign} label="Monthly Revenue" value={`$${(stats?.monthlyRevenue || 0).toLocaleString()}`} color="bg-green-500" />
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-3">
        <StatCard icon={Users} label="Total Customers" value={stats?.totalCustomers || 0} color="bg-dark-gray" />
        <StatCard icon={Car} label="Total Vehicles" value={stats?.totalVehicles || 0} color="bg-gray-500" />
        <StatCard icon={AlertTriangle} label="Low Stock Alerts" value={stats?.lowStockAlerts || 0} color="bg-red-500" />
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <Card>
          <h3 className="mb-4 font-bold">Revenue (6 Months)</h3>
          <ResponsiveContainer width="100%" height={250}>
            <BarChart data={revenueChart}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="month" fontSize={12} />
              <YAxis fontSize={12} />
              <Tooltip formatter={(v: number) => [`$${v.toLocaleString()}`, 'Revenue']} />
              <Bar dataKey="revenue" fill="#dc2626" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </Card>

        <Card>
          <h3 className="mb-4 font-bold">Appointments (30 Days)</h3>
          <ResponsiveContainer width="100%" height={250}>
            <LineChart data={appointmentsChart?.slice(-14)}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="date" fontSize={10} tickFormatter={d => d.slice(5)} />
              <YAxis fontSize={12} />
              <Tooltip />
              <Line type="monotone" dataKey="count" stroke="#dc2626" strokeWidth={2} />
            </LineChart>
          </ResponsiveContainer>
        </Card>

        <Card className="lg:col-span-2">
          <h3 className="mb-4 font-bold">Repairs by Status</h3>
          <ResponsiveContainer width="100%" height={250}>
            <PieChart>
              <Pie data={repairsChart} dataKey="count" nameKey="status" cx="50%" cy="50%" outerRadius={80} label={({ status, count }) => `${status.replace(/_/g, ' ')}: ${count}`}>
                {repairsChart?.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
              </Pie>
              <Tooltip />
            </PieChart>
          </ResponsiveContainer>
        </Card>
      </div>
    </div>
  );
}
