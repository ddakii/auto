import { Router } from 'express';
import prisma from '../lib/prisma';
import { authenticate, authorizeStaff } from '../middleware/auth';

const router = Router();

router.use(authenticate, authorizeStaff);

const ACTIVE_REPAIR_STATUSES = [
  'PENDING',
  'SCHEDULED',
  'VEHICLE_ARRIVED',
  'DIAGNOSING',
  'WAITING_FOR_PARTS',
  'IN_PROGRESS',
] as const;

router.get('/stats', async (_req, res) => {
  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    const startOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);
    const endOfMonth = new Date(today.getFullYear(), today.getMonth() + 1, 0, 23, 59, 59);

    const upcomingEnd = new Date(today);
    upcomingEnd.setDate(upcomingEnd.getDate() + 7);

    const [
      todayAppointments,
      pendingQuotes,
      activeRepairs,
      completedRepairs,
      unpaidInvoices,
      monthlyRevenue,
      totalCustomers,
      upcomingAppointments,
      recentActivity,
    ] = await Promise.all([
      prisma.appointment.count({
        where: {
          preferredDate: { gte: today, lt: tomorrow },
          status: { notIn: ['CANCELLED'] },
        },
      }),
      prisma.quoteRequest.count({
        where: { status: { in: ['PENDING', 'REVIEWING', 'MORE_INFO_NEEDED'] } },
      }),
      prisma.repairOrder.count({
        where: { status: { in: [...ACTIVE_REPAIR_STATUSES] } },
      }),
      prisma.repairOrder.count({
        where: { status: { in: ['COMPLETED', 'DELIVERED'] } },
      }),
      prisma.invoice.count({
        where: { status: { in: ['UNPAID', 'PARTIALLY_PAID'] } },
      }),
      prisma.invoice.aggregate({
        where: {
          status: 'PAID',
          paidAt: { gte: startOfMonth, lte: endOfMonth },
        },
        _sum: { total: true },
      }),
      prisma.customer.count(),
      prisma.appointment.findMany({
        where: {
          preferredDate: { gte: today, lte: upcomingEnd },
          status: { in: ['PENDING', 'ACCEPTED', 'RESCHEDULED'] },
        },
        orderBy: [{ preferredDate: 'asc' }, { preferredTime: 'asc' }],
        take: 8,
        include: { customer: true, vehicle: true },
      }),
      prisma.activityLog.findMany({
        orderBy: { createdAt: 'desc' },
        take: 10,
      }),
    ]);

    res.json({
      todayAppointments,
      pendingQuotes,
      activeRepairs,
      completedRepairs,
      unpaidInvoices,
      monthlyRevenue: monthlyRevenue._sum.total || 0,
      totalCustomers,
      upcomingAppointments,
      recentActivity,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to fetch dashboard stats' });
  }
});

router.get('/charts/revenue', async (req, res) => {
  try {
    const months = parseInt(req.query.months as string) || 6;
    const data = [];

    for (let i = months - 1; i >= 0; i--) {
      const date = new Date();
      date.setMonth(date.getMonth() - i);
      const start = new Date(date.getFullYear(), date.getMonth(), 1);
      const end = new Date(date.getFullYear(), date.getMonth() + 1, 0, 23, 59, 59);

      const result = await prisma.invoice.aggregate({
        where: { status: 'PAID', paidAt: { gte: start, lte: end } },
        _sum: { total: true },
        _count: true,
      });

      data.push({
        month: start.toLocaleString('default', { month: 'short', year: 'numeric' }),
        revenue: result._sum.total || 0,
        count: result._count,
      });
    }

    res.json(data);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to fetch revenue chart' });
  }
});

router.get('/charts/appointments', async (req, res) => {
  try {
    const days = parseInt(req.query.days as string) || 30;
    const data = [];

    for (let i = days - 1; i >= 0; i--) {
      const date = new Date();
      date.setDate(date.getDate() - i);
      date.setHours(0, 0, 0, 0);
      const end = new Date(date);
      end.setHours(23, 59, 59, 999);

      const count = await prisma.appointment.count({
        where: { preferredDate: { gte: date, lte: end }, status: { notIn: ['CANCELLED'] } },
      });

      data.push({
        date: date.toISOString().split('T')[0],
        count,
      });
    }

    res.json(data);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to fetch appointments chart' });
  }
});

router.get('/charts/repairs', async (_req, res) => {
  try {
    const statuses = [
      'PENDING',
      'SCHEDULED',
      'VEHICLE_ARRIVED',
      'DIAGNOSING',
      'WAITING_FOR_PARTS',
      'IN_PROGRESS',
      'COMPLETED',
      'DELIVERED',
      'CANCELLED',
    ] as const;

    const data = await Promise.all(
      statuses.map(async status => ({
        status,
        count: await prisma.repairOrder.count({ where: { status } }),
      }))
    );

    res.json(data.filter(d => d.count > 0));
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to fetch repairs chart' });
  }
});

export default router;
