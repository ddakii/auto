import { Router } from 'express';
import prisma from '../lib/prisma';
import { authenticate, authorize } from '../middleware/auth';
import { Role } from '@prisma/client';
import {
  brand,
  createPdf,
  drawPdfFooter,
  drawPdfHeader,
  drawPdfTable,
  drawStatPills,
  money,
  shortDate,
  writeStyledExcel,
} from '../lib/documents';

const router = Router();

router.use(authenticate, authorize(Role.ADMIN, Role.MANAGER));

router.get('/revenue', async (req, res) => {
  try {
    const format = req.query.format as string;
    const startDate = req.query.startDate
      ? new Date(req.query.startDate as string)
      : new Date(new Date().getFullYear(), 0, 1);
    const endDate = req.query.endDate ? new Date(req.query.endDate as string) : new Date();

    const invoices = await prisma.invoice.findMany({
      where: { status: 'PAID', paidAt: { gte: startDate, lte: endDate } },
      include: { customer: true },
      orderBy: { paidAt: 'desc' },
    });

    const total = invoices.reduce((sum, inv) => sum + inv.total, 0);
    const avg = invoices.length ? total / invoices.length : 0;
    const rangeLabel = `${shortDate(startDate)} – ${shortDate(endDate)}`;

    if (format === 'excel') {
      await writeStyledExcel(res, 'revenue-report.xlsx', {
        sheetName: 'Revenue',
        title: 'Revenue Report',
        subtitle: `${brand.name} · Paid invoices · ${rangeLabel}`,
        columns: [
          { header: 'Invoice #', key: 'invoiceNumber', width: 16 },
          { header: 'Customer', key: 'customer', width: 26 },
          { header: 'Paid Date', key: 'date', width: 14 },
          { header: 'Subtotal', key: 'subtotal', width: 12, money: true },
          { header: 'Tax', key: 'tax', width: 12, money: true },
          { header: 'Total', key: 'total', width: 12, money: true },
        ],
        rows: invoices.map(inv => ({
          invoiceNumber: inv.invoiceNumber,
          customer: `${inv.customer.firstName} ${inv.customer.lastName}`,
          date: shortDate(inv.paidAt),
          subtotal: inv.subtotal,
          tax: inv.taxAmount,
          total: inv.total,
        })),
        totals: {
          invoiceNumber: 'TOTAL',
          customer: `${invoices.length} invoices`,
          total,
        },
      });
      return;
    }

    if (format === 'pdf') {
      const doc = createPdf(res, 'revenue-report.pdf', { bufferPages: true });
      drawPdfHeader(doc, {
        title: 'Revenue Report',
        subtitle: rangeLabel,
        badge: 'Paid invoices',
      });

      drawStatPills(doc, [
        { label: 'Invoices', value: String(invoices.length) },
        { label: 'Average ticket', value: money(avg) },
        { label: 'Total revenue', value: money(total), emphasize: true },
      ]);

      drawPdfTable(
        doc,
        [
          { key: 'invoice', label: 'Invoice', width: 90 },
          { key: 'customer', label: 'Customer', width: 160 },
          { key: 'date', label: 'Paid', width: 90 },
          { key: 'subtotal', label: 'Subtotal', width: 75, align: 'right' },
          { key: 'tax', label: 'Tax', width: 65, align: 'right' },
          { key: 'total', label: 'Total', width: 75, align: 'right' },
        ],
        invoices.map(inv => ({
          invoice: inv.invoiceNumber,
          customer: `${inv.customer.firstName} ${inv.customer.lastName}`,
          date: shortDate(inv.paidAt),
          subtotal: money(inv.subtotal),
          tax: money(inv.taxAmount),
          total: money(inv.total),
        }))
      );

      if (!invoices.length) {
        doc.fillColor(brand.muted).font('Helvetica').fontSize(11)
          .text('No paid invoices in this period.', { align: 'center' });
      }

      drawPdfFooter(doc);
      doc.end();
      return;
    }

    res.json({ invoices, total, count: invoices.length });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to generate revenue report' });
  }
});

