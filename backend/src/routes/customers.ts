import { Router } from 'express';
import { z } from 'zod';
import prisma from '../lib/prisma';
import { contains } from '../lib/db';
import { validateBody, getPagination, paginatedResponse } from '../middleware/validate';
import { authenticate, authorizeStaff } from '../middleware/auth';

const router = Router();

router.use(authenticate, authorizeStaff);

const customerSchema = z.object({
  firstName: z.string().min(1),
  lastName: z.string().min(1),
  email: z.string().email(),
  phone: z.string().min(1),
  address: z.string().optional(),
  city: z.string().optional(),
  state: z.string().optional(),
  zipCode: z.string().optional(),
  notes: z.string().optional(),
});

router.get('/', async (req, res) => {
  try {
    const { page, limit, skip } = getPagination(req.query as { page?: string; limit?: string });
    const search = req.query.search as string | undefined;

    const where = search
      ? {
          OR: [
            { firstName: contains(search) },
            { lastName: contains(search) },
            { email: contains(search) },
            { phone: contains(search) },
            { vehicles: { some: { make: contains(search) } } },
            { vehicles: { some: { model: contains(search) } } },
            { vehicles: { some: { vin: contains(search) } } },
            { vehicles: { some: { licensePlate: contains(search) } } },
          ],
        }
      : {};

    const [customers, total] = await Promise.all([
      prisma.customer.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          _count: { select: { vehicles: true, repairOrders: true, appointments: true, quoteRequests: true } },
        },
      }),
      prisma.customer.count({ where }),
    ]);

    res.json(paginatedResponse(customers, total, page, limit));
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to fetch customers' });
  }
});

router.get('/:id', async (req, res) => {
  try {
    const customer = await prisma.customer.findUnique({
      where: { id: String(req.params.id) },
      include: {
        repairOrders: {
          orderBy: { createdAt: 'desc' },
          take: 20,
          include: { vehicle: true, invoice: true },
        },
        invoices: {
          orderBy: { createdAt: 'desc' },
          take: 20,
          include: { payments: true, vehicle: true },
        },
        appointments: { orderBy: { createdAt: 'desc' }, take: 20 },
        quoteRequests: { orderBy: { createdAt: 'desc' }, take: 20 },
        vehicles: true,
      },
    });

    if (!customer) {
      return res.status(404).json({ error: 'Customer not found' });
    }

    res.json(customer);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to fetch customer' });
  }
});

router.post('/', validateBody(customerSchema), async (req, res) => {
  try {
    const data = req.body;
    const existing = await prisma.customer.findFirst({
      where: {
        OR: [{ email: data.email.toLowerCase() }, { phone: data.phone }],
      },
    });

    if (existing) {
      return res.status(409).json({ error: 'Customer with this email or phone already exists', customer: existing });
    }

    const customer = await prisma.customer.create({
      data: {
        ...data,
        email: data.email.toLowerCase(),
      },
    });

    res.status(201).json(customer);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to create customer' });
  }
});

router.put('/:id', validateBody(customerSchema.partial()), async (req, res) => {
  try {
    const customer = await prisma.customer.findUnique({ where: { id: String(req.params.id) } });
    if (!customer) {
      return res.status(404).json({ error: 'Customer not found' });
    }

    const data = { ...req.body };
    if (data.email) data.email = data.email.toLowerCase();

    const updated = await prisma.customer.update({
      where: { id: String(req.params.id) },
      data,
    });

    res.json(updated);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to update customer' });
  }
});

router.delete('/:id', async (req, res) => {
  try {
    const customer = await prisma.customer.findUnique({ where: { id: String(req.params.id) } });
    if (!customer) {
      return res.status(404).json({ error: 'Customer not found' });
    }

    await prisma.customer.delete({ where: { id: customer.id } });
    res.json({ message: 'Customer deleted' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to delete customer' });
  }
});

export default router;
