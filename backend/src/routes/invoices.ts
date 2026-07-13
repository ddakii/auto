import { Router } from 'express';
import PDFDocument from 'pdfkit';
import { z } from 'zod';
import prisma from '../lib/prisma';
import { validateBody, getPagination, paginatedResponse } from '../middleware/validate';
import { authenticate, authorizeStaff } from '../middleware/auth';

const router = Router();

const invoiceSchema = z.object({
  customerId: z.string().uuid(),
  vehicleId: z.string().uuid().optional(),
  repairOrderId: z.string().uuid().optional(),
  taxRate: z.coerce.number().min(0).max(1).optional(),
  discount: z.coerce.number().min(0).optional(),
  notes: z.string().optional(),
  items: z.array(z.object({
    partId: z.string().uuid().optional(),
    description: z.string(),
    quantity: z.coerce.number().int().min(1),
    unitPrice: z.coerce.number(),
  })).min(1),
});

router.get('/', authenticate, authorizeStaff, async (req, res) => {
  try {
    const { page, limit, skip } = getPagination(req.query as { page?: string; limit?: string });
    const status = req.query.status as string | undefined;

    const where = status ? { status: status as never } : {};

    const [invoices, total] = await Promise.all([
      prisma.invoice.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          customer: { include: { user: { select: { firstName: true, lastName: true, email: true } } } },
          vehicle: true,
          items: true,
        },
      }),
      prisma.invoice.count({ where }),
    ]);

    res.json(paginatedResponse(invoices, total, page, limit));
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to fetch invoices' });
  }
});

router.get('/my', authenticate, async (req, res) => {
  try {
    const customer = await prisma.customer.findUnique({ where: { userId: req.user!.userId } });
    if (!customer) {
      return res.json({ data: [], pagination: { total: 0, page: 1, limit: 20, totalPages: 0 } });
    }

    const { page, limit, skip } = getPagination(req.query as { page?: string; limit?: string });

    const [invoices, total] = await Promise.all([
      prisma.invoice.findMany({
        where: { customerId: customer.id },
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: { vehicle: true, items: true },
      }),
      prisma.invoice.count({ where: { customerId: customer.id } }),
    ]);

    res.json(paginatedResponse(invoices, total, page, limit));
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to fetch invoices' });
  }
});

