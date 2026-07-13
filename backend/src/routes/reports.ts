import { Router } from 'express';
import PDFDocument from 'pdfkit';
import ExcelJS from 'exceljs';
import prisma from '../lib/prisma';
import { authenticate, authorize } from '../middleware/auth';
import { Role } from '@prisma/client';

const router = Router();

router.use(authenticate, authorize(Role.ADMIN, Role.MANAGER));

router.get('/revenue', async (req, res) => {
  try {
    const format = req.query.format as string;
    const startDate = req.query.startDate ? new Date(req.query.startDate as string) : new Date(new Date().getFullYear(), 0, 1);
    const endDate = req.query.endDate ? new Date(req.query.endDate as string) : new Date();

    const invoices = await prisma.invoice.findMany({
      where: { status: 'PAID', paidAt: { gte: startDate, lte: endDate } },
      include: {
        customer: { include: { user: { select: { firstName: true, lastName: true } } } },
      },
      orderBy: { paidAt: 'desc' },
    });

    const total = invoices.reduce((sum, inv) => sum + inv.total, 0);

    if (format === 'excel') {
      const workbook = new ExcelJS.Workbook();
      const sheet = workbook.addWorksheet('Revenue Report');
      sheet.columns = [
        { header: 'Invoice #', key: 'invoiceNumber', width: 15 },
        { header: 'Customer', key: 'customer', width: 25 },
        { header: 'Date', key: 'date', width: 15 },
        { header: 'Subtotal', key: 'subtotal', width: 12 },
        { header: 'Tax', key: 'tax', width: 12 },
        { header: 'Total', key: 'total', width: 12 },
      ];

      for (const inv of invoices) {
        sheet.addRow({
          invoiceNumber: inv.invoiceNumber,
          customer: `${inv.customer.user.firstName} ${inv.customer.user.lastName}`,
          date: inv.paidAt?.toLocaleDateString(),
          subtotal: inv.subtotal,
          tax: inv.taxAmount,
          total: inv.total,
        });
      }

      sheet.addRow({});
      sheet.addRow({ invoiceNumber: 'TOTAL', total });

      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.setHeader('Content-Disposition', 'attachment; filename=revenue-report.xlsx');
      await workbook.xlsx.write(res);
      return;
    }

    if (format === 'pdf') {
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', 'attachment; filename=revenue-report.pdf');

      const doc = new PDFDocument({ margin: 50 });
      doc.pipe(res);

      doc.fontSize(20).text('Revenue Report', { align: 'center' });
      doc.fontSize(10).text(`${startDate.toLocaleDateString()} - ${endDate.toLocaleDateString()}`, { align: 'center' });
      doc.moveDown();

      for (const inv of invoices) {
        doc.fontSize(10).text(
          `${inv.invoiceNumber} | ${inv.customer.user.firstName} ${inv.customer.user.lastName} | $${inv.total.toFixed(2)}`
        );
      }

      doc.moveDown();
      doc.fontSize(14).text(`Total Revenue: $${total.toFixed(2)}`, { align: 'right' });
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
        customer: { include: { user: { select: { firstName: true, lastName: true } } } },
        vehicle: true,
        service: true,
        technician: { include: { user: { select: { firstName: true, lastName: true } } } },
      },
      orderBy: { createdAt: 'desc' },
    });

    if (format === 'excel') {
      const workbook = new ExcelJS.Workbook();
      const sheet = workbook.addWorksheet('Repairs Report');
      sheet.columns = [
        { header: 'Order #', key: 'orderNumber', width: 15 },
        { header: 'Customer', key: 'customer', width: 25 },
        { header: 'Vehicle', key: 'vehicle', width: 25 },
        { header: 'Status', key: 'status', width: 15 },
        { header: 'Service', key: 'service', width: 20 },
        { header: 'Est. Cost', key: 'estimatedCost', width: 12 },
        { header: 'Final Cost', key: 'finalCost', width: 12 },
      ];

      for (const o of orders) {
        sheet.addRow({
          orderNumber: o.orderNumber,
          customer: `${o.customer.user.firstName} ${o.customer.user.lastName}`,
          vehicle: `${o.vehicle.year} ${o.vehicle.make} ${o.vehicle.model}`,
          status: o.status,
          service: o.service?.name || '-',
          estimatedCost: o.estimatedCost,
          finalCost: o.finalCost,
        });
      }

      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.setHeader('Content-Disposition', 'attachment; filename=repairs-report.xlsx');
      await workbook.xlsx.write(res);
      return;
    }

    res.json(orders);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to generate repairs report' });
  }
});

router.get('/inventory', async (req, res) => {
  try {
    const format = req.query.format as string;
    const parts = await prisma.part.findMany({ orderBy: { name: 'asc' } });

    if (format === 'excel') {
      const workbook = new ExcelJS.Workbook();
      const sheet = workbook.addWorksheet('Inventory Report');
      sheet.columns = [
        { header: 'Name', key: 'name', width: 25 },
        { header: 'SKU', key: 'sku', width: 15 },
        { header: 'Supplier', key: 'supplier', width: 20 },
        { header: 'Stock', key: 'stock', width: 10 },
        { header: 'Min Stock', key: 'minimumStock', width: 12 },
        { header: 'Purchase Price', key: 'purchasePrice', width: 15 },
        { header: 'Selling Price', key: 'sellingPrice', width: 15 },
      ];

      for (const p of parts) {
        sheet.addRow(p);
      }

      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.setHeader('Content-Disposition', 'attachment; filename=inventory-report.xlsx');
      await workbook.xlsx.write(res);
      return;
    }

    res.json(parts);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to generate inventory report' });
  }
});

router.get('/services', async (_req, res) => {
  try {
    const services = await prisma.service.findMany({ where: { isActive: true } });
    const repairCounts = await Promise.all(
      services.map(async s => ({
        service: s.name,
        count: await prisma.repairOrder.count({ where: { serviceId: s.id } }),
        revenue: (await prisma.repairOrder.aggregate({
          where: { serviceId: s.id, status: 'COMPLETED' },
          _sum: { finalCost: true },
        }))._sum.finalCost || 0,
      }))
    );

    repairCounts.sort((a, b) => b.count - a.count);
    res.json(repairCounts);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to generate services report' });
  }
});

router.get('/customers', async (_req, res) => {
  try {
    const customers = await prisma.customer.findMany({
      include: {
        user: { select: { firstName: true, lastName: true, email: true, createdAt: true } },
        _count: { select: { vehicles: true, repairOrders: true, invoices: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    res.json(customers);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to generate customers report' });
  }
});

router.get('/employees', async (_req, res) => {
  try {
    const employees = await prisma.employee.findMany({
      include: {
        user: { select: { firstName: true, lastName: true, email: true, role: true } },
        _count: { select: { repairOrders: true } },
      },
    });

    res.json(employees);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to generate employees report' });
  }
});

export default router;
