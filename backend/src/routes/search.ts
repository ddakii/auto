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
      return res.json({ customers: [], vehicles: [], repairOrders: [], appointments: [], invoices: [] });
    }

    const [customers, vehicles, repairOrders, appointments, invoices] = await Promise.all([
      prisma.customer.findMany({
        where: {
          OR: [
            { user: { firstName: contains(q) } },
            { user: { lastName: contains(q) } },
            { user: { email: contains(q) } },
            { user: { phone: contains(q) } },
          ],
        },
        take: 5,
        include: { user: { select: { firstName: true, lastName: true, email: true, phone: true } } },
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
        take: 5,
        include: { customer: { include: { user: { select: { firstName: true, lastName: true } } } } },
      }),
      prisma.repairOrder.findMany({
        where: {
          OR: [
            { orderNumber: contains(q) },
            { description: contains(q) },
          ],
        },
        take: 5,
        include: {
          customer: { include: { user: { select: { firstName: true, lastName: true } } } },
          vehicle: true,
        },
      }),
      prisma.appointment.findMany({
        where: {
          OR: [
            { guestName: contains(q) },
            { guestEmail: contains(q) },
            { serviceName: contains(q) },
          ],
        },
        take: 5,
      }),
      prisma.invoice.findMany({
        where: {
          OR: [
            { invoiceNumber: contains(q) },
            { customer: { user: { firstName: contains(q) } } },
            { customer: { user: { lastName: contains(q) } } },
          ],
        },
        take: 5,
        include: { customer: { include: { user: { select: { firstName: true, lastName: true } } } } },
      }),
    ]);

    res.json({ customers, vehicles, repairOrders, appointments, invoices });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Search failed' });
  }
});

export default router;