router.get('/repairs', async (req, res) => {
  try {
    const format = req.query.format as string;

    const orders = await prisma.repairOrder.findMany({
      include: {
        customer: true,
        vehicle: true,
        service: true,
      },
      orderBy: { createdAt: 'desc' },
    });

    const open = orders.filter(o => !['COMPLETED', 'DELIVERED', 'CANCELLED'].includes(o.status)).length;
    const completed = orders.filter(o => ['COMPLETED', 'DELIVERED'].includes(o.status)).length;
    const value = orders.reduce((sum, o) => sum + (o.grandTotal || 0), 0);

    if (format === 'excel') {
      await writeStyledExcel(res, 'repairs-report.xlsx', {
        sheetName: 'Repairs',
        title: 'Repairs Report',
        subtitle: `${brand.name} · All repair orders · ${orders.length} total`,
        columns: [
          { header: 'Order #', key: 'orderNumber', width: 14 },
          { header: 'Customer', key: 'customer', width: 24 },
          { header: 'Vehicle', key: 'vehicle', width: 26 },
          { header: 'Status', key: 'status', width: 14 },
          { header: 'Service', key: 'service', width: 22 },
          { header: 'Total', key: 'total', width: 12, money: true },
          { header: 'Created', key: 'created', width: 14 },
        ],
        rows: orders.map(o => ({
          orderNumber: o.orderNumber,
          customer: `${o.customer.firstName} ${o.customer.lastName}`,
          vehicle: `${o.vehicle.year} ${o.vehicle.make} ${o.vehicle.model}`,
          status: o.status.replace(/_/g, ' '),
          service: o.service?.name || '—',
          total: o.grandTotal,
          created: shortDate(o.createdAt),
        })),
        totals: {
          orderNumber: 'TOTAL',
          customer: `${orders.length} orders`,
          total: value,
        },
      });
      return;
    }

    if (format === 'pdf') {
      const doc = createPdf(res, 'repairs-report.pdf', { bufferPages: true });
      drawPdfHeader(doc, {
        title: 'Repairs Report',
        subtitle: `Generated ${shortDate(new Date())}`,
        badge: `${orders.length} orders`,
      });

      drawStatPills(doc, [
        { label: 'Open / active', value: String(open) },
        { label: 'Completed', value: String(completed) },
        { label: 'Pipeline value', value: money(value), emphasize: true },
      ]);

      drawPdfTable(
        doc,
        [
          { key: 'order', label: 'Order', width: 80 },
          { key: 'customer', label: 'Customer', width: 120 },
          { key: 'vehicle', label: 'Vehicle', width: 130 },
          { key: 'status', label: 'Status', width: 80 },
          { key: 'service', label: 'Service', width: 90 },
          { key: 'total', label: 'Total', width: 55, align: 'right' },
        ],
        orders.map(o => ({
          order: o.orderNumber,
          customer: `${o.customer.firstName} ${o.customer.lastName}`,
          vehicle: `${o.vehicle.year} ${o.vehicle.make} ${o.vehicle.model}`,
          status: o.status.replace(/_/g, ' '),
          service: o.service?.name || '—',
          total: money(o.grandTotal),
        }))
      );

      if (!orders.length) {
        doc.fillColor(brand.muted).font('Helvetica').fontSize(11)
          .text('No repair orders yet.', { align: 'center' });
      }

      drawPdfFooter(doc);
      doc.end();
      return;
    }

    res.json(orders);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to generate repairs report' });
  }
});

router.get('/services', async (_req, res) => {
  try {
    const services = await prisma.service.findMany({ where: { isActive: true } });
    const repairCounts = await Promise.all(
      services.map(async s => ({
        service: s.name,
        count: await prisma.repairOrder.count({ where: { serviceId: s.id } }),
        revenue:
          (
            await prisma.repairOrder.aggregate({
              where: { serviceId: s.id, status: { in: ['COMPLETED', 'DELIVERED'] } },
              _sum: { grandTotal: true },
            })
          )._sum.grandTotal || 0,
      }))
    );

    repairCounts.sort((a, b) => b.count - a.count);
    res.json(repairCounts);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to generate services report' });
  }
});

