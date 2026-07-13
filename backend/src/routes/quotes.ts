import { Router } from 'express';
import { z } from 'zod';
import { ContactMethod } from '@prisma/client';
import prisma from '../lib/prisma';
import { contains, toJsonArray } from '../lib/db';
import { validateBody, getPagination, paginatedResponse } from '../middleware/validate';
import { authenticate, authorizeStaff } from '../middleware/auth';
import { upload, getUploadUrl } from '../middleware/upload';
import { sendEmail, quoteReadyEmail, quoteSubmittedEmail, newQuoteNotification } from '../lib/email';

const router = Router();

const quoteSchema = z.object({
  name: z.string().min(1),
  phone: z.string().min(1),
  email: z.string().email(),
  vehicleMake: z.string().min(1),
  vehicleModel: z.string().min(1),
  vehicleYear: z.coerce.number().int().min(1900).max(2030),
  vin: z.string().optional(),
  mileage: z.coerce.number().int().optional(),
  serviceNeeded: z.string().min(1),
  description: z.string().optional(),
  preferredContact: z.nativeEnum(ContactMethod).default(ContactMethod.EMAIL),
});

router.post('/', upload.array('photos', 5), async (req, res) => {
  try {
    const parsed = quoteSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Validation failed', details: parsed.error.flatten().fieldErrors });
    }

    const photos = (req.files as Express.Multer.File[] | undefined)?.map(f => getUploadUrl(f.filename)) || [];

    let customerId: string | undefined;
    const authHeader = req.headers.authorization;
    if (authHeader?.startsWith('Bearer ')) {
      try {
        const { verifyToken } = await import('../lib/auth');
        const payload = verifyToken(authHeader.slice(7));
        const customer = await prisma.customer.findUnique({ where: { userId: payload.userId } });
        customerId = customer?.id;
      } catch {
        // guest quote
      }
    }

    const quote = await prisma.quoteRequest.create({
      data: { ...parsed.data, photos: toJsonArray(photos), customerId },
    });

    const vehicle = `${parsed.data.vehicleYear} ${parsed.data.vehicleMake} ${parsed.data.vehicleModel}`;

    await sendEmail(
      parsed.data.email,
      'We Received Your Quote Request - AutoRepair Pro',
      quoteSubmittedEmail(parsed.data.name, parsed.data.serviceNeeded, vehicle, parsed.data.email)
    );

    await sendEmail(
      process.env.ADMIN_EMAIL || process.env.SMTP_USER || 'admin@autorepair.com',
      'New Quote Request',
      newQuoteNotification(
        parsed.data.name,
        parsed.data.email,
        parsed.data.phone,
        parsed.data.serviceNeeded,
        vehicle
      )
    );

    res.status(201).json(quote);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to submit quote request' });
  }
});

router.get('/', authenticate, authorizeStaff, async (req, res) => {
  try {
    const { page, limit, skip } = getPagination(req.query as { page?: string; limit?: string });
    const status = req.query.status as string | undefined;
    const where = status ? { status: status as never } : {};

    const [quotes, total] = await Promise.all([
      prisma.quoteRequest.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: { customer: { include: { user: { select: { firstName: true, lastName: true } } } } },
      }),
      prisma.quoteRequest.count({ where }),
    ]);

    res.json(paginatedResponse(quotes, total, page, limit));
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to fetch quotes' });
  }
});

router.get('/my', authenticate, async (req, res) => {
  try {
    const customer = await prisma.customer.findUnique({ where: { userId: req.user!.userId } });
    if (!customer) {
      return res.json({ data: [], pagination: { total: 0, page: 1, limit: 20, totalPages: 0 } });
    }

    const { page, limit, skip } = getPagination(req.query as { page?: string; limit?: string });

    const [quotes, total] = await Promise.all([
      prisma.quoteRequest.findMany({
        where: { customerId: customer.id },
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
      }),
      prisma.quoteRequest.count({ where: { customerId: customer.id } }),
    ]);

    res.json(paginatedResponse(quotes, total, page, limit));
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to fetch quotes' });
  }
});

router.patch('/:id', authenticate, authorizeStaff, async (req, res) => {
  try {
    const { status, quotedPrice, quotedNotes } = req.body;
    const quote = await prisma.quoteRequest.update({
      where: { id: String(req.params.id) },
      data: { status, quotedPrice, quotedNotes },
    });

    if (status === 'QUOTED' && quotedPrice) {
      await sendEmail(quote.email, 'Your Quote is Ready', quoteReadyEmail(quote.name, quotedPrice));
    }

    res.json(quote);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to update quote' });
  }
});

export default router;