router.get('/:id/pdf', authenticate, async (req, res) => {
  try {
    const invoice = await prisma.invoice.findUnique({
      where: { id: String(req.params.id) },
      include: {
        customer: { include: { user: true } },
        vehicle: true,
        items: { include: { part: true } },
        repairOrder: true,
      },
    });

    if (!invoice) {
      return res.status(404).json({ error: 'Invoice not found' });
    }

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${invoice.invoiceNumber}.pdf"`);

    const doc = new PDFDocument({ margin: 50 });
    doc.pipe(res);

    doc.fontSize(24).fillColor('#DC2626').text('AUTOMOTIVE', { align: 'center' });
    doc.fontSize(10).fillColor('#666').text('Premium Auto Repair Services', { align: 'center' });
    doc.moveDown();

    doc.fontSize(20).fillColor('#000').text('INVOICE', { align: 'right' });
    doc.fontSize(10).text(`#${invoice.invoiceNumber}`, { align: 'right' });
    doc.text(`Date: ${invoice.createdAt.toLocaleDateString()}`, { align: 'right' });
    doc.text(`Status: ${invoice.status}`, { align: 'right' });
    doc.moveDown();

    doc.fontSize(12).fillColor('#000').text('Bill To:');
    doc.fontSize(10).text(`${invoice.customer.user.firstName} ${invoice.customer.user.lastName}`);
    doc.text(invoice.customer.user.email);
    if (invoice.customer.user.phone) doc.text(invoice.customer.user.phone);
    if (invoice.customer.address) {
      doc.text(`${invoice.customer.address}, ${invoice.customer.city || ''} ${invoice.customer.state || ''} ${invoice.customer.zipCode || ''}`);
    }
    doc.moveDown();

    if (invoice.vehicle) {
      doc.fontSize(12).text('Vehicle:');
      doc.fontSize(10).text(`${invoice.vehicle.year} ${invoice.vehicle.make} ${invoice.vehicle.model}`);
      if (invoice.vehicle.vin) doc.text(`VIN: ${invoice.vehicle.vin}`);
      doc.moveDown();
    }

    const tableTop = doc.y + 10;
    doc.fontSize(10).fillColor('#fff');
    doc.rect(50, tableTop, 495, 20).fill('#1F2937');
    doc.fillColor('#fff').text('Description', 60, tableTop + 5);
    doc.text('Qty', 350, tableTop + 5);
    doc.text('Price', 400, tableTop + 5);
    doc.text('Total', 480, tableTop + 5);

    let y = tableTop + 25;
    doc.fillColor('#000');
    for (const item of invoice.items) {
      doc.text(item.description, 60, y, { width: 280 });
      doc.text(String(item.quantity), 350, y);
      doc.text(`$${item.unitPrice.toFixed(2)}`, 400, y);
      doc.text(`$${item.total.toFixed(2)}`, 480, y);
      y += 20;
    }

    y += 20;
    doc.text(`Subtotal: $${invoice.subtotal.toFixed(2)}`, 400, y, { align: 'right' });
    y += 15;
    doc.text(`Tax (${(invoice.taxRate * 100).toFixed(0)}%): $${invoice.taxAmount.toFixed(2)}`, 400, y, { align: 'right' });
    if (invoice.discount > 0) {
      y += 15;
      doc.text(`Discount: -$${invoice.discount.toFixed(2)}`, 400, y, { align: 'right' });
    }
    y += 20;
    doc.fontSize(14).fillColor('#DC2626').text(`Total: $${invoice.total.toFixed(2)}`, 400, y, { align: 'right' });

    doc.end();
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to generate PDF' });
  }
});

router.get('/:id', authenticate, async (req, res) => {
  try {
    const invoice = await prisma.invoice.findUnique({
      where: { id: String(req.params.id) },
      include: {
        customer: { include: { user: { select: { firstName: true, lastName: true, email: true, phone: true } } } },
        vehicle: true,
        items: { include: { part: true } },
        payments: true,
        repairOrder: true,
      },
    });

    if (!invoice) {
      return res.status(404).json({ error: 'Invoice not found' });
    }

    res.json(invoice);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to fetch invoice' });
  }
});

router.post('/', authenticate, authorizeStaff, validateBody(invoiceSchema), async (req, res) => {
  try {
    const { items, taxRate = 0.08, discount = 0, ...data } = req.body;

    const subtotal = items.reduce(
      (sum: number, item: { quantity: number; unitPrice: number }) => sum + item.quantity * item.unitPrice,
      0
    );
    const taxAmount = subtotal * taxRate;
    const total = subtotal + taxAmount - discount;

    const count = await prisma.invoice.count();
    const invoiceNumber = `INV-${String(20001 + count)}`;

    const invoice = await prisma.invoice.create({
      data: {
        ...data,
        invoiceNumber,
        subtotal,
        taxRate,
        taxAmount,
        discount,
        total,
        dueDate: new Date(Date.now() + 30 * 86400000),
        items: {
          create: items.map((item: { partId?: string; description: string; quantity: number; unitPrice: number }) => ({
            partId: item.partId,
            description: item.description,
            quantity: item.quantity,
            unitPrice: item.unitPrice,
            total: item.quantity * item.unitPrice,
          })),
        },
      },
      include: { items: true, customer: { include: { user: true } }, vehicle: true },
    });

    res.status(201).json(invoice);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to create invoice' });
  }
});

router.patch('/:id/status', authenticate, authorizeStaff, async (req, res) => {
  try {
    const { status } = req.body;
    const data: Record<string, unknown> = { status };
    if (status === 'PAID') data.paidAt = new Date();

    const invoice = await prisma.invoice.update({
      where: { id: String(req.params.id) },
      data,
    });

    res.json(invoice);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to update invoice' });
  }
});

export default router;
