import { Router } from 'express';
import { z } from 'zod';
import { ContactMethod, QuoteStatus } from '@prisma/client';
import prisma from '../lib/prisma';
import { findOrCreateCustomer, findOrCreateVehicle, nextNumber } from '../lib/customers';
import { toJsonArray } from '../lib/db';
import { getPagination, paginatedResponse } from '../middleware/validate';
import { authenticate, authorizeStaff } from '../middleware/auth';
import { upload, getUploadUrl } from '../middleware/upload';
import { sendEmail, quoteSubmittedEmail, newQuoteNotification } from '../lib/email';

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
  serviceNeeded: z.string().optional(),
  description: z.string().min(1, 'Problem description is required'),
  notes: z.string().optional(),
  preferredContact: z.nativeEnum(ContactMethod).default(ContactMethod.EMAIL),
});

const quoteInclude = {
  customer: true,
  vehicle: true,
  service: true,
  repairOrder: { select: { id: true, orderNumber: true, status: true } },
} as const;

async function convertQuoteToRepairOrder(quoteId: string, userId: string, overrides?: { quotedPrice?: number; quotedNotes?: string }) {
  const quote = await prisma.quoteRequest.findUnique({
    where: { id: quoteId },
    include: { repairOrder: true },
  });

  if (!quote) throw Object.assign(new Error('Quote not found'), { status: 404 });
  if (quote.repairOrder) {
    throw Object.assign(new Error('Already converted to a repair order'), {
      status: 409,
      repairOrder: quote.repairOrder,
    });
  }
  if (quote.status === 'REJECTED' || quote.status === 'EXPIRED') {
    throw Object.assign(new Error('Cannot convert a rejected or expired quote'), { status: 400 });
  }

  let vehicleId = quote.vehicleId;
  if (!vehicleId) {
    const vehicle = await findOrCreateVehicle(quote.customerId, {
      make: quote.vehicleMake,
      model: quote.vehicleModel,
      year: quote.vehicleYear,
      vin: quote.vin || undefined,
      mileage: quote.mileage || undefined,
    });
    vehicleId = vehicle.id;
  }

  const estimatedCost = overrides?.quotedPrice ?? quote.quotedPrice ?? undefined;
  const quotedNotes = overrides?.quotedNotes ?? quote.quotedNotes;
  const photos = Array.isArray(quote.photos) ? (quote.photos as string[]) : [];
  const count = await prisma.repairOrder.count();
  const orderNumber = await nextNumber('RO', count);

  return prisma.$transaction(async (tx) => {
    const repairOrder = await tx.repairOrder.create({
      data: {
        orderNumber,
        customerId: quote.customerId,
        vehicleId: vehicleId!,
        serviceId: quote.serviceId,
        quoteRequestId: quote.id,
        status: 'PENDING',
        customerComplaint: quote.description,
        technicianNotes: quote.serviceNeeded,
        internalNotes: [quote.notes, quotedNotes].filter(Boolean).join('\n') || null,
        beforePhotos: toJsonArray(photos),
        laborItems: estimatedCost
          ? {
              create: [{
                description: quote.serviceNeeded || 'Quoted service',
                hours: 1,
                rate: estimatedCost,
                total: estimatedCost,
                sortOrder: 0,
              }],
            }
          : undefined,
        laborTotal: estimatedCost || 0,
        grandTotal: estimatedCost || 0,
      },
      include: {
        customer: true,
        vehicle: true,
        service: true,
        quoteRequest: true,
        laborItems: true,
        partItems: true,
      },
    });

    await tx.quoteRequest.update({
      where: { id: quote.id },
      data: {
        status: 'CONVERTED',
        vehicleId,
        quotedPrice: estimatedCost,
        quotedNotes,
      },
    });

    await tx.activityLog.create({
      data: {
        userId,
        action: 'CONVERTED',
        entity: 'QuoteRequest',
        entityId: quote.id,
        details: `Converted ${quote.quoteNumber} → ${orderNumber}`,
      },
    });

    return repairOrder;
  });
}

