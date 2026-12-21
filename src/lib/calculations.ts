export type DiscountType = "FIXED" | "PERCENT";

export interface InvoiceItemInput {
  description: string;
  descriptionAr?: string | null;
  itemNote?: string | null;
  quantity: number;
  unitPrice: number;
  costPrice?: number;
  discount?: number;
  taxRate: number;
}

export interface CalculatedInvoiceItem extends InvoiceItemInput {
  costPrice: number;
  discount: number;
  lineSubtotal: number;
  taxAmount: number;
  lineTotal: number;
}

export interface InvoiceTotals {
  items: CalculatedInvoiceItem[];
  subtotal: number;
  discountAmount: number;
  taxAmount: number;
  total: number;
}

export function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function toNumber(value: unknown, fallback = 0): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

export function calculateInvoiceTotals(
  rawItems: InvoiceItemInput[],
  discountType: DiscountType = "FIXED",
  discountValue = 0
): InvoiceTotals {
  const items: CalculatedInvoiceItem[] = rawItems.map((item) => {
    const quantity = Math.max(0, toNumber(item.quantity, 0));
    const unitPrice = Math.max(0, toNumber(item.unitPrice, 0));
    const costPrice = Math.max(0, toNumber(item.costPrice, 0));
    const gross = quantity * unitPrice;
    const discount = Math.min(gross, Math.max(0, toNumber(item.discount, 0)));
    const taxRate = Math.max(0, Math.min(100, toNumber(item.taxRate, 0)));

    const lineSubtotal = round2(Math.max(0, gross - discount));
    const taxAmount = round2(lineSubtotal * (taxRate / 100));
    const lineTotal = round2(lineSubtotal + taxAmount);

    return {
      description: item.description,
      descriptionAr: item.descriptionAr ?? null,
      itemNote: item.itemNote ?? null,
      quantity: round2(quantity),
      unitPrice: round2(unitPrice),
      costPrice: round2(costPrice),
      discount: round2(discount),
      taxRate: round2(taxRate),
      lineSubtotal,
      taxAmount,
      lineTotal,
    };
  });

  const subtotal = round2(items.reduce((acc, item) => acc + item.lineSubtotal, 0));
  const rawTaxTotal = items.reduce((acc, item) => acc + item.taxAmount, 0);

  let discountAmount = 0;
  const safeDiscountVal = Math.max(0, toNumber(discountValue, 0));
  if (discountType === "PERCENT") {
    const pct = Math.min(100, safeDiscountVal);
    discountAmount = round2(subtotal * (pct / 100));
  } else {
    discountAmount = round2(Math.min(subtotal, safeDiscountVal));
  }

  const netAfterDiscount = Math.max(0, subtotal - discountAmount);
  const taxRatio = subtotal > 0 ? netAfterDiscount / subtotal : 1;
  const taxAmount = round2(rawTaxTotal * taxRatio);
  const total = round2(netAfterDiscount + taxAmount);

  return {
    items,
    subtotal,
    discountAmount,
    taxAmount,
    total,
  };
}
