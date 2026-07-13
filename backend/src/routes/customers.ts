import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { Role } from '@prisma/client';
import prisma from '../lib/prisma';
import { contains } from '../lib/db';
import { validateBody, getPagination, paginatedResponse } from '../middleware/validate';
import { authenticate, authorizeStaff } from '../middleware/auth';

const router = Router();

router.use(authenticate, authorizeStaff);

const customerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8).optional(),
  firstName: z.string().min(1),
  lastName: z.string().min(1),
  phone: z.string().optional(),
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
            { user: { firstName: contains(search) } },
            { user: { lastName: contains(search) } },
            { user: { email: contains(search) } },
            { user: { phone: contains(search) } },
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
          user: { select: { id: true, email: true, firstName: true, lastName: true, phone: true, isActive: true } },
          _count: { select: { vehicles: true, repairOrders: true } },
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
        user: { select: { id: true, email: true, firstName: true, lastName: true, phone: true } },
        vehicles: true,
        repairOrders: {
          orderBy: { createdAt: 'desc' },
          take: 10,
          include: { vehicle: true, service: true },
        },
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
    const { email, password, firstName, lastName, phone, address, city, state, zipCode, notes } = req.body;

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return res.status(409).json({ error: 'Email already exists' });
    }

    const hashedPassword = await bcrypt.hash(password || 'TempPass123!', 12);

    const customer = await prisma.customer.create({
      data: {
        address,
        city,
        state,
        zipCode,
        notes,
        user: {
          create: { email, password: hashedPassword, firstName, lastName, phone, role: Role.CUSTOMER },
        },
      },
      include: {
        user: { select: { id: true, email: true, firstName: true, lastName: true, phone: true } },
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
    const customer = await prisma.customer.findUnique({
      where: { id: String(req.params.id) },
      include: { user: true },
    });

    if (!customer) {
      return res.status(404).json({ error: 'Customer not found' });
    }

    const { firstName, lastName, phone, address, city, state, zipCode, notes, email } = req.body;

    await prisma.user.update({
      where: { id: customer.userId },
      data: { firstName, lastName, phone, email },
    });

    const updated = await prisma.customer.update({
      where: { id: String(req.params.id) },
      data: { address, city, state, zipCode, notes },
      include: {
        user: { select: { id: true, email: true, firstName: true, lastName: true, phone: true } },
      },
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

    await prisma.user.delete({ where: { id: customer.userId } });
    res.json({ message: 'Customer deleted' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to delete customer' });
  }
});

export default router;