router.post('/', upload.array('photos', 10), async (req, res) => {
  try {
    const parsed = quoteSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Validation failed', details: parsed.error.flatten().fieldErrors });
    }

    const photos = (req.files as Express.Multer.File[] | undefined)?.map(f => getUploadUrl(f.filename)) || [];
    const data = parsed.data;
    const serviceNeeded = data.serviceNeeded || 'General Inquiry';

    const customer = await findOrCreateCustomer({
      fullName: data.name,
      email: data.email,
      phone: data.phone,
      notes: data.notes,
    });

    const vehicle = await findOrCreateVehicle(customer.id, {
      make: data.vehicleMake,
      model: data.vehicleModel,
      year: data.vehicleYear,
      vin: data.vin,
      mileage: data.mileage,
    });

    const service = await prisma.service.findFirst({ where: { name: serviceNeeded } });
    const count = await prisma.quoteRequest.count();
    const quoteNumber = await nextNumber('QT', count);

    const quote = await prisma.quoteRequest.create({
      data: {
        quoteNumber,
        customerId: customer.id,
        vehicleId: vehicle.id,
        serviceId: service?.id,
        name: data.name,
        phone: data.phone,
        email: data.email,
        vehicleMake: data.vehicleMake,
        vehicleModel: data.vehicleModel,
        vehicleYear: data.vehicleYear,
        vin: data.vin,
        mileage: data.mileage,
        serviceNeeded,
        description: data.description,
        notes: data.notes,
        photos: toJsonArray(photos),
        preferredContact: data.preferredContact,
      },
      include: quoteInclude,
    });

    await prisma.activityLog.create({
      data: {
        action: 'CREATED',
        entity: 'QuoteRequest',
        entityId: quote.id,
        details: `Quote ${quoteNumber} submitted by ${data.name}`,
      },
    });

    const vehicleLabel = `${data.vehicleYear} ${data.vehicleMake} ${data.vehicleModel}`;

    await sendEmail(
      data.email,
      'We Received Your Quote Request - AutoRepair Pro',
      quoteSubmittedEmail(data.name, serviceNeeded, vehicleLabel, data.email)
    );

    await sendEmail(
      process.env.ADMIN_EMAIL || process.env.SMTP_USER || 'admin@autorepair.com',
      'New Quote Request',
      newQuoteNotification(data.name, data.email, data.phone, serviceNeeded, vehicleLabel)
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
    const search = req.query.search as string | undefined;

    const where: Record<string, unknown> = {};
    if (status) where.status = status;
    if (search) {
      where.OR = [
        { quoteNumber: { contains: search } },
        { name: { contains: search } },
        { email: { contains: search } },
        { phone: { contains: search } },
        { vehicleMake: { contains: search } },
        { vehicleModel: { contains: search } },
        { serviceNeeded: { contains: search } },
      ];
    }

    const [quotes, total] = await Promise.all([
      prisma.quoteRequest.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: quoteInclude,
      }),
      prisma.quoteRequest.count({ where }),
    ]);

    res.json(paginatedResponse(quotes, total, page, limit));
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to fetch quotes' });
  }
});

router.get('/:id', authenticate, authorizeStaff, async (req, res) => {
  try {
    const quote = await prisma.quoteRequest.findUnique({
      where: { id: String(req.params.id) },
      include: quoteInclude,
    });
    if (!quote) return res.status(404).json({ error: 'Quote not found' });
    res.json(quote);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to fetch quote' });
  }
});

const updateSchema = z.object({
  status: z.nativeEnum(QuoteStatus).optional(),
  quotedPrice: z.coerce.number().optional(),
  quotedNotes: z.string().optional(),
});

router.patch('/:id', authenticate, authorizeStaff, async (req, res) => {
  try {
    const parsed = updateSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Validation failed', details: parsed.error.flatten().fieldErrors });
    }

    const quote = await prisma.quoteRequest.update({
      where: { id: String(req.params.id) },
      data: parsed.data,
      include: quoteInclude,
    });

    await prisma.activityLog.create({
      data: {
        userId: req.user!.userId,
        action: 'UPDATED',
        entity: 'QuoteRequest',
        entityId: quote.id,
        details: `Quote ${quote.quoteNumber} updated${parsed.data.status ? ` → ${parsed.data.status}` : ''}`,
      },
    });

    res.json(quote);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to update quote' });
  }
});

router.post('/:id/convert', authenticate, authorizeStaff, async (req, res) => {
  try {
    const order = await convertQuoteToRepairOrder(String(req.params.id), req.user!.userId, {
      quotedPrice: req.body.quotedPrice !== undefined ? Number(req.body.quotedPrice) : undefined,
      quotedNotes: req.body.quotedNotes,
    });
    res.status(201).json(order);
  } catch (error: unknown) {
    const err = error as { status?: number; message?: string; repairOrder?: unknown };
    console.error(error);
    if (err.status) {
      return res.status(err.status).json({ error: err.message, repairOrder: err.repairOrder });
    }
    res.status(500).json({ error: 'Failed to convert quote' });
  }
});

router.post('/:id/approve', authenticate, authorizeStaff, async (req, res) => {
  try {
    const order = await convertQuoteToRepairOrder(String(req.params.id), req.user!.userId, {
      quotedPrice: req.body.quotedPrice !== undefined ? Number(req.body.quotedPrice) : undefined,
      quotedNotes: req.body.quotedNotes,
    });
    res.status(201).json(order);
  } catch (error: unknown) {
    const err = error as { status?: number; message?: string; repairOrder?: unknown };
    console.error(error);
    if (err.status) {
      return res.status(err.status).json({ error: err.message, repairOrder: err.repairOrder });
    }
    res.status(500).json({ error: 'Failed to approve quote' });
  }
});

export default router;
