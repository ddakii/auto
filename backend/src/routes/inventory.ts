import { Router } from 'express';
import { z } from 'zod';
import prisma from '../lib/prisma';
import { contains } from '../lib/db';
import { validateBody, getPagination, paginatedResponse } from '../middleware/validate';
import { authenticate, authorizeStaff } from '../middleware/auth';

const router = Router();

router.use(authenticate, authorizeStaff);

const partSchema = z.object({
  name: z.string().min(1),
  sku: z.string().min(1),
  supplier: z.string().optional(),
  purchasePrice: z.coerce.number().min(0),
  sellingPrice: z.coerce.number().min(0),
  stock: z.coerce.number().int().min(0),
  minimumStock: z.coerce.number().int().min(0),
  description: z.string().optional(),
});

router.get('/', async (req, res) => {
  try {
    const { page, limit, skip } = getPagination(req.query as { page?: string; limit?: string });
    const search = req.query.search as string | undefined;
    const lowStock = req.query.lowStock === 'true';

    const where: Record<string, unknown> = {};
    if (search) {
      where.OR = [
        { name: contains(search) },
        { sku: contains(search) },
        { supplier: contains(search) },
      ];
    }

    let parts = await prisma.part.findMany({
      where,
      skip: lowStock ? 0 : skip,
      take: lowStock ? undefined : limit,
      orderBy: { name: 'asc' },
    });

    if (lowStock) {
      parts = parts.filter(p => p.stock <= p.minimumStock);
      const total = parts.length;
      parts = parts.slice(skip, skip + limit);
      return res.json(paginatedResponse(parts, total, page, limit));
    }

    const total = await prisma.part.count({ where });
    res.json(paginatedResponse(parts, total, page, limit));
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to fetch inventory' });
  }
});

router.get('/alerts', async (_req, res) => {
  try {
    const parts = await prisma.part.findMany({ orderBy: { stock: 'asc' } });
    const lowStock = parts.filter(p => p.stock <= p.minimumStock);
    res.json(lowStock);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to fetch alerts' });
  }
});

router.post('/', validateBody(partSchema), async (req, res) => {
  try {
    const part = await prisma.part.create({ data: req.body });
    res.status(201).json(part);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to create part' });
  }
});

router.put('/:id', validateBody(partSchema.partial()), async (req, res) => {
  try {
    const part = await prisma.part.update({
      where: { id: String(req.params.id) },
      data: req.body,
    });
    res.json(part);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to update part' });
  }
});

router.delete('/:id', async (req, res) => {
  try {
    await prisma.part.delete({ where: { id: String(req.params.id) } });
    res.json({ message: 'Part deleted' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to delete part' });
  }
});

export default router;
