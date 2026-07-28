import { Router } from 'express';
import prisma from '../lib/prisma';
import { contains } from '../lib/db';
import { authenticate, authorizeStaff } from '../middleware/auth';

const router = Router();

router.use(authenticate, authorizeStaff);

router.get('/', async (req, res) => {
  try {
    const q = (req.query.q as string)?.trim();
    if (!q || q.length < 2) {
      return res.json({
        customers: [],
        vehicles: [],
        repairOrders: [],
        appointments: [],
        quotes: [],
        invoices: [],
      });
    }

    const [customers, vehicles, repairOrders, appointments, quotes, invoices] = await Promise.all([
      prisma.customer.findMany({
        where: {
          OR: [
            { firstName: contains(q) },
            { lastName: contains(q) },
            { email: contains(q) },
            { phone: contains(q) },
          ],
        },
        take: 8,
      }),
      prisma.vehicle.findMany({
        where: {
          OR: [
            { make: contains(q) },
            { model: contains(q) },
            { vin: contains(q) },
            { licensePlate: contains(q) },
          ],
        },
        take: 8,
        include: { customer: true },
      }),
      prisma.repairOrder.findMany({
        where: {
          OR: [
            { customerComplaint: contains(q) },
            { technicianNotes: contains(q) },
            { orderNumber: contains(q) },
          ],
        },
        take: 8,
        include: { customer: true, vehicle: true },
      }),
      prisma.appointment.findMany({
        where: {
          OR: [
            { appointmentNumber: contains(q) },
            { fullName: contains(q) },
            { email: contains(q) },
            { phone: contains(q) },
            { serviceName: contains(q) },
            { vehicleMake: contains(q) },
            { vehicleModel: contains(q) },
          ],
        },
        take: 8,
      }),
      prisma.quoteRequest.findMany({
        where: {
          OR: [
            { quoteNumber: contains(q) },
            { name: contains(q) },
            { email: contains(q) },
            { phone: contains(q) },
            { vehicleMake: contains(q) },
            { vehicleModel: contains(q) },
            { serviceNeeded: contains(q) },
          ],
        },
        take: 8,
      }),
      prisma.invoice.findMany({
        where: {
          OR: [
            { invoiceNumber: contains(q) },
            { customer: { firstName: contains(q) } },
            { customer: { lastName: contains(q) } },
          ],
        },
        take: 8,
        include: { customer: true },
      }),
    ]);

    res.json({ customers, vehicles, repairOrders, appointments, quotes, invoices });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Search failed' });
  }
});

export default router;
