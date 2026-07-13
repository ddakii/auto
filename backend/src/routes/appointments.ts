import { Router } from 'express';
import { z } from 'zod';
import prisma from '../lib/prisma';
import { validateBody, getPagination, paginatedResponse } from '../middleware/validate';
import { authenticate, authorizeStaff } from '../middleware/auth';
import { sendEmail, bookingConfirmationEmail, newBookingNotification } from '../lib/email';

const router = Router();

const bookingSchema = z.object({
  guestName: z.string().min(1).optional(),
  guestEmail: z.string().email().optional(),
  guestPhone: z.string().min(1).optional(),
  guestVehicle: z.string().optional(),
  vehicleId: z.string().uuid().optional(),
  serviceId: z.string().uuid().optional(),
  serviceName: z.string().min(1),
  preferredDate: z.string(),
  preferredTime: z.string(),
  notes: z.string().optional(),
});

router.get('/available-slots', async (req, res) => {
  try {
    const date = req.query.date as string;
    if (!date) {
      return res.status(400).json({ error: 'Date is required' });
    }

    const startOfDay = new Date(date);
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(date);
    endOfDay.setHours(23, 59, 59, 999);

    const booked = await prisma.appointment.findMany({
      where: {
        preferredDate: { gte: startOfDay, lte: endOfDay },
        status: { notIn: ['CANCELLED'] },
      },
      select: { preferredTime: true },
    });

    const allSlots = ['09:00', '10:00', '11:00', '13:00', '14:00', '15:00', '16:00'];
    const bookedTimes = new Set(booked.map(b => b.preferredTime));
    const available = allSlots.filter(s => !bookedTimes.has(s));

    res.json({ date, available, booked: [...bookedTimes] });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to fetch available slots' });
  }
});

router.post('/', validateBody(bookingSchema), async (req, res) => {
  try {
    const data = req.body;
    const preferredDate = new Date(data.preferredDate);
    preferredDate.setHours(0, 0, 0, 0);

    const existing = await prisma.appointment.findUnique({
      where: {
        preferredDate_preferredTime: {
          preferredDate,
          preferredTime: data.preferredTime,
        },
      },
    });

    if (existing && existing.status !== 'CANCELLED') {
      return res.status(409).json({ error: 'This time slot is already booked' });
    }

    let customerId: string | undefined;
    const authHeader = req.headers.authorization;
    if (authHeader?.startsWith('Bearer ')) {
      try {
        const { verifyToken } = await import('../lib/auth');
        const payload = verifyToken(authHeader.slice(7));
        const customer = await prisma.customer.findUnique({ where: { userId: payload.userId } });
        customerId = customer?.id;
      } catch {
        // guest booking
      }
    }

    if (!customerId && (!data.guestName || !data.guestEmail || !data.guestPhone)) {
      return res.status(400).json({ error: 'Guest name, email, and phone are required' });
    }

    const appointment = await prisma.appointment.create({
      data: {
        customerId,
        serviceId: data.serviceId,
        guestName: data.guestName,
        guestEmail: data.guestEmail,
        guestPhone: data.guestPhone,
        guestVehicle: data.guestVehicle,
        vehicleId: data.vehicleId,
        serviceName: data.serviceName,
        preferredDate,
        preferredTime: data.preferredTime,
        notes: data.notes,
      },
      include: { service: true, customer: { include: { user: true } } },
    });

    const customerName = appointment.customer?.user
      ? `${appointment.customer.user.firstName} ${appointment.customer.user.lastName}`
      : data.guestName!;
    const customerEmail = appointment.customer?.user?.email || data.guestEmail!;

    await sendEmail(
      customerEmail,
      'Your Appointment Confirmation - AutoRepair Pro',
      bookingConfirmationEmail(customerName, data.preferredDate, data.preferredTime, data.serviceName)
    );

    await sendEmail(
      process.env.ADMIN_EMAIL || process.env.SMTP_USER || 'admin@autorepair.com',
      'New Appointment Booking',
      newBookingNotification(customerName, data.serviceName, data.preferredDate, customerEmail)
    );

    res.status(201).json(appointment);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to create appointment' });
  }
});

router.get('/', authenticate, authorizeStaff, async (req, res) => {
  try {
    const { page, limit, skip } = getPagination(req.query as { page?: string; limit?: string });
    const status = req.query.status as string | undefined;
    const date = req.query.date as string | undefined;

    const where: Record<string, unknown> = {};
    if (status) where.status = status;
    if (date) {
      const d = new Date(date);
      d.setHours(0, 0, 0, 0);
      const end = new Date(d);
      end.setHours(23, 59, 59, 999);
      where.preferredDate = { gte: d, lte: end };
    }

    const [appointments, total] = await Promise.all([
      prisma.appointment.findMany({
        where,
        skip,
        take: limit,
        orderBy: { preferredDate: 'asc' },
        include: {
          customer: { include: { user: { select: { firstName: true, lastName: true, email: true, phone: true } } } },
          service: true,
          vehicle: true,
        },
      }),
      prisma.appointment.count({ where }),
    ]);

    res.json(paginatedResponse(appointments, total, page, limit));
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to fetch appointments' });
  }
});

router.get('/my', authenticate, async (req, res) => {
  try {
    const customer = await prisma.customer.findUnique({ where: { userId: req.user!.userId } });
    if (!customer) {
      return res.json({ data: [], pagination: { total: 0, page: 1, limit: 20, totalPages: 0 } });
    }

    const { page, limit, skip } = getPagination(req.query as { page?: string; limit?: string });

    const [appointments, total] = await Promise.all([
      prisma.appointment.findMany({
        where: { customerId: customer.id },
        skip,
        take: limit,
        orderBy: { preferredDate: 'desc' },
        include: { service: true, vehicle: true },
      }),
      prisma.appointment.count({ where: { customerId: customer.id } }),
    ]);

    res.json(paginatedResponse(appointments, total, page, limit));
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to fetch appointments' });
  }
});

router.patch('/:id/status', authenticate, authorizeStaff, async (req, res) => {
  try {
    const { status } = req.body;
    const appointment = await prisma.appointment.update({
      where: { id: String(req.params.id) },
      data: { status },
    });
    res.json(appointment);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to update appointment' });
  }
});

export default router;
