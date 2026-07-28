export interface LaborDraft {
  description: string;
  hours: number;
  rate: number;
}

export interface PartDraft {
  name: string;
  quantity: number;
  unitPrice: number;
}

export interface TotalsInput {
  laborItems: LaborDraft[];
  partItems: PartDraft[];
  shopSupplies: number;
  diagnosticFee: number;
  environmentalFee: number;
  otherCharges: number;
  discountAmount: number;
  discountPercent: number;
  taxRate: number;
}

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export function calculateTotals(input: TotalsInput) {
  const laborItems = input.laborItems.map(item => {
    const hours = Number(item.hours) || 0;
    const rate = Number(item.rate) || 0;
    return { ...item, hours, rate, total: round2(hours * rate) };
  });

  const partItems = input.partItems.map(item => {
    const quantity = Number(item.quantity) || 0;
    const unitPrice = Number(item.unitPrice) || 0;
    return { ...item, quantity, unitPrice, total: round2(quantity * unitPrice) };
  });

  const laborTotal = round2(laborItems.reduce((s, i) => s + i.total, 0));
  const partsTotal = round2(partItems.reduce((s, i) => s + i.total, 0));
  const feesTotal = round2(
    (Number(input.shopSupplies) || 0) +
    (Number(input.diagnosticFee) || 0) +
    (Number(input.environmentalFee) || 0) +
    (Number(input.otherCharges) || 0)
  );

  const preDiscount = laborTotal + partsTotal + feesTotal;
  const percentDiscount = round2(preDiscount * ((Number(input.discountPercent) || 0) / 100));
  const discountTotal = round2(Math.min(preDiscount, percentDiscount + (Number(input.discountAmount) || 0)));
  const taxable = Math.max(0, preDiscount - discountTotal);
  const taxAmount = round2(taxable * (Number(input.taxRate) || 0));
  const grandTotal = round2(taxable + taxAmount);

  return { laborItems, partItems, laborTotal, partsTotal, feesTotal, discountTotal, taxAmount, grandTotal };
}

export function money(n: number | undefined | null): string {
  return `$${(Number(n) || 0).toFixed(2)}`;
}

export function fileUrl(path: string): string {
  if (path.startsWith('http')) return path;
  const api = import.meta.env.VITE_API_URL || '/api';
  if (api.startsWith('/')) return path;
  const origin = api.replace(/\/api\/?$/, '');
  return `${origin}${path}`;
}
