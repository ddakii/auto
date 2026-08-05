import PDFDocument from 'pdfkit';
import ExcelJS from 'exceljs';
import type { Response } from 'express';

/** Shop brand tokens for PDF / Excel exports */
export const brand = {
  name: 'AutoRepair Pro',
  tagline: 'Automotive Repair & Service',
  address: '123 Auto Drive, Springfield, CA 90210',
  phone: '(555) 123-4567',
  email: 'info@autorepair.com',
  ink: '#0F172A',
  slate: '#334155',
  muted: '#64748B',
  line: '#E2E8F0',
  soft: '#F8FAFC',
  zebra: '#F1F5F9',
  accent: '#B91C1C',
  accentSoft: '#FEE2E2',
  headerBg: '#111827',
  white: '#FFFFFF',
  success: '#15803D',
  successSoft: '#DCFCE7',
  warn: '#B45309',
  warnSoft: '#FEF3C7',
};

export type PdfTableColumn = {
  key: string;
  label: string;
  width: number;
  align?: 'left' | 'right' | 'center';
};

export function money(n: number | null | undefined): string {
  return `$${(n ?? 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function shortDate(d: Date | string | null | undefined): string {
  if (!d) return '—';
  const date = typeof d === 'string' ? new Date(d) : d;
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export function createPdf(res: Response, filename: string, options?: ConstructorParameters<typeof PDFDocument>[0]) {
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  const doc = new PDFDocument({
    margin: 48,
    size: 'LETTER',
    info: {
      Title: filename.replace(/\.pdf$/i, ''),
      Author: brand.name,
      Creator: brand.name,
    },
    ...options,
  });
  doc.pipe(res);
  return doc;
}

export function drawPdfHeader(
  doc: PDFKit.PDFDocument,
  opts: { title: string; subtitle?: string; badge?: string }
) {
  const left = doc.page.margins.left;
  const right = doc.page.width - doc.page.margins.right;
  const width = right - left;
  const top = 36;

  // Accent bar
  doc.save();
  doc.rect(0, 0, doc.page.width, 8).fill(brand.accent);
  doc.restore();

  // Brand block
  doc.fillColor(brand.ink).font('Helvetica-Bold').fontSize(18).text(brand.name, left, top, { width: width * 0.55 });
  doc.fillColor(brand.muted).font('Helvetica').fontSize(9)
    .text(brand.tagline, left, top + 22, { width: width * 0.55 })
    .text(`${brand.address}`, left, top + 34, { width: width * 0.55 })
    .text(`${brand.phone}  ·  ${brand.email}`, left, top + 46, { width: width * 0.55 });

  // Title card on the right
  const cardX = left + width * 0.58;
  const cardW = width * 0.42;
  doc.roundedRect(cardX, top - 4, cardW, 72, 6).fill(brand.headerBg);
  doc.fillColor(brand.white).font('Helvetica-Bold').fontSize(14)
    .text(opts.title, cardX + 14, top + 10, { width: cardW - 28, align: 'right' });
  if (opts.subtitle) {
    doc.fillColor('#CBD5E1').font('Helvetica').fontSize(9)
      .text(opts.subtitle, cardX + 14, top + 32, { width: cardW - 28, align: 'right' });
  }
  if (opts.badge) {
    doc.fillColor(brand.accent).font('Helvetica-Bold').fontSize(9)
      .text(opts.badge.toUpperCase(), cardX + 14, top + 48, { width: cardW - 28, align: 'right' });
  }

  doc.y = top + 92;
  doc.fillColor(brand.line).rect(left, doc.y, width, 1).fill();
  doc.y += 16;
  doc.fillColor(brand.ink);
}

export function drawInfoCard(
  doc: PDFKit.PDFDocument,
  x: number,
  y: number,
  w: number,
  h: number,
  title: string,
  lines: string[]
) {
  doc.roundedRect(x, y, w, h, 6).fill(brand.soft);
  doc.roundedRect(x, y, 4, h, 2).fill(brand.accent);
  doc.fillColor(brand.accent).font('Helvetica-Bold').fontSize(8)
    .text(title.toUpperCase(), x + 14, y + 10, { width: w - 24 });
  doc.fillColor(brand.ink).font('Helvetica').fontSize(10);
  let ty = y + 26;
  for (const line of lines.filter(Boolean)) {
    doc.text(line, x + 14, ty, { width: w - 24 });
    ty += 14;
  }
}

export function drawStatPills(
  doc: PDFKit.PDFDocument,
  items: { label: string; value: string; emphasize?: boolean }[]
) {
  const left = doc.page.margins.left;
  const right = doc.page.width - doc.page.margins.right;
  const gap = 10;
  const count = items.length;
  const w = (right - left - gap * (count - 1)) / count;
  const y = doc.y;
  const h = 52;

  items.forEach((item, i) => {
    const x = left + i * (w + gap);
    doc.roundedRect(x, y, w, h, 6).fill(item.emphasize ? brand.accentSoft : brand.soft);
    doc.fillColor(brand.muted).font('Helvetica').fontSize(8)
      .text(item.label.toUpperCase(), x + 12, y + 10, { width: w - 24 });
    doc.fillColor(item.emphasize ? brand.accent : brand.ink).font('Helvetica-Bold').fontSize(13)
      .text(item.value, x + 12, y + 26, { width: w - 24 });
  });

  doc.y = y + h + 18;
}

export function drawPdfTable(
  doc: PDFKit.PDFDocument,
  columns: PdfTableColumn[],
  rows: Record<string, string | number>[],
  opts?: { zebra?: boolean }
) {
  const left = doc.page.margins.left;
  const bottomLimit = doc.page.height - doc.page.margins.bottom - 40;
  const rowH = 22;
  const headerH = 24;
  const zebra = opts?.zebra !== false;

  const drawHeader = () => {
    let x = left;
    const y = doc.y;
    doc.roundedRect(left, y, columns.reduce((s, c) => s + c.width, 0), headerH, 4).fill(brand.headerBg);
    doc.fillColor(brand.white).font('Helvetica-Bold').fontSize(8);
    for (const col of columns) {
      doc.text(col.label.toUpperCase(), x + 6, y + 8, {
        width: col.width - 12,
        align: col.align || 'left',
      });
      x += col.width;
    }
    doc.y = y + headerH + 2;
  };

  drawHeader();

  rows.forEach((row, idx) => {
    if (doc.y + rowH > bottomLimit) {
      doc.addPage();
      drawPdfHeader(doc, { title: 'Continued', subtitle: brand.name });
      drawHeader();
    }

    const y = doc.y;
    const totalW = columns.reduce((s, c) => s + c.width, 0);
    if (zebra && idx % 2 === 1) {
      doc.rect(left, y, totalW, rowH).fill(brand.zebra);
    }

    let x = left;
    doc.fillColor(brand.ink).font('Helvetica').fontSize(9);
    for (const col of columns) {
      const value = row[col.key] ?? '';
      doc.text(String(value), x + 6, y + 6, {
        width: col.width - 12,
        align: col.align || 'left',
        ellipsis: true,
      });
      x += col.width;
    }
    doc.y = y + rowH;
  });

  doc.moveDown(0.8);
}

export function drawPdfFooter(doc: PDFKit.PDFDocument) {
  // Capture count before writing — footer text below the margin can auto-add pages
  // unless lineBreak is disabled.
  const { start, count } = doc.bufferedPageRange();
  const generatedAt = new Date().toLocaleString('en-US');

  for (let i = 0; i < count; i++) {
    doc.switchToPage(start + i);

    const left = doc.page.margins.left;
    const width = doc.page.width - doc.page.margins.left - doc.page.margins.right;
    const y = doc.page.height - 32;

    doc.save();
    doc.fillColor(brand.line).rect(left, y - 8, width, 1).fill();
    doc.fillColor(brand.muted).font('Helvetica').fontSize(8);
    // lineBreak: false keeps PDFKit from creating blank overflow pages in the margin
    doc.text(`${brand.name} · Generated ${generatedAt}`, left, y, {
      width: width * 0.65,
      align: 'left',
      lineBreak: false,
    });
    doc.text(`Page ${i + 1} of ${count}`, left + width * 0.65, y, {
      width: width * 0.35,
      align: 'right',
      lineBreak: false,
    });
    doc.restore();
  }
}

export async function writeStyledExcel(
  res: Response,
  filename: string,
  opts: {
    sheetName: string;
    title: string;
    subtitle?: string;
    columns: { header: string; key: string; width: number; money?: boolean }[];
    rows: Record<string, string | number | null | undefined>[];
    totals?: Record<string, string | number | null | undefined>;
  }
) {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = brand.name;
  workbook.created = new Date();

  const sheet = workbook.addWorksheet(opts.sheetName, {
    views: [{ state: 'frozen', ySplit: 4 }],
  });

  sheet.mergeCells(1, 1, 1, opts.columns.length);
  const titleCell = sheet.getCell(1, 1);
  titleCell.value = opts.title;
  titleCell.font = { name: 'Calibri', size: 18, bold: true, color: { argb: 'FFFFFFFF' } };
  titleCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF111827' } };
  titleCell.alignment = { vertical: 'middle', horizontal: 'left' };
  sheet.getRow(1).height = 32;

  sheet.mergeCells(2, 1, 2, opts.columns.length);
  const subCell = sheet.getCell(2, 1);
  subCell.value = opts.subtitle || `${brand.name} · ${new Date().toLocaleDateString('en-US')}`;
  subCell.font = { name: 'Calibri', size: 10, color: { argb: 'FF64748B' } };
  subCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8FAFC' } };
  sheet.getRow(2).height = 20;

  sheet.addRow([]);

  const headerRow = sheet.addRow(opts.columns.map(c => c.header));
  headerRow.height = 22;
  headerRow.eachCell(cell => {
    cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFB91C1C' } };
    cell.alignment = { vertical: 'middle', horizontal: 'left' };
    cell.border = {
      bottom: { style: 'thin', color: { argb: 'FF991B1B' } },
    };
  });

  sheet.columns = opts.columns.map(c => ({ key: c.key, width: c.width }));

  for (const [idx, row] of opts.rows.entries()) {
    const values = opts.columns.map(c => row[c.key] ?? '');
    const excelRow = sheet.addRow(values);
    excelRow.eachCell((cell, colNumber) => {
      const col = opts.columns[colNumber - 1];
      cell.font = { name: 'Calibri', size: 10, color: { argb: 'FF0F172A' } };
      cell.alignment = { vertical: 'middle', horizontal: col?.money ? 'right' : 'left' };
      if (idx % 2 === 1) {
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF1F5F9' } };
      }
      if (col?.money && typeof cell.value === 'number') {
        cell.numFmt = '"$"#,##0.00';
      }
    });
  }

  if (opts.totals) {
    sheet.addRow([]);
    const totalValues = opts.columns.map(c => opts.totals?.[c.key] ?? '');
    const totalRow = sheet.addRow(totalValues);
    totalRow.eachCell((cell, colNumber) => {
      const col = opts.columns[colNumber - 1];
      cell.font = { name: 'Calibri', size: 11, bold: true, color: { argb: 'FFB91C1C' } };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFEE2E2' } };
      if (col?.money && typeof cell.value === 'number') {
        cell.numFmt = '"$"#,##0.00';
      }
    });
  }

  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  await workbook.xlsx.write(res);
}
