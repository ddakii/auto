import { Router } from 'express';
import { z } from 'zod';
import { RepairStatus } from '@prisma/client';
import prisma from '../lib/prisma';
import { asStringArray, contains, toJsonArray } from '../lib/db';
import { nextNumber } from '../lib/customers';
import { calculateRepairTotals } from '../lib/totals';
import { getPagination, paginatedResponse } from '../middleware/validate';
import { authenticate, authorizeStaff } from '../middleware/auth';
import { upload, getUploadUrl } from '../middleware/upload';
import { sendEmail, repairCompletedEmail } from '../lib/email';

const router = Router();

const laborItemSchema = z.object({
  id: z.string().optional(),
  description: z.string().min(1),
  hours: z.coerce.number().min(0),
  rate: z.coerce.number().min(0),
});

const partItemSchema = z.object({
  id: z.string().optional(),
  name: z.string().min(1),
  quantity: z.coerce.number().min(0),
  unitPrice: z.coerce.number().min(0),
});

const repairInclude = {
  customer: true,
  vehicle: true,
  service: true,
  appointment: { select: { id: true, appointmentNumber: true } },
  quoteRequest: { select: { id: true, quoteNumber: true } },
  laborItems: { orderBy: { sortOrder: 'asc' as const } },
  partItems: { orderBy: { sortOrder: 'asc' as const } },
  invoice: {
    select: {
      id: true,
      invoiceNumber: true,
      status: true,
      total: true,
      amountPaid: true,
      balanceDue: true,
    },
  },
};

