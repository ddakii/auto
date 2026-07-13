import { Router } from 'express';
import { z } from 'zod';
import { RepairStatus } from '@prisma/client';
import prisma from '../lib/prisma';
import { asStringArray, contains, toJsonArray } from '../lib/db';
import { validateBody, getPagination, paginatedResponse } from '../middleware/validate';
import { authenticate, authorizeStaff } from '../middleware/auth';
import { upload, getUploadUrl } from '../middleware/upload';
import { sendEmail, repairCompletedEmail } from '../lib/email';

const router = Router();

const repairSchema = z.object({
  customerId: z.string().uuid(),
  vehicleId: z.string().uuid(),
  serviceId: z.string().uuid().optional(),
  technicianId: z.string().uuid().optional(),
  status: z.nativeEnum(RepairStatus).optional(),
  description: z.string().optional(),
  laborHours: z.coerce.number().optional(),
  laborRate: z.coerce.number().optional(),
  estimatedCost: z.coerce.number().optional(),
  finalCost: z.coerce.number().optional(),
  notes: z.string().optional(),
  parts: z.array(z.object({
    partId: z.string().uuid(),
    quantity: z.coerce.number().int().min(1),
    unitPrice: z.coerce.number(),
  })).optional(),
});

router.get('/', authenticate, authorizeStaff, async (req, res) => {
  try {
    const { page, limit, skip } = getPagination(req.query as { page?: string; limit?: string });
    const status = req.query.status as string | undefined;
    const search = req.query.search as string | undefined;

    const where: Record<string, unknown> = {};
    if (status) where.status = status;
    if (search) {
      where.OR = [
        { orderNumber: contains(search) },
        { customer: { user: { firstName: contains(search) } } },
        { customer: { user: { lastName: contains(search) } } },
      ];
    }

    const [orders, total] = await Promise.all([
      prisma.repairOrder.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          customer: { include: { user: { select: { firstName: true, lastName: true, email: true } } } },
          vehicle: true,
          service: true,
          technician: { include: { user: { select: { firstName: true, lastName: true } } } },
          parts: { include: { part: true } },
        },
      }),
      prisma.repairOrder.count({ where }),
    ]);

    res.json(paginatedResponse(orders, total, page, limit));
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to fetch repair orders' });
  }
});

router.get('/my', authenticate, async (req, res) => {
  try {
    const customer = await prisma.customer.findUnique({ where: { userId: req.user!.userId } });
    if (!customer) {
      return res.json({ data: [], pagination: { total: 0, page: 1, limit: 20, totalPages: 0 } });
    }

    const { page, limit, skip } = getPagination(req.query as { page?: string; limit?: string });

    const [orders, total] = await Promise.all([
      prisma.repairOrder.findMany({
        where: { customerId: customer.id },
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: { vehicle: true, service: true, parts: { include: { part: true } } },
      }),
      prisma.repairOrder.count({ where: { customerId: customer.id } }),
    ]);

    res.json(paginatedResponse(orders, total, page, limit));
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to fetch repair orders' });
  }
});

router.get('/:id', authenticate, async (req, res) => {
  try {
    const order = await prisma.repairOrder.findUnique({
      where: { id: String(req.params.id) },
      include: {
        customer: { include: { user: { select: { firstName: true, lastName: true, email: true, phone: true } } } },
        vehicle: true,
        service: true,
        technician: { include: { user: { select: { firstName: true, lastName: true } } } },
        parts: { include: { part: true } },
        invoice: true,
      },
    });

    if (!order) {
      return res.status(404).json({ error: 'Repair order not found' });
    }

    res.json(order);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to fetch repair order' });
  }
});

router.post('/', authenticate, authorizeStaff, validateBody(repairSchema), async (req, res) => {
  try {
    const { parts, ...data } = req.body;

    const count = await prisma.repairOrder.count();
    const orderNumber = `RO-${String(10001 + count)}`;

    const order = await prisma.repairOrder.create({
      data: {
        ...data,
        orderNumber,
        parts: parts?.length
          ? { create: parts.map((p: { partId: string; quantity: number; unitPrice: number }) => ({
              partId: p.partId,
              quantity: p.quantity,
              unitPrice: p.unitPrice,
            })) }
          : undefined,
      },
      include: {
        customer: { include: { user: true } },
        vehicle: true,
        service: true,
        parts: { include: { part: true } },
      },
    });

    res.status(201).json(order);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to create repair order' });
  }
});

router.put('/:id', authenticate, authorizeStaff, upload.array('photos', 5), async (req, res) => {
  try {
    const existing = await prisma.repairOrder.findUnique({
      where: { id: String(req.params.id) },
      include: { customer: { include: { user: true } } },
    });

    if (!existing) {
      return res.status(404).json({ error: 'Repair order not found' });
    }

    const newPhotos = (req.files as Express.Multer.File[] | undefined)?.map(f => getUploadUrl(f.filename)) || [];
    const existingPhotos = asStringArray(existing.photos);
    const photos = newPhotos.length > 0 ? toJsonArray([...existingPhotos, ...newPhotos]) : existing.photos;

    const { status, description, laborHours, laborRate, estimatedCost, finalCost, notes, technicianId } = req.body;

    const updateData: Record<string, unknown> = {
      status,
      description,
      laborHours: laborHours ? parseFloat(laborHours) : undefined,
      laborRate: laborRate ? parseFloat(laborRate) : undefined,
      estimatedCost: estimatedCost ? parseFloat(estimatedCost) : undefined,
      finalCost: finalCost ? parseFloat(finalCost) : undefined,
      notes,
      technicianId,
      photos,
    };

    if (status === 'IN_PROGRESS' && !existing.startedAt) {
      updateData.startedAt = new Date();
    }
    if (status === 'COMPLETED' && !existing.completedAt) {
      updateData.completedAt = new Date();
    }

    const order = await prisma.repairOrder.update({
      where: { id: String(req.params.id) },
      data: updateData,
      include: {
        customer: { include: { user: true } },
        vehicle: true,
        service: true,
        parts: { include: { part: true } },
      },
    });

    if (status === 'COMPLETED' && existing.status !== 'COMPLETED') {
      await sendEmail(
        existing.customer.user.email,
        'Repair Completed - Ready for Pickup',
        repairCompletedEmail(`${existing.customer.user.firstName}`, existing.orderNumber)
      );
    }

    res.json(order);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to update repair order' });
  }
});

export default router;
