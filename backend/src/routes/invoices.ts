import { Router } from 'express';
import PDFDocument from 'pdfkit';
import { z } from 'zod';
import { PaymentMethod } from '@prisma/client';
import prisma from '../lib/prisma';
import { nextNumber } from '../lib/customers';
import { validateBody, getPagination, paginatedResponse } from '../middleware/validate';
import { authenticate, authorizeStaff } from '../middleware/auth';
import { sendEmail } from '../lib/email';

const router = Router();

const paymentSchema = z.object({
  amount: z.coerce.number().positive(),
  method: z.nativeEnum(PaymentMethod).default(PaymentMethod.CASH),
  reference: z.string().optional(),
  notes: z.string().optional(),
  paidAt: z.string().optional(),
});

const invoiceInclude = {
  customer: true,
  vehicle: true,
  items: true,
  payments: { orderBy: { paidAt: 'desc' as const } },
  repairOrder: { select: { id: true, orderNumber: true, status: true } },
};

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

async function refreshPaymentStatus(invoiceId: string) {
  const invoice = await prisma.invoice.findUnique({
    where: { id: invoiceId },
    include: { payments: true },
  });
  if (!invoice) return null;

  const amountPaid = round2(invoice.payments.reduce((sum, p) => sum + p.amount, 0));
  const balanceDue = round2(Math.max(0, invoice.total - amountPaid));

  let status = invoice.status;
  if (invoice.status !== 'REFUNDED') {
    if (amountPaid <= 0) status = 'UNPAID';
    else if (balanceDue <= 0) status = 'PAID';
    else status = 'PARTIALLY_PAID';
  }

  return prisma.invoice.update({
    where: { id: invoiceId },
    data: {
      amountPaid,
      balanceDue,
      status,
      paidAt: status === 'PAID' ? (invoice.paidAt || new Date()) : null,
    },
    include: invoiceInclude,
  });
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
        { invoiceNumber: { contains: search } },
        { customer: { firstName: { contains: search } } },
        { customer: { lastName: { contains: search } } },
        { customer: { email: { contains: search } } },
        { customer: { phone: { contains: search } } },
        { vehicle: { make: { contains: search } } },
        { vehicle: { model: { contains: search } } },
        { repairOrder: { orderNumber: { contains: search } } },
      ];
    }

    const [invoices, total] = await Promise.all([
      prisma.invoice.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          customer: true,
          vehicle: true,
          repairOrder: { select: { id: true, orderNumber: true } },
          payments: true,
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

router.get('/:id', authenticate, authorizeStaff, async (req, res) => {
  try {
    const invoice = await prisma.invoice.findUnique({
      where: { id: String(req.params.id) },
      include: invoiceInclude,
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

router.get('/:id/pdf', authenticate, authorizeStaff, async (req, res) => {
  try {
    const invoice = await prisma.invoice.findUnique({
      where: { id: String(req.params.id) },
      include: invoiceInclude,
    });

    if (!invoice) {
      return res.status(404).json({ error: 'Invoice not found' });
    }

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${invoice.invoiceNumber}.pdf"`);

    const doc = new PDFDocument({ margin: 50 });
    doc.pipe(res);

    doc.fontSize(22).fillColor('#DC2626').text('AutoRepair Pro', { align: 'left' });
    doc.fontSize(10).fillColor('#666')
      .text('123 Auto Drive, Springfield, CA 90210')
      .text('(555) 123-4567 · info@autorepair.com');
    doc.moveDown();

    doc.fontSize(20).fillColor('#111').text('INVOICE', { align: 'right' });
    doc.fontSize(10)
      .text(`#${invoice.invoiceNumber}`, { align: 'right' })
      .text(`Date: ${invoice.createdAt.toLocaleDateString()}`, { align: 'right' })
      .text(`Due: ${invoice.dueDate ? invoice.dueDate.toLocaleDateString() : 'Upon receipt'}`, { align: 'right' })
      .text(`Status: ${invoice.status.replace(/_/g, ' ')}`, { align: 'right' });
    doc.moveDown();

    doc.fontSize(12).fillColor('#111').text('Bill To');
    doc.fontSize(10)
      .text(`${invoice.customer.firstName} ${invoice.customer.lastName}`)
      .text(invoice.customer.email)
      .text(invoice.customer.phone);
    if (invoice.customer.address) {
      doc.text(`${invoice.customer.address}, ${invoice.customer.city || ''} ${invoice.customer.state || ''} ${invoice.customer.zipCode || ''}`);
    }
    doc.moveDown();

    if (invoice.vehicle) {
      doc.fontSize(12).text('Vehicle');
      doc.fontSize(10).text(`${invoice.vehicle.year} ${invoice.vehicle.make} ${invoice.vehicle.model}`);
      if (invoice.vehicle.vin) doc.text(`VIN: ${invoice.vehicle.vin}`);
      if (invoice.vehicle.licensePlate) doc.text(`Plate: ${invoice.vehicle.licensePlate}`);
      if (invoice.vehicle.mileage) doc.text(`Mileage: ${invoice.vehicle.mileage.toLocaleString()}`);
      doc.moveDown();
    }

    if (invoice.repairOrder) {
      doc.fontSize(10).fillColor('#666').text(`Repair Order: ${invoice.repairOrder.orderNumber}`);
      doc.moveDown(0.5);
    }

    const labor = invoice.items.filter(i => i.type === 'LABOR');
    const parts = invoice.items.filter(i => i.type === 'PART');
    const fees = invoice.items.filter(i => i.type === 'FEE');

    const drawSection = (title: string, rows: typeof invoice.items, qtyLabel: string) => {
      if (!rows.length) return;
      doc.fontSize(12).fillColor('#111').text(title);
      doc.moveDown(0.3);
      const top = doc.y;
      doc.rect(50, top, 495, 18).fill('#1F2937');
      doc.fillColor('#fff').fontSize(9)
        .text('Description', 55, top + 4, { width: 250 })
        .text(qtyLabel, 310, top + 4, { width: 60 })
        .text('Rate', 380, top + 4, { width: 70 })
        .text('Total', 460, top + 4, { width: 70 });
      let y = top + 22;
      doc.fillColor('#111');
      for (const item of rows) {
        doc.text(item.description, 55, y, { width: 250 })
          .text(String(item.quantity), 310, y, { width: 60 })
          .text(`$${item.unitPrice.toFixed(2)}`, 380, y, { width: 70 })
          .text(`$${item.total.toFixed(2)}`, 460, y, { width: 70 });
        y += 18;
        if (y > 700) {
          doc.addPage();
          y = 50;
        }
      }
      doc.y = y + 8;
    };

    drawSection('Labor', labor, 'Hours');
    drawSection('Parts', parts, 'Qty');
    drawSection('Fees', fees, 'Qty');

    doc.moveDown();
    const summaryX = 350;
    doc.fontSize(10).fillColor('#111');
    doc.text(`Labor: $${invoice.laborTotal.toFixed(2)}`, summaryX, doc.y, { align: 'right' });
    doc.text(`Parts: $${invoice.partsTotal.toFixed(2)}`, summaryX, doc.y, { align: 'right' });
    doc.text(`Fees: $${invoice.feesTotal.toFixed(2)}`, summaryX, doc.y, { align: 'right' });
    doc.text(`Subtotal: $${invoice.subtotal.toFixed(2)}`, summaryX, doc.y, { align: 'right' });
    if (invoice.discountTotal > 0) {
      doc.text(`Discount: -$${invoice.discountTotal.toFixed(2)}`, summaryX, doc.y, { align: 'right' });
    }
    doc.text(`Tax (${(invoice.taxRate * 100).toFixed(1)}%): $${invoice.taxAmount.toFixed(2)}`, summaryX, doc.y, { align: 'right' });
    doc.moveDown(0.5);
    doc.fontSize(14).fillColor('#DC2626').text(`Grand Total: $${invoice.total.toFixed(2)}`, summaryX, doc.y, { align: 'right' });
    doc.fontSize(10).fillColor('#111')
      .text(`Amount Paid: $${invoice.amountPaid.toFixed(2)}`, summaryX, doc.y, { align: 'right' })
      .text(`Balance Due: $${invoice.balanceDue.toFixed(2)}`, summaryX, doc.y, { align: 'right' });

    doc.moveDown(2);
    doc.fontSize(10).fillColor('#666').text(invoice.terms || 'Payment is due upon receipt.');
    doc.moveDown();
    doc.fillColor('#111').text('Thank you for choosing AutoRepair Pro!');

    doc.end();
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to generate PDF' });
  }
});

router.post('/:id/payments', authenticate, authorizeStaff, validateBody(paymentSchema), async (req, res) => {
  try {
    const invoice = await prisma.invoice.findUnique({ where: { id: String(req.params.id) } });
    if (!invoice) {
      return res.status(404).json({ error: 'Invoice not found' });
    }

    await prisma.payment.create({
      data: {
        invoiceId: invoice.id,
        amount: req.body.amount,
        method: req.body.method,
        reference: req.body.reference,
        notes: req.body.notes,
        paidAt: req.body.paidAt ? new Date(req.body.paidAt) : new Date(),
      },
    });

    const updated = await refreshPaymentStatus(invoice.id);
    res.status(201).json(updated);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to record payment' });
  }
});

router.post('/:id/mark-paid', authenticate, authorizeStaff, async (req, res) => {
  try {
    const invoice = await prisma.invoice.findUnique({
      where: { id: String(req.params.id) },
      include: { payments: true },
    });
    if (!invoice) {
      return res.status(404).json({ error: 'Invoice not found' });
    }

    const paid = invoice.payments.reduce((sum, p) => sum + p.amount, 0);
    const remaining = round2(invoice.total - paid);
    if (remaining > 0) {
      await prisma.payment.create({
        data: {
          invoiceId: invoice.id,
          amount: remaining,
          method: (req.body.method as PaymentMethod) || PaymentMethod.CASH,
          notes: 'Marked paid in full',
          paidAt: new Date(),
        },
      });
    }

    const updated = await refreshPaymentStatus(invoice.id);
    res.json(updated);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to mark invoice paid' });
  }
});

router.post('/:id/duplicate', authenticate, authorizeStaff, async (req, res) => {
  try {
    const source = await prisma.invoice.findUnique({
      where: { id: String(req.params.id) },
      include: { items: true },
    });
    if (!source) {
      return res.status(404).json({ error: 'Invoice not found' });
    }

    const count = await prisma.invoice.count();
    const invoiceNumber = await nextNumber('INV', count);

    const duplicate = await prisma.invoice.create({
      data: {
        invoiceNumber,
        customerId: source.customerId,
        vehicleId: source.vehicleId,
        status: 'UNPAID',
        laborTotal: source.laborTotal,
        partsTotal: source.partsTotal,
        feesTotal: source.feesTotal,
        subtotal: source.subtotal,
        discountTotal: source.discountTotal,
        taxRate: source.taxRate,
        taxAmount: source.taxAmount,
        total: source.total,
        amountPaid: 0,
        balanceDue: source.total,
        notes: source.notes,
        terms: source.terms,
        dueDate: new Date(Date.now() + 30 * 86400000),
        items: {
          create: source.items.map(item => ({
            type: item.type,
            description: item.description,
            quantity: item.quantity,
            unitPrice: item.unitPrice,
            total: item.total,
          })),
        },
      },
      include: invoiceInclude,
    });

    res.status(201).json(duplicate);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to duplicate invoice' });
  }
});

router.post('/:id/email', authenticate, authorizeStaff, async (req, res) => {
  try {
    const invoice = await prisma.invoice.findUnique({
      where: { id: String(req.params.id) },
      include: { customer: true, vehicle: true },
    });
    if (!invoice) {
      return res.status(404).json({ error: 'Invoice not found' });
    }

    const vehicle = invoice.vehicle
      ? `${invoice.vehicle.year} ${invoice.vehicle.make} ${invoice.vehicle.model}`
      : 'N/A';

    void sendEmail(
      invoice.customer.email,
      `Invoice ${invoice.invoiceNumber} - AutoRepair Pro`,
      `
        <p>Hi ${invoice.customer.firstName},</p>
        <p>Please find your invoice details below:</p>
        <p><strong>Invoice:</strong> ${invoice.invoiceNumber}<br/>
        <strong>Vehicle:</strong> ${vehicle}<br/>
        <strong>Total:</strong> $${invoice.total.toFixed(2)}<br/>
        <strong>Balance Due:</strong> $${invoice.balanceDue.toFixed(2)}<br/>
        <strong>Status:</strong> ${invoice.status.replace(/_/g, ' ')}</p>
        <p>Thank you for your business!</p>
      `
    );

    res.json({ message: 'Invoice email queued' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to email invoice' });
  }
});

export default router;