function parseJsonArray(value: unknown): unknown[] {
  if (Array.isArray(value)) return value;
  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
}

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
        { customerComplaint: contains(search) },
        { customer: { firstName: contains(search) } },
        { customer: { lastName: contains(search) } },
        { customer: { email: contains(search) } },
        { customer: { phone: contains(search) } },
        { vehicle: { make: contains(search) } },
        { vehicle: { model: contains(search) } },
        { vehicle: { vin: contains(search) } },
        { vehicle: { licensePlate: contains(search) } },
      ];
    }

    const [orders, total] = await Promise.all([
      prisma.repairOrder.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          customer: true,
          vehicle: true,
          invoice: { select: { id: true, invoiceNumber: true, status: true } },
          appointment: { select: { id: true, appointmentNumber: true } },
          quoteRequest: { select: { id: true, quoteNumber: true } },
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

router.get('/:id', authenticate, authorizeStaff, async (req, res) => {
  try {
    const order = await prisma.repairOrder.findUnique({
      where: { id: String(req.params.id) },
      include: repairInclude,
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

router.put('/:id', authenticate, authorizeStaff, upload.fields([
  { name: 'beforePhotos', maxCount: 10 },
  { name: 'afterPhotos', maxCount: 10 },
  { name: 'documents', maxCount: 10 },
]), async (req, res) => {
  try {
    const existing = await prisma.repairOrder.findUnique({
      where: { id: String(req.params.id) },
      include: { customer: true, laborItems: true, partItems: true },
    });

    if (!existing) {
      return res.status(404).json({ error: 'Repair order not found' });
    }

    const files = req.files as { [field: string]: Express.Multer.File[] } | undefined;
    const newBefore = (files?.beforePhotos || []).map(f => getUploadUrl(f.filename));
    const newAfter = (files?.afterPhotos || []).map(f => getUploadUrl(f.filename));
    const newDocs = (files?.documents || []).map(f => getUploadUrl(f.filename));

    const beforePhotos = newBefore.length
      ? toJsonArray([...asStringArray(existing.beforePhotos), ...newBefore])
      : existing.beforePhotos;
    const afterPhotos = newAfter.length
      ? toJsonArray([...asStringArray(existing.afterPhotos), ...newAfter])
      : existing.afterPhotos;
    const documents = newDocs.length
      ? toJsonArray([...asStringArray(existing.documents), ...newDocs])
      : existing.documents;

    const body = req.body;
    let laborItems = existing.laborItems.map(i => ({
      description: i.description,
      hours: i.hours,
      rate: i.rate,
    }));
    let partItems = existing.partItems.map(i => ({
      name: i.name,
      quantity: i.quantity,
      unitPrice: i.unitPrice,
    }));

    if (body.laborItems !== undefined) {
      const parsed = parseJsonArray(body.laborItems);
      const validated = z.array(laborItemSchema).safeParse(parsed);
      if (!validated.success) {
        return res.status(400).json({ error: 'Invalid labor items', details: validated.error.flatten() });
      }
      laborItems = validated.data;
    }

    if (body.partItems !== undefined) {
      const parsed = parseJsonArray(body.partItems);
      const validated = z.array(partItemSchema).safeParse(parsed);
      if (!validated.success) {
        return res.status(400).json({ error: 'Invalid part items', details: validated.error.flatten() });
      }
      partItems = validated.data;
    }

    const shopSupplies = body.shopSupplies !== undefined ? Number(body.shopSupplies) : existing.shopSupplies;
    const diagnosticFee = body.diagnosticFee !== undefined ? Number(body.diagnosticFee) : existing.diagnosticFee;
    const environmentalFee = body.environmentalFee !== undefined ? Number(body.environmentalFee) : existing.environmentalFee;
    const otherCharges = body.otherCharges !== undefined ? Number(body.otherCharges) : existing.otherCharges;
    const discountAmount = body.discountAmount !== undefined ? Number(body.discountAmount) : existing.discountAmount;
    const discountPercent = body.discountPercent !== undefined ? Number(body.discountPercent) : existing.discountPercent;
    const taxRate = body.taxRate !== undefined ? Number(body.taxRate) : existing.taxRate;

    const totals = calculateRepairTotals({
      laborItems,
      partItems,
      shopSupplies,
      diagnosticFee,
      environmentalFee,
      otherCharges,
      discountAmount,
      discountPercent,
      taxRate,
    });

    const status = body.status as RepairStatus | undefined;
    const updateData: Record<string, unknown> = {
      beforePhotos,
      afterPhotos,
      documents,
      shopSupplies,
      diagnosticFee,
      environmentalFee,
      otherCharges,
      discountAmount,
      discountPercent,
      taxRate,
      laborTotal: totals.laborTotal,
      partsTotal: totals.partsTotal,
      feesTotal: totals.feesTotal,
      discountTotal: totals.discountTotal,
      taxAmount: totals.taxAmount,
      grandTotal: totals.grandTotal,
    };

    if (body.customerComplaint !== undefined) updateData.customerComplaint = body.customerComplaint;
    if (body.technicianNotes !== undefined) updateData.technicianNotes = body.technicianNotes;
    if (body.internalNotes !== undefined) updateData.internalNotes = body.internalNotes;
    if (body.mileage !== undefined) {
      await prisma.vehicle.update({
        where: { id: existing.vehicleId },
        data: { mileage: Number(body.mileage) || null },
      });
    }
    if (status !== undefined) updateData.status = status;

    if (status === 'IN_PROGRESS' && !existing.startedAt) {
      updateData.startedAt = new Date();
    }
    if ((status === 'COMPLETED' || status === 'DELIVERED') && !existing.completedAt) {
      updateData.completedAt = new Date();
    }

    const order = await prisma.$transaction(async (tx) => {
      await tx.repairLaborItem.deleteMany({ where: { repairOrderId: existing.id } });
      await tx.repairPartItem.deleteMany({ where: { repairOrderId: existing.id } });

      return tx.repairOrder.update({
        where: { id: existing.id },
        data: {
          ...updateData,
          laborItems: {
            create: totals.laborItems.map((item, index) => ({
              description: item.description,
              hours: item.hours,
              rate: item.rate,
              total: item.total,
              sortOrder: index,
            })),
          },
          partItems: {
            create: totals.partItems.map((item, index) => ({
              name: item.name,
              quantity: item.quantity,
              unitPrice: item.unitPrice,
              total: item.total,
              sortOrder: index,
            })),
          },
        },
        include: repairInclude,
      });
    });

    if (status && status !== existing.status) {
      void prisma.activityLog.create({
        data: {
          userId: req.user!.userId,
          action: 'STATUS_UPDATE',
          entity: 'RepairOrder',
          entityId: order.id,
          details: `${order.orderNumber}: ${existing.status} → ${status}`,
        },
      });
    }

    if (status === 'COMPLETED' && existing.status !== 'COMPLETED') {
      void sendEmail(
        existing.customer.email,
        'Repair Completed - Ready for Pickup',
        repairCompletedEmail(existing.customer.firstName, existing.orderNumber)
      );
    }

    res.json(order);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to update repair order' });
  }
});

router.post('/:id/generate-invoice', authenticate, authorizeStaff, async (req, res) => {
  try {
    const order = await prisma.repairOrder.findUnique({
      where: { id: String(req.params.id) },
      include: {
        customer: true,
        vehicle: true,
        laborItems: true,
        partItems: true,
        invoice: true,
      },
    });

    if (!order) {
      return res.status(404).json({ error: 'Repair order not found' });
    }

    if (order.invoice) {
      return res.status(409).json({ error: 'Invoice already exists', invoice: order.invoice });
    }

    if (order.status !== 'COMPLETED' && order.status !== 'DELIVERED') {
      return res.status(400).json({ error: 'Repair order must be Completed before generating an invoice' });
    }

    const count = await prisma.invoice.count();
    const invoiceNumber = await nextNumber('INV', count);

    const items: Array<{ type: 'LABOR' | 'PART' | 'FEE'; description: string; quantity: number; unitPrice: number; total: number }> = [];

    for (const labor of order.laborItems) {
      items.push({
        type: 'LABOR',
        description: labor.description,
        quantity: labor.hours,
        unitPrice: labor.rate,
        total: labor.total,
      });
    }

    for (const part of order.partItems) {
      items.push({
        type: 'PART',
        description: part.name,
        quantity: part.quantity,
        unitPrice: part.unitPrice,
        total: part.total,
      });
    }

    if (order.shopSupplies > 0) {
      items.push({ type: 'FEE', description: 'Shop Supplies', quantity: 1, unitPrice: order.shopSupplies, total: order.shopSupplies });
    }
    if (order.diagnosticFee > 0) {
      items.push({ type: 'FEE', description: 'Diagnostic Fee', quantity: 1, unitPrice: order.diagnosticFee, total: order.diagnosticFee });
    }
    if (order.environmentalFee > 0) {
      items.push({ type: 'FEE', description: 'Environmental Fee', quantity: 1, unitPrice: order.environmentalFee, total: order.environmentalFee });
    }
    if (order.otherCharges > 0) {
      items.push({ type: 'FEE', description: 'Other Charges', quantity: 1, unitPrice: order.otherCharges, total: order.otherCharges });
    }

    const subtotal = order.laborTotal + order.partsTotal + order.feesTotal;
    const notes = [order.customerComplaint, order.technicianNotes, order.internalNotes].filter(Boolean).join('\n\n');

    const invoice = await prisma.$transaction(async (tx) => {
      const created = await tx.invoice.create({
        data: {
          invoiceNumber,
          customerId: order.customerId,
          vehicleId: order.vehicleId,
          repairOrderId: order.id,
          status: 'UNPAID',
          laborTotal: order.laborTotal,
          partsTotal: order.partsTotal,
          feesTotal: order.feesTotal,
          subtotal,
          discountTotal: order.discountTotal,
          taxRate: order.taxRate,
          taxAmount: order.taxAmount,
          total: order.grandTotal,
          amountPaid: 0,
          balanceDue: order.grandTotal,
          notes,
          dueDate: new Date(Date.now() + 30 * 86400000),
          items: {
            create: items,
          },
        },
        include: {
          customer: true,
          vehicle: true,
          items: true,
          payments: true,
          repairOrder: { select: { id: true, orderNumber: true } },
        },
      });

      await tx.activityLog.create({
        data: {
          userId: req.user!.userId,
          action: 'INVOICE_GENERATED',
          entity: 'Invoice',
          entityId: created.id,
          details: `Generated ${invoiceNumber} from ${order.orderNumber}`,
        },
      });

      return created;
    });

    res.status(201).json(invoice);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to generate invoice' });
  }
});

export default router;
