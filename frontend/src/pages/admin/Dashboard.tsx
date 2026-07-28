import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Calendar, MessageSquareQuote, Wrench, DollarSign, Users, CheckCircle2, FileWarning } from 'lucide-react';
import { api } from '../../lib/api';
import { Card, StatusBadge } from '../../components/ui';
import { Skeleton } from '../../components/ui/Motion';
import type { DashboardStats } from '../../types';

function StatCard({ icon: Icon, label, value, color, to }: {
  icon: typeof Calendar;
  label: string;
  value: string | number;
  color: string;
  to?: string;
}) {
  const content = (
    <Card className={`flex items-center gap-4 ${to ? 'hover:shadow-lg transition-shadow' : ''}`}>
      <div className={`flex h-12 w-12 items-center justify-center rounded-lg ${color}`}>
        <Icon className="h-6 w-6 text-white" />
      </div>
      <div>
        <p className="text-sm text-gray">{label}</p>
        <p className="text-2xl font-bold">{value}</p>
      </div>
    </Card>
  );
  return to ? <Link to={to}>{content}</Link> : content;
}

export default function Dashboard() {
  const { data: stats, isLoading } = useQuery({
    queryKey: ['dashboard-stats'],
    queryFn: () => api.get<DashboardStats>('/dashboard/stats'),
    refetchInterval: 30000,
  });

  if (isLoading) {
    return (
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-24" />)}
      </div>
    );
  }

  return (
    <div>
      <h1 className="text-2xl font-bold">Dashboard</h1>
      <p className="text-gray">Here's what's happening at your shop.</p>

      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        <StatCard icon={Calendar} label="Today's Appointments" value={stats?.todayAppointments || 0} color="bg-blue-500" to="/admin/appointments" />
        <StatCard icon={MessageSquareQuote} label="Pending Quotes" value={stats?.pendingQuotes || 0} color="bg-yellow-500" to="/admin/quotes" />
        <StatCard icon={Wrench} label="Active Repair Orders" value={stats?.activeRepairs || 0} color="bg-primary" to="/admin/repairs" />
        <StatCard icon={CheckCircle2} label="Completed Repairs" value={stats?.completedRepairs || 0} color="bg-green-600" to="/admin/repairs" />
        <StatCard icon={FileWarning} label="Unpaid Invoices" value={stats?.unpaidInvoices || 0} color="bg-orange-500" to="/admin/invoices" />
        <StatCard icon={DollarSign} label="Revenue This Month" value={`$${(stats?.monthlyRevenue || 0).toLocaleString()}`} color="bg-emerald-500" />
        <StatCard icon={Users} label="Total Customers" value={stats?.totalCustomers || 0} color="bg-dark-gray" to="/admin/customers" />
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <Card>
          <div className="mb-4 flex items-center justify-between">
            <h3 className="font-bold">Upcoming Appointments</h3>
            <Link to="/admin/appointments" className="text-sm text-primary hover:underline">View all</Link>
          </div>
          {!stats?.upcomingAppointments?.length ? (
            <p className="py-8 text-center text-gray">No appointments yet.</p>
          ) : (
            <div className="space-y-3">
              {stats.upcomingAppointments.map(apt => (
                <div key={apt.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-100 pb-3 last:border-0">
                  <div>
                    <p className="font-medium">{apt.fullName}</p>
                    <p className="text-sm text-gray">{apt.serviceName}</p>
                    <p className="text-xs text-gray">
                      {new Date(apt.preferredDate).toLocaleDateString()} at {apt.preferredTime}
                    </p>
                  </div>
                  <StatusBadge status={apt.status} />
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card>
          <h3 className="mb-4 font-bold">Recent Activity</h3>
          {!stats?.recentActivity?.length ? (
            <p className="py-8 text-center text-gray">No recent activity.</p>
          ) : (
            <div className="space-y-3">
              {stats.recentActivity.map(log => (
                <div key={log.id} className="border-b border-gray-100 pb-3 last:border-0">
                  <p className="text-sm">{log.details || `${log.action} ${log.entity}`}</p>
                  <p className="text-xs text-gray">{new Date(log.createdAt).toLocaleString()}</p>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
