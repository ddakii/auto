export interface LaborLine {
  description: string;
  hours: number;
  rate: number;
}

export interface PartLine {
  name: string;
  quantity: number;
  unitPrice: number;
}

export interface RepairTotalsInput {
  laborItems: LaborLine[];
  partItems: PartLine[];
  shopSupplies?: number;
  diagnosticFee?: number;
  environmentalFee?: number;
  otherCharges?: number;
  discountAmount?: number;
  discountPercent?: number;
  taxRate?: number;
}

export interface RepairTotals {
  laborTotal: number;
  partsTotal: number;
  feesTotal: number;
  discountTotal: number;
  taxAmount: number;
  grandTotal: number;
  laborItems: Array<LaborLine & { total: number }>;
  partItems: Array<PartLine & { total: number }>;
}

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export function calculateRepairTotals(input: RepairTotalsInput): RepairTotals {
  const laborItems = (input.laborItems || []).map(item => {
    const hours = Number(item.hours) || 0;
    const rate = Number(item.rate) || 0;
    return {
      description: item.description || '',
      hours,
      rate,
      total: round2(hours * rate),
    };
  });

  const partItems = (input.partItems || []).map(item => {
    const quantity = Number(item.quantity) || 0;
    const unitPrice = Number(item.unitPrice) || 0;
    return {
      name: item.name || '',
      quantity,
      unitPrice,
      total: round2(quantity * unitPrice),
    };
  });

  const laborTotal = round2(laborItems.reduce((sum, i) => sum + i.total, 0));
  const partsTotal = round2(partItems.reduce((sum, i) => sum + i.total, 0));
  const feesTotal = round2(
    (Number(input.shopSupplies) || 0) +
    (Number(input.diagnosticFee) || 0) +
    (Number(input.environmentalFee) || 0) +
    (Number(input.otherCharges) || 0)
  );

  const preDiscount = laborTotal + partsTotal + feesTotal;
  const percentDiscount = round2(preDiscount * ((Number(input.discountPercent) || 0) / 100));
  const fixedDiscount = Number(input.discountAmount) || 0;
  const discountTotal = round2(Math.min(preDiscount, percentDiscount + fixedDiscount));

  const taxable = Math.max(0, preDiscount - discountTotal);
  const taxRate = Number(input.taxRate) || 0;
  const taxAmount = round2(taxable * taxRate);
  const grandTotal = round2(taxable + taxAmount);

  return {
    laborTotal,
    partsTotal,
    feesTotal,
    discountTotal,
    taxAmount,
    grandTotal,
    laborItems,
    partItems,
  };
}
