import { Router } from 'express';
import { z } from 'zod';
import prisma from '../lib/prisma';
import { contains } from '../lib/db';
import { validateBody, getPagination, paginatedResponse } from '../middleware/validate';
import { authenticate, authorizeStaff } from '../middleware/auth';

const router = Router();

const vehicleSchema = z.object({
  customerId: z.string().uuid(),
  make: z.string().min(1),
  model: z.string().min(1),
  year: z.coerce.number().int().min(1900).max(2030),
  vin: z.string().optional(),
  licensePlate: z.string().optional(),
  mileage: z.coerce.number().int().optional(),
  color: z.string().optional(),
  engine: z.string().optional(),
  transmission: z.string().optional(),
});

router.get('/', authenticate, authorizeStaff, async (req, res) => {
  try {
    const { page, limit, skip } = getPagination(req.query as { page?: string; limit?: string });
    const search = req.query.search as string | undefined;
    const customerId = req.query.customerId as string | undefined;

    const where: Record<string, unknown> = {};
    if (customerId) where.customerId = customerId;
    if (search) {
      where.OR = [
        { make: contains(search) },
        { model: contains(search) },
        { vin: contains(search) },
        { licensePlate: contains(search) },
      ];
    }

    const [vehicles, total] = await Promise.all([
      prisma.vehicle.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: { customer: true },
      }),
      prisma.vehicle.count({ where }),
    ]);

    res.json(paginatedResponse(vehicles, total, page, limit));
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to fetch vehicles' });
  }
});

router.get('/:id', authenticate, authorizeStaff, async (req, res) => {
  try {
    const vehicle = await prisma.vehicle.findUnique({
      where: { id: String(req.params.id) },
      include: {
        customer: true,
        repairOrders: { orderBy: { createdAt: 'desc' }, take: 10, include: { service: true } },
      },
    });

    if (!vehicle) {
      return res.status(404).json({ error: 'Vehicle not found' });
    }

    res.json(vehicle);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to fetch vehicle' });
  }
});

router.post('/', authenticate, authorizeStaff, validateBody(vehicleSchema), async (req, res) => {
  try {
    const vehicle = await prisma.vehicle.create({ data: req.body, include: { customer: true } });
    res.status(201).json(vehicle);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to create vehicle' });
  }
});

router.put('/:id', authenticate, authorizeStaff, validateBody(vehicleSchema.partial().omit({ customerId: true })), async (req, res) => {
  try {
    const vehicle = await prisma.vehicle.update({
      where: { id: String(req.params.id) },
      data: req.body,
      include: { customer: true },
    });
    res.json(vehicle);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to update vehicle' });
  }
});

router.delete('/:id', authenticate, authorizeStaff, async (req, res) => {
  try {
    await prisma.vehicle.delete({ where: { id: String(req.params.id) } });
    res.json({ message: 'Vehicle deleted' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to delete vehicle' });
  }
});

export default router;