router.get('/customers', async (req, res) => {
  try {
    const format = req.query.format as string;

    const customers = await prisma.customer.findMany({
      include: {
        _count: { select: { vehicles: true, repairOrders: true, invoices: true } },
        invoices: { where: { status: 'PAID' }, select: { total: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    const rows = customers.map(c => {
      const lifetime = c.invoices.reduce((sum, inv) => sum + inv.total, 0);
      return {
        name: `${c.firstName} ${c.lastName}`,
        email: c.email,
        phone: c.phone,
        location: [c.city, c.state].filter(Boolean).join(', ') || '—',
        vehicles: c._count.vehicles,
        repairs: c._count.repairOrders,
        invoices: c._count.invoices,
        lifetime,
        since: shortDate(c.createdAt),
      };
    });

    const totalLifetime = rows.reduce((sum, r) => sum + r.lifetime, 0);
    const totalVehicles = rows.reduce((sum, r) => sum + r.vehicles, 0);

    if (format === 'excel') {
      await writeStyledExcel(res, 'customers-report.xlsx', {
        sheetName: 'Customers',
        title: 'Customers Report',
        subtitle: `${brand.name} · Customer list with activity · ${customers.length} customers`,
        columns: [
          { header: 'Customer', key: 'name', width: 24 },
          { header: 'Email', key: 'email', width: 28 },
          { header: 'Phone', key: 'phone', width: 16 },
          { header: 'Location', key: 'location', width: 18 },
          { header: 'Vehicles', key: 'vehicles', width: 10 },
          { header: 'Repairs', key: 'repairs', width: 10 },
          { header: 'Invoices', key: 'invoices', width: 10 },
          { header: 'Lifetime value', key: 'lifetime', width: 14, money: true },
          { header: 'Customer since', key: 'since', width: 14 },
        ],
        rows: rows.map(r => ({
          name: r.name,
          email: r.email,
          phone: r.phone,
          location: r.location,
          vehicles: r.vehicles,
          repairs: r.repairs,
          invoices: r.invoices,
          lifetime: r.lifetime,
          since: r.since,
        })),
        totals: {
          name: 'TOTAL',
          email: `${customers.length} customers`,
          vehicles: totalVehicles,
          lifetime: totalLifetime,
        },
      });
      return;
    }

    if (format === 'pdf') {
      const doc = createPdf(res, 'customers-report.pdf', { bufferPages: true });
      drawPdfHeader(doc, {
        title: 'Customers Report',
        subtitle: `Generated ${shortDate(new Date())}`,
        badge: `${customers.length} customers`,
      });

      drawStatPills(doc, [
        { label: 'Customers', value: String(customers.length) },
        { label: 'Vehicles on file', value: String(totalVehicles) },
        { label: 'Lifetime value', value: money(totalLifetime), emphasize: true },
      ]);

      drawPdfTable(
        doc,
        [
          { key: 'name', label: 'Customer', width: 110 },
          { key: 'contact', label: 'Contact', width: 150 },
          { key: 'location', label: 'Location', width: 80 },
          { key: 'vehicles', label: 'Veh', width: 40, align: 'center' },
          { key: 'repairs', label: 'Repairs', width: 50, align: 'center' },
          { key: 'invoices', label: 'Inv', width: 40, align: 'center' },
          { key: 'lifetime', label: 'LTV', width: 70, align: 'right' },
        ],
        rows.map(r => ({
          name: r.name,
          contact: `${r.email} · ${r.phone}`,
          location: r.location,
          vehicles: String(r.vehicles),
          repairs: String(r.repairs),
          invoices: String(r.invoices),
          lifetime: money(r.lifetime),
        }))
      );

      if (!customers.length) {
        doc.fillColor(brand.muted).font('Helvetica').fontSize(11)
          .text('No customers yet.', { align: 'center' });
      }

      drawPdfFooter(doc);
      doc.end();
      return;
    }

    res.json(customers);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to generate customers report' });
  }
});

export default router;
