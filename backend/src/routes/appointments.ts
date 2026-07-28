import { Router } from 'express';
import { z } from 'zod';
import { AppointmentStatus } from '@prisma/client';
import prisma from '../lib/prisma';
import { findOrCreateCustomer, findOrCreateVehicle, nextNumber } from '../lib/customers';
import { validateBody, getPagination, paginatedResponse } from '../middleware/validate';
import { authenticate, authorizeStaff } from '../middleware/auth';
import { sendEmail, bookingConfirmationEmail, bookingApprovedEmail, newBookingNotification } from '../lib/email';

const router = Router();

const bookingSchema = z.object({
  fullName: z.string().min(1),
  email: z.string().email(),
  phone: z.string().min(1),
  vehicleMake: z.string().min(1),
  vehicleModel: z.string().min(1),
  vehicleYear: z.coerce.number().int().min(1900).max(2030),
  vin: z.string().optional(),
  licensePlate: z.string().optional(),
  serviceId: z.string().uuid().optional(),
  serviceName: z.string().min(1),
  preferredDate: z.string(),
  preferredTime: z.string(),
  notes: z.string().optional(),
});

const appointmentInclude = {
  customer: true,
  service: true,
  vehicle: true,
  repairOrder: { select: { id: true, orderNumber: true, status: true } },
} as const;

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

    const customer = await findOrCreateCustomer({
      fullName: data.fullName,
      email: data.email,
      phone: data.phone,
      notes: data.notes,
    });

    const vehicle = await findOrCreateVehicle(customer.id, {
      make: data.vehicleMake,
      model: data.vehicleModel,
      year: data.vehicleYear,
      vin: data.vin,
      licensePlate: data.licensePlate,
    });

    let serviceId = data.serviceId;
    if (!serviceId && data.serviceName) {
      const service = await prisma.service.findFirst({ where: { name: data.serviceName } });
      serviceId = service?.id;
    }

    const count = await prisma.appointment.count();
    const appointmentNumber = await nextNumber('APT', count);

    const appointment = await prisma.appointment.create({
      data: {
        appointmentNumber,
        customerId: customer.id,
        vehicleId: vehicle.id,
        serviceId,
        fullName: data.fullName,
        email: data.email,
        phone: data.phone,
        vehicleMake: data.vehicleMake,
        vehicleModel: data.vehicleModel,
        vehicleYear: data.vehicleYear,
        vin: data.vin,
        licensePlate: data.licensePlate,
        serviceName: data.serviceName,
        preferredDate,
        preferredTime: data.preferredTime,
        notes: data.notes,
      },
    });

    // Respond immediately — emails/logging must not delay the booking UX
    res.status(201).json(appointment);

    void prisma.activityLog.create({
      data: {
        action: 'CREATED',
        entity: 'Appointment',
        entityId: appointment.id,
        details: `Appointment ${appointmentNumber} booked by ${data.fullName}`,
      },
    }).catch(console.error);

    void sendEmail(
      data.email,
      'We Received Your Booking Request - AutoRepair Pro',
      bookingConfirmationEmail(data.fullName, data.preferredDate, data.preferredTime, data.serviceName)
    );

    void sendEmail(
      process.env.ADMIN_EMAIL || process.env.SMTP_USER || 'admin@autorepair.com',
      'New Appointment Booking',
      newBookingNotification(data.fullName, data.serviceName, data.preferredDate, data.email)
    );

    return;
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
    const search = req.query.search as string | undefined;

    const where: Record<string, unknown> = {};
    if (status) where.status = status;
    if (date) {
      const d = new Date(date);
      d.setHours(0, 0, 0, 0);
      const end = new Date(d);
      end.setHours(23, 59, 59, 999);
      where.preferredDate = { gte: d, lte: end };
    }
    if (search) {
      where.OR = [
        { appointmentNumber: { contains: search } },
        { fullName: { contains: search } },
        { email: { contains: search } },
        { phone: { contains: search } },
        { vehicleMake: { contains: search } },
        { vehicleModel: { contains: search } },
        { serviceName: { contains: search } },
      ];
    }

    const [appointments, total] = await Promise.all([
      prisma.appointment.findMany({
        where,
        skip,
        take: limit,
        orderBy: [{ preferredDate: 'asc' }, { preferredTime: 'asc' }],
        include: {
          repairOrder: { select: { id: true, orderNumber: true, status: true } },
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

router.get('/:id', authenticate, authorizeStaff, async (req, res) => {
  try {
    const appointment = await prisma.appointment.findUnique({
      where: { id: String(req.params.id) },
      include: appointmentInclude,
    });
    if (!appointment) return res.status(404).json({ error: 'Appointment not found' });
    res.json(appointment);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to fetch appointment' });
  }
});

const statusSchema = z.object({
  status: z.nativeEnum(AppointmentStatus),
  preferredDate: z.string().optional(),
  preferredTime: z.string().optional(),
});

router.patch('/:id/status', authenticate, authorizeStaff, validateBody(statusSchema), async (req, res) => {
  try {
    const { status, preferredDate, preferredTime } = req.body;
    const data: Record<string, unknown> = { status };

    if (status === 'RESCHEDULED') {
      if (!preferredDate || !preferredTime) {
        return res.status(400).json({ error: 'New date and time are required to reschedule' });
      }
      const newDate = new Date(preferredDate);
      newDate.setHours(0, 0, 0, 0);
      data.preferredDate = newDate;
      data.preferredTime = preferredTime;
    }

    const appointment = await prisma.appointment.update({
      where: { id: String(req.params.id) },
      data,
      include: appointmentInclude,
    });

    res.json(appointment);

    void prisma.activityLog.create({
      data: {
        userId: req.user!.userId,
        action: 'STATUS_UPDATE',
        entity: 'Appointment',
        entityId: appointment.id,
        details: `Appointment ${appointment.appointmentNumber} → ${status}`,
      },
    }).catch(console.error);

    if (status === 'ACCEPTED') {
      const dateStr = appointment.preferredDate.toISOString().slice(0, 10);
      void sendEmail(
        appointment.email,
        'Your Appointment is Confirmed - AutoRepair Pro',
        bookingApprovedEmail(appointment.fullName, dateStr, appointment.preferredTime, appointment.serviceName)
      );
    }

    return;
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to update appointment' });
  }
});

router.post('/:id/convert', authenticate, authorizeStaff, async (req, res) => {
  try {
    const appointment = await prisma.appointment.findUnique({
      where: { id: String(req.params.id) },
      include: { repairOrder: true, vehicle: true, customer: true },
    });

    if (!appointment) {
      return res.status(404).json({ error: 'Appointment not found' });
    }

    if (appointment.repairOrder) {
      return res.status(409).json({ error: 'Already converted to a repair order', repairOrder: appointment.repairOrder });
    }

    if (appointment.status === 'CANCELLED') {
      return res.status(400).json({ error: 'Cannot convert a cancelled appointment' });
    }

    let vehicleId = appointment.vehicleId;
    if (!vehicleId) {
      const vehicle = await findOrCreateVehicle(appointment.customerId, {
        make: appointment.vehicleMake,
        model: appointment.vehicleModel,
        year: appointment.vehicleYear,
        vin: appointment.vin || undefined,
        licensePlate: appointment.licensePlate || undefined,
      });
      vehicleId = vehicle.id;
    }

    const count = await prisma.repairOrder.count();
    const orderNumber = await nextNumber('RO', count);

    const order = await prisma.$transaction(async (tx) => {
      const repairOrder = await tx.repairOrder.create({
        data: {
          orderNumber,
          customerId: appointment.customerId,
          vehicleId: vehicleId!,
          serviceId: appointment.serviceId,
          appointmentId: appointment.id,
          status: appointment.status === 'ARRIVED' ? 'VEHICLE_ARRIVED' : 'PENDING',
          customerComplaint: appointment.serviceName,
          technicianNotes: appointment.notes,
          internalNotes: null,
        },
        include: {
          customer: true,
          vehicle: true,
          service: true,
          appointment: true,
        },
      });

      await tx.appointment.update({
        where: { id: appointment.id },
        data: { status: 'CONVERTED', vehicleId },
      });

      await tx.activityLog.create({
        data: {
          userId: req.user!.userId,
          action: 'CONVERTED',
          entity: 'Appointment',
          entityId: appointment.id,
          details: `Converted ${appointment.appointmentNumber} → ${orderNumber}`,
        },
      });

      return repairOrder;
    });

    res.status(201).json(order);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to convert appointment' });
  }
});

export default router;
