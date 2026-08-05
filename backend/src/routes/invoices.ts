import { Router } from 'express';
import { z } from 'zod';
import { PaymentMethod } from '@prisma/client';
import prisma from '../lib/prisma';
import { nextNumber } from '../lib/customers';
import { validateBody, getPagination, paginatedResponse } from '../middleware/validate';
import { authenticate, authorizeStaff } from '../middleware/auth';
import { sendEmail } from '../lib/email';
import {
  brand,
  createPdf,
  drawInfoCard,
  drawPdfFooter,
  drawPdfHeader,
  money,
  shortDate,
} from '../lib/documents';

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

    const doc = createPdf(res, `${invoice.invoiceNumber}.pdf`, { bufferPages: true });
    const left = doc.page.margins.left;
    const right = doc.page.width - doc.page.margins.right;
    const contentW = right - left;

    drawPdfHeader(doc, {
      title: 'Invoice',
      subtitle: `#${invoice.invoiceNumber}`,
      badge: invoice.status.replace(/_/g, ' '),
    });

    const cardY = doc.y;
    const cardH = 96;
    const cardW = (contentW - 12) / 2;

    const customerLines = [
      `${invoice.customer.firstName} ${invoice.customer.lastName}`,
      invoice.customer.email,
      invoice.customer.phone,
    ];
    if (invoice.customer.address) {
      customerLines.push(
        `${invoice.customer.address}${invoice.customer.city ? `, ${invoice.customer.city}` : ''}${invoice.customer.state ? ` ${invoice.customer.state}` : ''}${invoice.customer.zipCode ? ` ${invoice.customer.zipCode}` : ''}`
      );
    }
    drawInfoCard(doc, left, cardY, cardW, cardH, 'Bill to', customerLines);

    const metaLines = [
      `Issued ${shortDate(invoice.createdAt)}`,
      `Due ${invoice.dueDate ? shortDate(invoice.dueDate) : 'Upon receipt'}`,
    ];
    if (invoice.repairOrder) metaLines.push(`RO ${invoice.repairOrder.orderNumber}`);
    if (invoice.vehicle) {
      metaLines.push(`${invoice.vehicle.year} ${invoice.vehicle.make} ${invoice.vehicle.model}`);
      if (invoice.vehicle.licensePlate) metaLines.push(`Plate ${invoice.vehicle.licensePlate}`);
      if (invoice.vehicle.vin) metaLines.push(`VIN ${invoice.vehicle.vin}`);
    }
    drawInfoCard(doc, left + cardW + 12, cardY, cardW, cardH, 'Details', metaLines);
    doc.y = cardY + cardH + 20;

    const labor = invoice.items.filter(i => i.type === 'LABOR');
    const parts = invoice.items.filter(i => i.type === 'PART');
    const fees = invoice.items.filter(i => i.type === 'FEE');

    const drawSection = (title: string, rows: typeof invoice.items, qtyLabel: string) => {
      if (!rows.length) return;
      if (doc.y > 680) doc.addPage();

      doc.fillColor(brand.ink).font('Helvetica-Bold').fontSize(11).text(title, left, doc.y);
      doc.moveDown(0.35);

      const top = doc.y;
      doc.roundedRect(left, top, contentW, 22, 4).fill(brand.headerBg);
      doc.fillColor(brand.white).font('Helvetica-Bold').fontSize(8)
        .text('Description', left + 10, top + 7, { width: 250 })
        .text(qtyLabel, left + 270, top + 7, { width: 55, align: 'right' })
        .text('Rate', left + 340, top + 7, { width: 70, align: 'right' })
        .text('Amount', left + 420, top + 7, { width: contentW - 430, align: 'right' });

      let y = top + 26;
      rows.forEach((item, idx) => {
        if (y > 700) {
          doc.addPage();
          y = doc.page.margins.top;
        }
        if (idx % 2 === 1) {
          doc.rect(left, y - 2, contentW, 20).fill(brand.zebra);
        }
        doc.fillColor(brand.ink).font('Helvetica').fontSize(9)
          .text(item.description, left + 10, y, { width: 250, ellipsis: true })
          .text(String(item.quantity), left + 270, y, { width: 55, align: 'right' })
          .text(money(item.unitPrice), left + 340, y, { width: 70, align: 'right' })
          .text(money(item.total), left + 420, y, { width: contentW - 430, align: 'right' });
        y += 20;
      });
      doc.y = y + 10;
    };

    drawSection('Labor', labor, 'Hours');
    drawSection('Parts', parts, 'Qty');
    drawSection('Fees', fees, 'Qty');

    // Totals card
    if (doc.y > 620) doc.addPage();
    const boxW = 230;
    const boxX = right - boxW;
    const boxY = doc.y;
    const lines: { label: string; value: string; bold?: boolean; accent?: boolean }[] = [
      { label: 'Labor', value: money(invoice.laborTotal) },
      { label: 'Parts', value: money(invoice.partsTotal) },
      { label: 'Fees', value: money(invoice.feesTotal) },
      { label: 'Subtotal', value: money(invoice.subtotal) },
    ];
    if (invoice.discountTotal > 0) {
      lines.push({ label: 'Discount', value: `-${money(invoice.discountTotal)}` });
    }
    lines.push(
      { label: `Tax (${(invoice.taxRate * 100).toFixed(1)}%)`, value: money(invoice.taxAmount) },
      { label: 'Grand total', value: money(invoice.total), bold: true, accent: true },
      { label: 'Amount paid', value: money(invoice.amountPaid) },
      { label: 'Balance due', value: money(invoice.balanceDue), bold: true },
    );

    const boxH = 24 + lines.length * 18 + 12;
    doc.roundedRect(boxX, boxY, boxW, boxH, 8).fill(brand.soft);
    doc.roundedRect(boxX, boxY, boxW, 6, 3).fill(brand.accent);

    let ty = boxY + 18;
    for (const line of lines) {
      doc.fillColor(line.accent ? brand.accent : brand.slate)
        .font(line.bold ? 'Helvetica-Bold' : 'Helvetica')
        .fontSize(line.accent ? 11 : 9)
        .text(line.label, boxX + 14, ty, { width: 100 })
        .text(line.value, boxX + 110, ty, { width: boxW - 124, align: 'right' });
      ty += 18;
    }

    doc.y = Math.max(doc.y, boxY + boxH) + 24;
    doc.fillColor(brand.muted).font('Helvetica').fontSize(9)
      .text(invoice.terms || 'Payment is due upon receipt. Thank you for your business.', left, doc.y, {
        width: contentW,
      });
    doc.moveDown();
    doc.fillColor(brand.ink).font('Helvetica-Bold').fontSize(10)
      .text('Thank you for choosing AutoRepair Pro.', left, doc.y);

    drawPdfFooter(doc);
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
