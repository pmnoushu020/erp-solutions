import { prisma } from "@/lib/prisma";
import type {
  AccountingReportKpi,
  AccountingReportOption,
} from "@/lib/accounting-reports";

function inDateRange(dateVal: Date | string, from: string, to: string) {
  const iso =
    dateVal instanceof Date
      ? dateVal.toISOString().slice(0, 10)
      : String(dateVal).slice(0, 10);
  if (from && iso < from) return false;
  if (to && iso > to) return false;
  return true;
}

function getIsoWeekKey(date: Date) {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, "0")}`;
}

function agingBucket(dueDate: Date): "current" | "d30" | "d60" | "d90" | "d90p" {
  const diffDays = Math.floor((Date.now() - dueDate.getTime()) / (1000 * 60 * 60 * 24));
  if (diffDays <= 0) return "current";
  if (diffDays <= 30) return "d30";
  if (diffDays <= 60) return "d60";
  if (diffDays <= 90) return "d90";
  return "d90p";
}

function periodicKey(date: Date, mode: "daily" | "weekly" | "monthly" | "yearly") {
  const iso = date.toISOString();
  if (mode === "daily") return iso.slice(0, 10);
  if (mode === "weekly") return getIsoWeekKey(date);
  if (mode === "monthly") return iso.slice(0, 7);
  return iso.slice(0, 4);
}

/* ========================================================================== */
/* 1. SALES REPORTS                                                           */
/* ========================================================================== */

export const SALES_REPORT_OPTIONS: AccountingReportOption[] = [
  // 1) Segmented Sales Reports
  {
    key: "sales-by-client",
    group: "1. Sales Segmented Reports",
    groupAr: "1. تقارير شرائح المبيعات",
    title: "Sales by Client",
    titleAr: "المبيعات حسب العميل",
    desc: "Revenue, invoice count, payments, and open receivables per client.",
    descAr: "الإيرادات وعدد الفواتير والتحصيل والمستحق لكل عميل.",
  },
  {
    key: "sales-by-product",
    group: "1. Sales Segmented Reports",
    groupAr: "1. تقارير شرائح المبيعات",
    title: "Sales by Product / Service",
    titleAr: "المبيعات حسب المنتج / الخدمة",
    desc: "Quantities sold, net amount, VAT, and total sales by line item.",
    descAr: "الكميات المباعة وصافي المبيعات والضريبة والإجمالي لكل صنف.",
  },
  {
    key: "sales-by-status",
    group: "1. Sales Segmented Reports",
    groupAr: "1. تقارير شرائح المبيعات",
    title: "Sales by Status",
    titleAr: "المبيعات حسب الحالة",
    desc: "Invoices grouped by Draft, Sent, Partial, Paid, and Overdue.",
    descAr: "توزيع الفواتير حسب الحالة (مسودة، مرسلة، جزئي، مدفوعة، متأخرة).",
  },
  {
    key: "sales-by-city",
    group: "1. Sales Segmented Reports",
    groupAr: "1. تقارير شرائح المبيعات",
    title: "Sales by City / Region",
    titleAr: "المبيعات حسب المدينة",
    desc: "Regional sales breakdown based on client addresses.",
    descAr: "توزيع المبيعات جغرافياً حسب مدينة العميل.",
  },

  // 2) Sales Periodic Reports
  {
    key: "sales-daily",
    group: "2. Sales Periodic Reports",
    groupAr: "2. تقارير المبيعات الدورية",
    title: "Daily Sales",
    titleAr: "المبيعات اليومية",
    desc: "Day-by-day invoice volume, VAT, gross sales, and collections.",
    descAr: "حركة المبيعات والضريبة والتحصيل يومياً.",
  },
  {
    key: "sales-weekly",
    group: "2. Sales Periodic Reports",
    groupAr: "2. تقارير المبيعات الدورية",
    title: "Weekly Sales",
    titleAr: "المبيعات الأسبوعية",
    desc: "Week-by-week sales summary.",
    descAr: "ملخص المبيعات أسبوعياً.",
  },
  {
    key: "sales-monthly",
    group: "2. Sales Periodic Reports",
    groupAr: "2. تقارير المبيعات الدورية",
    title: "Monthly Sales",
    titleAr: "المبيعات الشهرية",
    desc: "Monthly revenue trend, VAT, and paid ratio.",
    descAr: "اتجاه المبيعات والتحصيلات شهرياً.",
  },
  {
    key: "sales-yearly",
    group: "2. Sales Periodic Reports",
    groupAr: "2. تقارير المبيعات الدورية",
    title: "Yearly Sales",
    titleAr: "المبيعات السنوية",
    desc: "Annual sales performance comparison.",
    descAr: "أداء المبيعات السنوي والمقارنة بين السنوات.",
  },

  // 3) Sales Documents & Tax
  {
    key: "invoices-summary",
    group: "3. Sales Documents & Tax",
    groupAr: "3. مستندات المبيعات والضريبة",
    title: "Invoices Register",
    titleAr: "سجل فواتير المبيعات",
    desc: "Full register of sales invoices, discounts, VAT, paid, and balances.",
    descAr: "السجل الكامل لفواتير المبيعات والخصومات والضرائب.",
  },
  {
    key: "estimates-report",
    group: "3. Sales Documents & Tax",
    groupAr: "3. مستندات المبيعات والضريبة",
    title: "Estimates / Quotations",
    titleAr: "تقرير عروض الأسعار",
    desc: "Client quotations with expiry dates and status.",
    descAr: "عروض الأسعار وتواريخ الانتهاء والحالة.",
  },
  {
    key: "credit-notes-report",
    group: "3. Sales Documents & Tax",
    groupAr: "3. مستندات المبيعات والضريبة",
    title: "Credit Notes Report",
    titleAr: "تقرير الإشعارات الدائنة",
    desc: "Issued credit notes and VAT reversals.",
    descAr: "الإشعارات الدائنة الصادرة وتعديلات الضريبة.",
  },
  {
    key: "refund-receipts-report",
    group: "3. Sales Documents & Tax",
    groupAr: "3. مستندات المبيعات والضريبة",
    title: "Refund Receipts",
    titleAr: "تقرير إيصالات الاسترداد",
    desc: "Customer refund disbursements and methods.",
    descAr: "المبالغ المستردة للعملاء وطرق السداد.",
  },
  {
    key: "recurring-invoices-report",
    group: "3. Sales Documents & Tax",
    groupAr: "3. مستندات المبيعات والضريبة",
    title: "Recurring Invoices",
    titleAr: "تقرير الفواتير المتكررة",
    desc: "Active and paused recurring billing subscriptions.",
    descAr: "جداول الفواتير الدورية النشطة والمتوقفة.",
  },
  {
    key: "tax-summary",
    group: "3. Sales Documents & Tax",
    groupAr: "3. مستندات المبيعات والضريبة",
    title: "Sales Tax (VAT) & Discounts",
    titleAr: "ملخص الضريبة والخصومات",
    desc: "Output VAT collected vs. credit note tax reversals and total discounts.",
    descAr: "ضريبة القيمة المضافة المحصلة مقابل إشعارات الدائن والخصومات.",
  },

  // 4) Collections & Profitability
  {
    key: "sales-collections",
    group: "4. Collections & Profitability",
    groupAr: "4. التحصيلات والربحية",
    title: "Collections by Payment Method",
    titleAr: "التحصيلات حسب طريقة الدفع",
    desc: "Customer payments grouped by Cash, Bank Transfer, Card, or Cheque.",
    descAr: "مدفوعات العملاء موزعة حسب وسيلة الدفع.",
  },
  {
    key: "sales-profit-estimate",
    group: "4. Collections & Profitability",
    groupAr: "4. التحصيلات والربحية",
    title: "Product Sales Margin Report",
    titleAr: "تقرير هامش ربح المبيعات",
    desc: "Estimated gross profit comparing sold prices against product catalog cost.",
    descAr: "الربح الإجمالي المقدر بمقارنة سعر البيع بتكلفة المنتج.",
  },
];

export async function buildSalesReport(params: {
  workspaceId: string;
  currency: string;
  requestedReport: string;
  from: string;
  to: string;
}) {
  const { workspaceId, currency: curr, requestedReport, from, to } = params;
  const activeReport =
    SALES_REPORT_OPTIONS.find((o) => o.key === requestedReport)?.key ??
    SALES_REPORT_OPTIONS[0].key;

  const [
    allInvoices,
    allEstimates,
    allCredits,
    allRefunds,
    allRecurring,
    allPayments,
    products,
  ] = await Promise.all([
    prisma.invoice.findMany({
      where: { workspaceId },
      include: {
        client: { select: { id: true, clientCode: true, name: true, city: true } },
        items: true,
      },
      orderBy: [{ issueDate: "desc" }],
    }),
    prisma.estimate.findMany({
      where: { workspaceId },
      include: { client: { select: { name: true } } },
      orderBy: [{ issueDate: "desc" }],
    }),
    prisma.creditNote.findMany({
      where: { workspaceId },
      include: {
        client: { select: { name: true } },
        invoice: { select: { invoiceNumber: true } },
      },
      orderBy: [{ issueDate: "desc" }],
    }),
    prisma.refundReceipt.findMany({
      where: { workspaceId },
      include: {
        client: { select: { name: true } },
        invoice: { select: { invoiceNumber: true } },
      },
      orderBy: [{ refundDate: "desc" }],
    }),
    prisma.recurringInvoice.findMany({
      where: { workspaceId },
      include: { client: { select: { name: true } } },
      orderBy: [{ createdAt: "desc" }],
    }),
    prisma.clientPayment.findMany({
      where: { workspaceId },
      orderBy: [{ paymentDate: "desc" }],
    }),
    prisma.product.findMany({
      where: { workspaceId },
      select: { id: true, name: true, costPrice: true },
    }),
  ]);

  const invoices = allInvoices.filter((i) => inDateRange(i.issueDate, from, to));
  const estimates = allEstimates.filter((e) => inDateRange(e.issueDate, from, to));
  const credits = allCredits.filter((c) => inDateRange(c.issueDate, from, to));
  const refunds = allRefunds.filter((r) => inDateRange(r.refundDate, from, to));
  const payments = allPayments.filter((p) => inDateRange(p.paymentDate, from, to));

  const totalSales = invoices.reduce((s, i) => s + Number(i.total), 0);
  const totalPaid = invoices.reduce((s, i) => s + Number(i.paidAmount), 0);
  const totalTax = invoices.reduce((s, i) => s + Number(i.taxAmount), 0);
  const openDue = Math.max(0, totalSales - totalPaid);

  const kpis: AccountingReportKpi[] = [
    { label: "Total Invoiced Sales", labelAr: "إجمالي المبيعات", value: `${totalSales.toFixed(2)} ${curr}`, sub: `${invoices.length} invoices`, tone: "blue" },
    { label: "Total Collected", labelAr: "إجمالي المحصل", value: `${totalPaid.toFixed(2)} ${curr}`, tone: "emerald" },
    { label: "Open Receivables", labelAr: "المتبقي للتحصيل", value: `${openDue.toFixed(2)} ${curr}`, tone: "amber" },
    { label: "Output VAT", labelAr: "ضريبة المخرجات", value: `${totalTax.toFixed(2)} ${curr}`, tone: "default" },
  ];

  let chartSeries: Array<{ label: string; value: number }> = [];
  let columns: string[] = [];
  let rows: string[][] = [];

  if (activeReport === "sales-by-client") {
    const map = new Map<string, { code: string; name: string; count: number; sub: number; tax: number; total: number; paid: number }>();
    for (const inv of invoices) {
      const e = map.get(inv.clientId) ?? { code: inv.client.clientCode, name: inv.client.name, count: 0, sub: 0, tax: 0, total: 0, paid: 0 };
      e.count += 1;
      e.sub += Number(inv.subtotal);
      e.tax += Number(inv.taxAmount);
      e.total += Number(inv.total);
      e.paid += Number(inv.paidAmount);
      map.set(inv.clientId, e);
    }
    columns = ["Client Code", "Client Name", "Invoices", "Subtotal", "VAT", "Total Sales", "Paid", "Balance Due"];
    rows = Array.from(map.values())
      .sort((a, b) => b.total - a.total)
      .map((c) => [c.code, c.name, String(c.count), c.sub.toFixed(2), c.tax.toFixed(2), c.total.toFixed(2), c.paid.toFixed(2), (c.total - c.paid).toFixed(2)]);
    chartSeries = rows.slice(0, 8).map((r) => ({ label: r[1], value: Number(r[5]) }));
  } else if (activeReport === "sales-by-product") {
    const map = new Map<string, { name: string; qty: number; net: number; tax: number; total: number }>();
    for (const inv of invoices) {
      for (const it of inv.items) {
        const e = map.get(it.description) ?? { name: it.description, qty: 0, net: 0, tax: 0, total: 0 };
        const qty = Number(it.quantity);
        const net = qty * Number(it.unitPrice);
        const tax = net * (Number(inv.taxRate) / 100);
        e.qty += qty;
        e.net += net;
        e.tax += tax;
        e.total += net + tax;
        map.set(it.description, e);
      }
    }
    columns = ["Product / Service", "Qty Sold", "Net Sales", "Est. VAT", "Gross Total"];
    rows = Array.from(map.values())
      .sort((a, b) => b.total - a.total)
      .map((p) => [p.name, p.qty.toFixed(2), p.net.toFixed(2), p.tax.toFixed(2), p.total.toFixed(2)]);
    chartSeries = rows.slice(0, 8).map((r) => ({ label: r[0], value: Number(r[4]) }));
  } else if (activeReport === "sales-by-status") {
    const map = new Map<string, { status: string; count: number; total: number; paid: number }>();
    for (const inv of invoices) {
      const e = map.get(inv.status) ?? { status: inv.status, count: 0, total: 0, paid: 0 };
      e.count += 1;
      e.total += Number(inv.total);
      e.paid += Number(inv.paidAmount);
      map.set(inv.status, e);
    }
    columns = ["Status", "Invoices Count", "Total Amount", "Collected", "Balance Due"];
    rows = Array.from(map.values()).map((s) => [s.status, String(s.count), s.total.toFixed(2), s.paid.toFixed(2), (s.total - s.paid).toFixed(2)]);
    chartSeries = rows.map((r) => ({ label: r[0], value: Number(r[2]) }));
  } else if (activeReport === "sales-by-city") {
    const map = new Map<string, { city: string; count: number; total: number; paid: number }>();
    for (const inv of invoices) {
      const city = inv.client.city || "Unspecified";
      const e = map.get(city) ?? { city, count: 0, total: 0, paid: 0 };
      e.count += 1;
      e.total += Number(inv.total);
      e.paid += Number(inv.paidAmount);
      map.set(city, e);
    }
    columns = ["City / Region", "Invoices", "Total Sales", "Paid", "Share %"];
    rows = Array.from(map.values())
      .sort((a, b) => b.total - a.total)
      .map((c) => [c.city, String(c.count), c.total.toFixed(2), c.paid.toFixed(2), totalSales > 0 ? `${((c.total / totalSales) * 100).toFixed(1)}%` : "0.0%"]);
    chartSeries = rows.slice(0, 8).map((r) => ({ label: r[0], value: Number(r[2]) }));
  } else if (
    activeReport === "sales-daily" ||
    activeReport === "sales-weekly" ||
    activeReport === "sales-monthly" ||
    activeReport === "sales-yearly"
  ) {
    const mode = activeReport.replace("sales-", "") as "daily" | "weekly" | "monthly" | "yearly";
    const buckets = new Map<string, { p: string; count: number; sub: number; disc: number; tax: number; total: number; paid: number }>();
    for (const inv of invoices) {
      const k = periodicKey(inv.issueDate, mode);
      const cur = buckets.get(k) ?? { p: k, count: 0, sub: 0, disc: 0, tax: 0, total: 0, paid: 0 };
      cur.count += 1;
      cur.sub += Number(inv.subtotal);
      cur.disc += Number(inv.discountAmount);
      cur.tax += Number(inv.taxAmount);
      cur.total += Number(inv.total);
      cur.paid += Number(inv.paidAmount);
      buckets.set(k, cur);
    }
    const sorted = Array.from(buckets.values()).sort((a, b) => b.p.localeCompare(a.p));
    columns = ["Period", "Invoices", "Subtotal", "Discounts", "VAT", "Gross Total", "Collected"];
    rows = sorted.map((b) => [b.p, String(b.count), b.sub.toFixed(2), b.disc.toFixed(2), b.tax.toFixed(2), b.total.toFixed(2), b.paid.toFixed(2)]);
    chartSeries = [...sorted].reverse().slice(-10).map((b) => ({ label: b.p, value: Number(b.total.toFixed(2)) }));
  } else if (activeReport === "invoices-summary") {
    columns = ["Invoice #", "Client", "Issue Date", "Due Date", "Discount", "VAT", "Total", "Paid", "Balance", "Status"];
    rows = invoices.map((i) => [
      i.invoiceNumber,
      i.client.name,
      i.issueDate.toISOString().slice(0, 10),
      i.dueDate.toISOString().slice(0, 10),
      Number(i.discountAmount).toFixed(2),
      Number(i.taxAmount).toFixed(2),
      Number(i.total).toFixed(2),
      Number(i.paidAmount).toFixed(2),
      (Number(i.total) - Number(i.paidAmount)).toFixed(2),
      i.status,
    ]);
    chartSeries = invoices.slice(0, 8).map((i) => ({ label: i.invoiceNumber, value: Number(i.total) }));
  } else if (activeReport === "estimates-report") {
    columns = ["Estimate #", "Client", "Issue Date", "Expiry Date", "Subtotal", "VAT", "Total", "Status"];
    rows = estimates.map((e) => [
      e.estimateNumber,
      e.client.name,
      e.issueDate.toISOString().slice(0, 10),
      e.expiryDate.toISOString().slice(0, 10),
      Number(e.subtotal).toFixed(2),
      Number(e.taxAmount).toFixed(2),
      Number(e.total).toFixed(2),
      e.status,
    ]);
    chartSeries = estimates.slice(0, 8).map((e) => ({ label: e.estimateNumber, value: Number(e.total) }));
  } else if (activeReport === "credit-notes-report") {
    columns = ["Credit Note #", "Client", "Invoice #", "Issue Date", "Subtotal", "VAT", "Total", "Status"];
    rows = credits.map((c) => [
      c.creditNoteNumber,
      c.client.name,
      c.invoice?.invoiceNumber ?? "—",
      c.issueDate.toISOString().slice(0, 10),
      Number(c.subtotal).toFixed(2),
      Number(c.taxAmount).toFixed(2),
      Number(c.total).toFixed(2),
      c.status,
    ]);
    chartSeries = credits.slice(0, 8).map((c) => ({ label: c.creditNoteNumber, value: Number(c.total) }));
  } else if (activeReport === "refund-receipts-report") {
    columns = ["Refund #", "Client", "Invoice #", "Date", "Method", "Amount", "Status"];
    rows = refunds.map((r) => [
      r.refundNumber,
      r.client.name,
      r.invoice?.invoiceNumber ?? "—",
      r.refundDate.toISOString().slice(0, 10),
      r.paymentMethod,
      Number(r.amount).toFixed(2),
      r.paymentStatus,
    ]);
    chartSeries = refunds.slice(0, 8).map((r) => ({ label: r.refundNumber, value: Number(r.amount) }));
  } else if (activeReport === "recurring-invoices-report") {
    columns = ["Recurring #", "Subscription", "Client", "Frequency", "Next Run", "Total", "Status"];
    rows = allRecurring.map((r) => [
      r.recurringNumber,
      r.subscriptionName,
      r.client.name,
      r.frequency,
      r.nextRunDate.toISOString().slice(0, 10),
      Number(r.total).toFixed(2),
      r.status,
    ]);
    chartSeries = allRecurring.slice(0, 8).map((r) => ({ label: r.subscriptionName, value: Number(r.total) }));
  } else if (activeReport === "tax-summary") {
    const subSum = invoices.reduce((s, i) => s + Number(i.subtotal), 0);
    const discSum = invoices.reduce((s, i) => s + Number(i.discountAmount), 0);
    const cSub = credits.reduce((s, c) => s + Number(c.subtotal), 0);
    const cTax = credits.reduce((s, c) => s + Number(c.taxAmount), 0);
    columns = ["Category", "Docs", "Taxable Base", "Discounts", "VAT Amount"];
    rows = [
      ["Sales Invoices (Output VAT)", String(invoices.length), subSum.toFixed(2), discSum.toFixed(2), totalTax.toFixed(2)],
      ["Credit Notes (Reversal)", String(credits.length), (-cSub).toFixed(2), "0.00", (-cTax).toFixed(2)],
      ["Net Output VAT", String(invoices.length + credits.length), (subSum - cSub).toFixed(2), discSum.toFixed(2), (totalTax - cTax).toFixed(2)],
    ];
    chartSeries = [
      { label: "Invoices VAT", value: Number(totalTax.toFixed(2)) },
      { label: "Credit Note Reversal", value: Number(cTax.toFixed(2)) },
    ];
  } else if (activeReport === "sales-collections") {
    const map = new Map<string, { method: string; count: number; total: number }>();
    for (const p of payments) {
      if (p.status !== "COMPLETED") continue;
      const e = map.get(p.paymentMethod) ?? { method: p.paymentMethod, count: 0, total: 0 };
      e.count += 1;
      e.total += Number(p.amount);
      map.set(p.paymentMethod, e);
    }
    const tot = Array.from(map.values()).reduce((s, x) => s + x.total, 0);
    columns = ["Payment Method", "Payments Count", "Collected Amount", "Share %"];
    rows = Array.from(map.values())
      .sort((a, b) => b.total - a.total)
      .map((m) => [m.method, String(m.count), m.total.toFixed(2), tot > 0 ? `${((m.total / tot) * 100).toFixed(1)}%` : "0.0%"]);
    chartSeries = rows.map((r) => ({ label: r[0], value: Number(r[2]) }));
  } else {
    // sales-profit-estimate
    const costByName = new Map(products.map((p) => [p.name.toLowerCase(), Number(p.costPrice)]));
    const map = new Map<string, { item: string; qty: number; rev: number; cost: number }>();
    for (const inv of invoices) {
      for (const it of inv.items) {
        const qty = Number(it.quantity);
        const rev = qty * Number(it.unitPrice);
        const unitCost = costByName.get(it.description.toLowerCase()) ?? 0;
        const cur = map.get(it.description) ?? { item: it.description, qty: 0, rev: 0, cost: 0 };
        cur.qty += qty;
        cur.rev += rev;
        cur.cost += qty * unitCost;
        map.set(it.description, cur);
      }
    }
    columns = ["Product / Service", "Qty Sold", "Net Revenue", "Est. Cost", "Est. Profit", "Margin %"];
    rows = Array.from(map.values())
      .sort((a, b) => b.rev - a.rev)
      .map((x) => {
        const prof = x.rev - x.cost;
        const margin = x.rev > 0 ? (prof / x.rev) * 100 : 0;
        return [x.item, x.qty.toFixed(2), x.rev.toFixed(2), x.cost.toFixed(2), prof.toFixed(2), `${margin.toFixed(1)}%`];
      });
    chartSeries = rows.slice(0, 8).map((r) => ({ label: r[0], value: Number(r[4]) }));
  }

  return {
    sectionTitle: "Sales Reports",
    sectionTitleAr: "تقارير المبيعات",
    options: SALES_REPORT_OPTIONS,
    activeReport,
    kpis,
    columns,
    rows,
    chartSeries,
  };
}

/* ========================================================================== */
/* 2. PURCHASES REPORTS                                                       */
/* ========================================================================== */

export const PURCHASES_REPORT_OPTIONS: AccountingReportOption[] = [
  // 1) Segmented
  {
    key: "purchases-by-supplier",
    group: "1. Purchases Segmented Reports",
    groupAr: "1. تقارير شرائح المشتريات",
    title: "Purchases by Supplier",
    titleAr: "المشتريات حسب المورد",
    desc: "Total billed, paid, debit notes, and balance due per supplier.",
    descAr: "الفواتير والمدفوعات والإشعارات المدينة والمستحق لكل مورد.",
  },
  {
    key: "purchases-by-product",
    group: "1. Purchases Segmented Reports",
    groupAr: "1. تقارير شرائح المشتريات",
    title: "Purchases by Product",
    titleAr: "المشتريات حسب الصنف",
    desc: "Purchased quantities, average cost, and spend share per product.",
    descAr: "الكميات المشتراة ومتوسط التكلفة وإجمالي الإنفاق لكل صنف.",
  },
  {
    key: "purchases-by-category",
    group: "1. Purchases Segmented Reports",
    groupAr: "1. تقارير شرائح المشتريات",
    title: "Purchases by Category",
    titleAr: "المشتريات حسب التصنيف",
    desc: "Spend grouped by catalog product category.",
    descAr: "توزيع المشتريات حسب فئات المنتجات.",
  },
  {
    key: "purchases-by-status",
    group: "1. Purchases Segmented Reports",
    groupAr: "1. تقارير شرائح المشتريات",
    title: "Bills by Status",
    titleAr: "الفواتير حسب الحالة",
    desc: "Purchase bills grouped by payment and workflow status.",
    descAr: "فواتير المشتريات موزعة حسب حالة السداد.",
  },

  // 2) Periodic
  {
    key: "purchases-daily",
    group: "2. Purchases Periodic Reports",
    groupAr: "2. تقارير المشتريات الدورية",
    title: "Daily Purchases",
    titleAr: "المشتريات اليومية",
    desc: "Day-by-day purchase bills, VAT, and net spend.",
    descAr: "إجمالي المشتريات والضرائب يومياً.",
  },
  {
    key: "purchases-weekly",
    group: "2. Purchases Periodic Reports",
    groupAr: "2. تقارير المشتريات الدورية",
    title: "Weekly Purchases",
    titleAr: "المشتريات الأسبوعية",
    desc: "Week-by-week purchase aggregation.",
    descAr: "ملخص المشتريات أسبوعياً.",
  },
  {
    key: "purchases-monthly",
    group: "2. Purchases Periodic Reports",
    groupAr: "2. تقارير المشتريات الدورية",
    title: "Monthly Purchases",
    titleAr: "المشتريات الشهرية",
    desc: "Monthly procurement trend.",
    descAr: "اتجاه المشتريات شهرياً.",
  },
  {
    key: "purchases-yearly",
    group: "2. Purchases Periodic Reports",
    groupAr: "2. تقارير المشتريات الدورية",
    title: "Yearly Purchases",
    titleAr: "المشتريات السنوية",
    desc: "Annual procurement spend overview.",
    descAr: "إجمالي المشتريات السنوية.",
  },

  // 3) Suppliers & Payables
  {
    key: "suppliers-list",
    group: "3. Suppliers & Payables",
    groupAr: "3. الموردون والذمم الدائنة",
    title: "Suppliers Directory",
    titleAr: "دليل الموردين",
    desc: "Registered suppliers, contacts, VAT numbers, and terms.",
    descAr: "بيانات الموردين والأرقام الضريبية وشروط السداد.",
  },
  {
    key: "suppliers-balance",
    group: "3. Suppliers & Payables",
    groupAr: "3. الموردون والذمم الدائنة",
    title: "Suppliers Balance & Statements",
    titleAr: "أرصدة وكشوف الموردين",
    desc: "Opening balance, bills, payments, credits, and closing due balance.",
    descAr: "الرصيد الافتتاحي والفواتير والمدفوعات والرصيد المستحق.",
  },
  {
    key: "aged-creditors",
    group: "3. Suppliers & Payables",
    groupAr: "3. الموردون والذمم الدائنة",
    title: "Aged Creditors",
    titleAr: "أعمار الدائنين",
    desc: "Unpaid supplier balances broken down by overdue buckets.",
    descAr: "توزيع مستحقات الموردين حسب فترات التأخير.",
  },
  {
    key: "supplier-payments",
    group: "3. Suppliers & Payables",
    groupAr: "3. الموردون والذمم الدائنة",
    title: "Supplier Payments",
    titleAr: "مدفوعات الموردين",
    desc: "Outgoing payments to suppliers across payment methods.",
    descAr: "سجل المدفوعات الصادرة للموردين.",
  },

  // 4) Purchase Documents & Tax
  {
    key: "purchase-invoices",
    group: "4. Purchase Documents & Tax",
    groupAr: "4. مستندات المشتريات والضريبة",
    title: "Purchase Invoices Register",
    titleAr: "سجل فواتير المشتريات",
    desc: "Detailed supplier bills with VAT, paid amount, and balance.",
    descAr: "تفصيل فواتير الموردين والضريبة والمبالغ المسددة.",
  },
  {
    key: "debit-notes-report",
    group: "4. Purchase Documents & Tax",
    groupAr: "4. مستندات المشتريات والضريبة",
    title: "Debit Notes Report",
    titleAr: "تقرير الإشعارات المدينة",
    desc: "Supplier debit notes and input VAT adjustments.",
    descAr: "الإشعارات المدينة وتعديلات ضريبة المدخلات.",
  },
  {
    key: "purchase-refunds-report",
    group: "4. Purchase Documents & Tax",
    groupAr: "4. مستندات المشتريات والضريبة",
    title: "Purchase Refunds Report",
    titleAr: "تقرير مرتجعات المشتريات",
    desc: "Refunds received back from suppliers.",
    descAr: "المبالغ المستردة من الموردين.",
  },
  {
    key: "purchase-tax-summary",
    group: "4. Purchase Documents & Tax",
    groupAr: "4. مستندات المشتريات والضريبة",
    title: "Input VAT Summary",
    titleAr: "ملخص ضريبة المدخلات",
    desc: "Recoverable input VAT from purchase bills less debit notes.",
    descAr: "ضريبة القيمة المضافة للمدخلات بعد خصم الإشعارات المدينة.",
  },
];

export async function buildPurchasesReport(params: {
  workspaceId: string;
  currency: string;
  requestedReport: string;
  from: string;
  to: string;
}) {
  const { workspaceId, currency: curr, requestedReport, from, to } = params;
  const activeReport =
    PURCHASES_REPORT_OPTIONS.find((o) => o.key === requestedReport)?.key ??
    PURCHASES_REPORT_OPTIONS[0].key;

  const [suppliers, allInvoices, allPayments, allDebitNotes, allRefunds, products] =
    await Promise.all([
      prisma.supplier.findMany({
        where: { workspaceId },
        orderBy: [{ name: "asc" }],
      }),
      prisma.purchaseInvoice.findMany({
        where: { workspaceId },
        include: {
          supplier: { select: { id: true, name: true, supplierCode: true } },
          items: true,
        },
        orderBy: [{ issueDate: "desc" }],
      }),
      prisma.supplierPayment.findMany({
        where: { workspaceId },
        include: {
          supplier: { select: { name: true } },
          purchaseInvoice: { select: { invoiceNumber: true } },
        },
        orderBy: [{ paymentDate: "desc" }],
      }),
      prisma.debitNote.findMany({
        where: { workspaceId },
        include: {
          supplier: { select: { name: true } },
          purchaseInvoice: { select: { invoiceNumber: true } },
        },
        orderBy: [{ issueDate: "desc" }],
      }),
      prisma.purchaseRefund.findMany({
        where: { workspaceId },
        include: { supplier: { select: { name: true } } },
        orderBy: [{ refundDate: "desc" }],
      }),
      prisma.product.findMany({
        where: { workspaceId },
        select: { id: true, name: true, category: true },
      }),
    ]);

  const invoices = allInvoices.filter((i) => inDateRange(i.issueDate, from, to));
  const payments = allPayments.filter((p) => inDateRange(p.paymentDate, from, to));
  const debitNotes = allDebitNotes.filter((d) => inDateRange(d.issueDate, from, to));
  const refunds = allRefunds.filter((r) => inDateRange(r.refundDate, from, to));

  const totalPurchased = invoices.reduce((s, i) => s + Number(i.total), 0);
  const totalPaid = payments
    .filter((p) => p.status === "COMPLETED")
    .reduce((s, p) => s + Number(p.amount), 0);
  const totalDn = debitNotes.reduce((s, d) => s + Number(d.total), 0);
  const payablesDue = Math.max(0, totalPurchased - totalPaid - totalDn);

  const kpis: AccountingReportKpi[] = [
    { label: "Total Purchases", labelAr: "إجمالي المشتريات", value: `${totalPurchased.toFixed(2)} ${curr}`, sub: `${invoices.length} bills`, tone: "blue" },
    { label: "Supplier Payments", labelAr: "مدفوعات الموردين", value: `${totalPaid.toFixed(2)} ${curr}`, tone: "emerald" },
    { label: "Payables Balance Due", labelAr: "الذمم الدائنة المستحقة", value: `${payablesDue.toFixed(2)} ${curr}`, tone: "rose" },
    { label: "Active Suppliers", labelAr: "الموردون النشطون", value: String(suppliers.filter((s) => s.isActive).length), tone: "default" },
  ];

  let chartSeries: Array<{ label: string; value: number }> = [];
  let columns: string[] = [];
  let rows: string[][] = [];

  if (activeReport === "purchases-by-supplier" || activeReport === "suppliers-balance") {
    const map = new Map<string, { code: string; name: string; open: number; count: number; billed: number; paid: number; credits: number }>();
    for (const s of suppliers) {
      map.set(s.id, { code: s.supplierCode, name: s.name, open: Number(s.openingBalance), count: 0, billed: 0, paid: 0, credits: 0 });
    }
    for (const inv of invoices) {
      const e = map.get(inv.supplierId) ?? { code: inv.supplier.supplierCode, name: inv.supplier.name, open: 0, count: 0, billed: 0, paid: 0, credits: 0 };
      e.count += 1;
      e.billed += Number(inv.total);
      map.set(inv.supplierId, e);
    }
    for (const p of payments) {
      if (p.status !== "COMPLETED") continue;
      const e = map.get(p.supplierId);
      if (e) e.paid += Number(p.amount);
    }
    for (const d of debitNotes) {
      const e = map.get(d.supplierId);
      if (e) e.credits += Number(d.total);
    }
    for (const r of refunds) {
      const e = map.get(r.supplierId);
      if (e) e.credits += Number(r.amount);
    }
    columns = ["Code", "Supplier", "Opening", "Bills", "Total Billed", "Paid", "Credits", "Balance Due"];
    rows = Array.from(map.values())
      .sort((a, b) => b.billed - a.billed)
      .map((s) => [
        s.code,
        s.name,
        s.open.toFixed(2),
        String(s.count),
        s.billed.toFixed(2),
        s.paid.toFixed(2),
        s.credits.toFixed(2),
        (s.open + s.billed - s.paid - s.credits).toFixed(2),
      ]);
    chartSeries = rows.slice(0, 8).map((r) => ({ label: r[1], value: Number(r[4]) }));
  } else if (activeReport === "purchases-by-product") {
    const itemsMap = new Map<string, { desc: string; qty: number; total: number }>();
    for (const inv of invoices) {
      for (const it of inv.items) {
        const e = itemsMap.get(it.description) ?? { desc: it.description, qty: 0, total: 0 };
        e.qty += Number(it.quantity);
        e.total += Number(it.quantity) * Number(it.unitCost);
        itemsMap.set(it.description, e);
      }
    }
    const tot = Array.from(itemsMap.values()).reduce((s, x) => s + x.total, 0);
    columns = ["Product / Description", "Qty Purchased", "Avg Cost", "Net Spend", "Share %"];
    rows = Array.from(itemsMap.values())
      .sort((a, b) => b.total - a.total)
      .map((x) => [
        x.desc,
        x.qty.toFixed(2),
        (x.qty > 0 ? x.total / x.qty : 0).toFixed(2),
        x.total.toFixed(2),
        tot > 0 ? `${((x.total / tot) * 100).toFixed(1)}%` : "0.0%",
      ]);
    chartSeries = rows.slice(0, 8).map((r) => ({ label: r[0], value: Number(r[3]) }));
  } else if (activeReport === "purchases-by-category") {
    const catByProdId = new Map(products.map((p) => [p.id, p.category || "Uncategorized"]));
    const catByName = new Map(products.map((p) => [p.name.toLowerCase(), p.category || "Uncategorized"]));
    const map = new Map<string, { cat: string; lines: number; spend: number }>();
    for (const inv of invoices) {
      for (const it of inv.items) {
        const cat =
          (it.productId && catByProdId.get(it.productId)) ||
          catByName.get(it.description.toLowerCase()) ||
          "Uncategorized";
        const e = map.get(cat) ?? { cat, lines: 0, spend: 0 };
        e.lines += 1;
        e.spend += Number(it.quantity) * Number(it.unitCost);
        map.set(cat, e);
      }
    }
    const tot = Array.from(map.values()).reduce((s, x) => s + x.spend, 0);
    columns = ["Category", "Line Items", "Net Spend", "Share %"];
    rows = Array.from(map.values())
      .sort((a, b) => b.spend - a.spend)
      .map((c) => [c.cat, String(c.lines), c.spend.toFixed(2), tot > 0 ? `${((c.spend / tot) * 100).toFixed(1)}%` : "0.0%"]);
    chartSeries = rows.map((r) => ({ label: r[0], value: Number(r[2]) }));
  } else if (activeReport === "purchases-by-status") {
    const map = new Map<string, { status: string; count: number; total: number; paid: number }>();
    for (const inv of invoices) {
      const e = map.get(inv.status) ?? { status: inv.status, count: 0, total: 0, paid: 0 };
      e.count += 1;
      e.total += Number(inv.total);
      e.paid += Number(inv.paidAmount);
      map.set(inv.status, e);
    }
    columns = ["Status", "Bills Count", "Total Billed", "Paid", "Balance Due"];
    rows = Array.from(map.values()).map((s) => [s.status, String(s.count), s.total.toFixed(2), s.paid.toFixed(2), (s.total - s.paid).toFixed(2)]);
    chartSeries = rows.map((r) => ({ label: r[0], value: Number(r[2]) }));
  } else if (
    activeReport === "purchases-daily" ||
    activeReport === "purchases-weekly" ||
    activeReport === "purchases-monthly" ||
    activeReport === "purchases-yearly"
  ) {
    const mode = activeReport.replace("purchases-", "") as "daily" | "weekly" | "monthly" | "yearly";
    const buckets = new Map<string, { p: string; count: number; sub: number; tax: number; total: number }>();
    for (const inv of invoices) {
      const k = periodicKey(inv.issueDate, mode);
      const cur = buckets.get(k) ?? { p: k, count: 0, sub: 0, tax: 0, total: 0 };
      cur.count += 1;
      cur.sub += Number(inv.subtotal);
      cur.tax += Number(inv.taxAmount);
      cur.total += Number(inv.total);
      buckets.set(k, cur);
    }
    const sorted = Array.from(buckets.values()).sort((a, b) => b.p.localeCompare(a.p));
    columns = ["Period", "Bills Count", "Net Purchases", "VAT", "Gross Total"];
    rows = sorted.map((b) => [b.p, String(b.count), b.sub.toFixed(2), b.tax.toFixed(2), b.total.toFixed(2)]);
    chartSeries = [...sorted].reverse().slice(-10).map((b) => ({ label: b.p, value: Number(b.total.toFixed(2)) }));
  } else if (activeReport === "suppliers-list") {
    columns = ["Code", "Supplier Name", "Phone", "Email", "VAT #", "Terms (Days)", "Status"];
    rows = suppliers.map((s) => [
      s.supplierCode,
      s.name,
      s.phone || "—",
      s.email || "—",
      s.vatNumber || "—",
      String(s.paymentTerms),
      s.isActive ? "Active" : "Inactive",
    ]);
  } else if (activeReport === "aged-creditors") {
    const buckets = new Map<string, { name: string; current: number; d30: number; d60: number; d90: number; d90p: number }>();
    for (const inv of invoices) {
      const due = Number(inv.total) - Number(inv.paidAmount);
      if (due <= 0) continue;
      const e = buckets.get(inv.supplierId) ?? { name: inv.supplier.name, current: 0, d30: 0, d60: 0, d90: 0, d90p: 0 };
      e[agingBucket(inv.dueDate)] += due;
      buckets.set(inv.supplierId, e);
    }
    columns = ["Supplier", "Current", "1-30 Days", "31-60 Days", "61-90 Days", "90+ Days", "Total Due"];
    rows = Array.from(buckets.values()).map((r) => {
      const tot = r.current + r.d30 + r.d60 + r.d90 + r.d90p;
      return [r.name, r.current.toFixed(2), r.d30.toFixed(2), r.d60.toFixed(2), r.d90.toFixed(2), r.d90p.toFixed(2), tot.toFixed(2)];
    });
    chartSeries = rows.slice(0, 8).map((r) => ({ label: r[0], value: Number(r[6]) }));
  } else if (activeReport === "supplier-payments") {
    columns = ["Payment #", "Supplier", "Invoice #", "Date", "Method", "Amount", "Status"];
    rows = payments.map((p) => [
      p.paymentNumber,
      p.supplier.name,
      p.purchaseInvoice?.invoiceNumber ?? "—",
      p.paymentDate.toISOString().slice(0, 10),
      p.paymentMethod,
      Number(p.amount).toFixed(2),
      p.status,
    ]);
  } else if (activeReport === "purchase-invoices") {
    columns = ["Bill #", "Supplier", "Issue Date", "Due Date", "VAT", "Total", "Paid", "Balance", "Status"];
    rows = invoices.map((i) => [
      i.invoiceNumber,
      i.supplier.name,
      i.issueDate.toISOString().slice(0, 10),
      i.dueDate.toISOString().slice(0, 10),
      Number(i.taxAmount).toFixed(2),
      Number(i.total).toFixed(2),
      Number(i.paidAmount).toFixed(2),
      (Number(i.total) - Number(i.paidAmount)).toFixed(2),
      i.status,
    ]);
  } else if (activeReport === "debit-notes-report") {
    columns = ["Debit Note #", "Supplier", "Bill #", "Date", "Subtotal", "VAT", "Total", "Status"];
    rows = debitNotes.map((d) => [
      d.debitNoteNumber,
      d.supplier.name,
      d.purchaseInvoice?.invoiceNumber ?? "—",
      d.issueDate.toISOString().slice(0, 10),
      Number(d.subtotal).toFixed(2),
      Number(d.taxAmount).toFixed(2),
      Number(d.total).toFixed(2),
      d.status,
    ]);
  } else if (activeReport === "purchase-refunds-report") {
    columns = ["Refund #", "Supplier", "Date", "Method", "Amount", "Status"];
    rows = refunds.map((r) => [
      r.refundNumber,
      r.supplier.name,
      r.refundDate.toISOString().slice(0, 10),
      r.paymentMethod,
      Number(r.amount).toFixed(2),
      r.paymentStatus,
    ]);
  } else {
    const purSub = invoices.reduce((s, i) => s + Number(i.subtotal), 0);
    const purTax = invoices.reduce((s, i) => s + Number(i.taxAmount), 0);
    const dnSub = debitNotes.reduce((s, d) => s + Number(d.subtotal), 0);
    const dnTax = debitNotes.reduce((s, d) => s + Number(d.taxAmount), 0);
    columns = ["Tax Source", "Docs", "Taxable Base", "Input VAT"];
    rows = [
      ["Purchase Invoices", String(invoices.length), purSub.toFixed(2), purTax.toFixed(2)],
      ["Debit Notes (Reversal)", String(debitNotes.length), (-dnSub).toFixed(2), (-dnTax).toFixed(2)],
      ["Net Recoverable Input VAT", String(invoices.length + debitNotes.length), (purSub - dnSub).toFixed(2), (purTax - dnTax).toFixed(2)],
    ];
    chartSeries = [
      { label: "Purchases Input VAT", value: Number(purTax.toFixed(2)) },
      { label: "Debit Note Reversal", value: Number(dnTax.toFixed(2)) },
    ];
  }

  return {
    sectionTitle: "Purchases Reports",
    sectionTitleAr: "تقارير المشتريات",
    options: PURCHASES_REPORT_OPTIONS,
    activeReport,
    kpis,
    columns,
    rows,
    chartSeries,
  };
}

/* ========================================================================== */
/* 3. CLIENTS REPORTS                                                         */
/* ========================================================================== */

export const CLIENTS_REPORT_OPTIONS: AccountingReportOption[] = [
  // 1) Balances & Statements
  {
    key: "clients-balance",
    group: "1. Client Balances & Statements",
    groupAr: "1. أرصدة وكشوف العملاء",
    title: "Clients Balance & Statements",
    titleAr: "أرصدة العملاء",
    desc: "Total invoiced, payments received, credit notes, and balance due per client.",
    descAr: "الفواتير والتحصيل والإشعارات الدائنة والمتبقي لكل عميل.",
  },
  {
    key: "clients-statement",
    group: "1. Client Balances & Statements",
    groupAr: "1. أرصدة وكشوف العملاء",
    title: "Client Ledger Transactions",
    titleAr: "حركات كشف حساب العملاء",
    desc: "Chronological client invoices, payments, and credit notes.",
    descAr: "سجل الحركات التفصيلي من فواتير ومدفوعات وإشعارات دائنة.",
  },
  {
    key: "top-clients",
    group: "1. Client Balances & Statements",
    groupAr: "1. أرصدة وكشوف العملاء",
    title: "Top Clients Ranking",
    titleAr: "كبار العملاء",
    desc: "Clients ranked by billed revenue and collection percentage.",
    descAr: "ترتيب العملاء حسب أعلى مبيعات ونسبة التحصيل.",
  },

  // 2) Aged Receivables & Credit
  {
    key: "aged-receivables",
    group: "2. Aged Receivables & Credit",
    groupAr: "2. أعمار الديون والائتمان",
    title: "Aged Receivables",
    titleAr: "أعمار الديون",
    desc: "Open client receivables segmented by days overdue.",
    descAr: "الذمم المدينة موزعة حسب فترات التأخير.",
  },
  {
    key: "overdue-invoices",
    group: "2. Aged Receivables & Credit",
    groupAr: "2. أعمار الديون والائتمان",
    title: "Overdue Invoices",
    titleAr: "الفواتير المتأخرة",
    desc: "Unpaid invoices past their due date with days overdue.",
    descAr: "الفواتير غير المسددة التي تجاوزت تاريخ الاستحقاق.",
  },
  {
    key: "credit-utilization",
    group: "2. Aged Receivables & Credit",
    groupAr: "2. أعمار الديون والائتمان",
    title: "Client Payment Terms Overview",
    titleAr: "ملخص شروط الدفع للعملاء",
    desc: "Payment terms, current balance, and overdue exposure per client.",
    descAr: "شروط السداد والرصيد المفتوح والمتأخر لكل عميل.",
  },

  // 3) Client Payments & Receipts
  {
    key: "client-payments",
    group: "3. Client Payments & Receipts",
    groupAr: "3. مدفوعات وتحصيلات العملاء",
    title: "Client Payments Register",
    titleAr: "سجل مدفوعات العملاء",
    desc: "Detailed customer receipts linked to sales invoices.",
    descAr: "تفصيل إيصالات التحصيل المرتبطة بالفواتير.",
  },
  {
    key: "payments-by-method",
    group: "3. Client Payments & Receipts",
    groupAr: "3. مدفوعات وتحصيلات العملاء",
    title: "Collections by Method",
    titleAr: "التحصيلات حسب وسيلة الدفع",
    desc: "Customer payments grouped by Cash, Bank Transfer, and Card.",
    descAr: "توزيع تحصيلات العملاء حسب وسيلة الدفع.",
  },
  {
    key: "payments-monthly",
    group: "3. Client Payments & Receipts",
    groupAr: "3. مدفوعات وتحصيلات العملاء",
    title: "Monthly Client Collections",
    titleAr: "التحصيلات الشهرية من العملاء",
    desc: "Monthly cash inflows from client payments.",
    descAr: "التحصيلات النقدية الشهرية من العملاء.",
  },

  // 4) Client Directory & Segmentation
  {
    key: "clients-directory",
    group: "4. Directory & Segmentation",
    groupAr: "4. دليل وشرائح العملاء",
    title: "Clients Directory",
    titleAr: "دليل العملاء",
    desc: "Full contact directory, VAT numbers, CR numbers, and cities.",
    descAr: "بيانات التواصل والرقم الضريبي والسجل التجاري والمدن.",
  },
  {
    key: "clients-by-type",
    group: "4. Directory & Segmentation",
    groupAr: "4. دليل وشرائح العملاء",
    title: "Clients by Type (B2B / Individual)",
    titleAr: "العملاء حسب النوع",
    desc: "Business vs. Individual client comparison.",
    descAr: "مقارنة عملاء الشركات والأفراد.",
  },
  {
    key: "clients-by-city",
    group: "4. Directory & Segmentation",
    groupAr: "4. دليل وشرائح العملاء",
    title: "Clients by City",
    titleAr: "العملاء حسب المدينة",
    desc: "Client counts and revenue by geographic city.",
    descAr: "توزيع العملاء والمبيعات حسب المدينة.",
  },
];

export async function buildClientsReport(params: {
  workspaceId: string;
  currency: string;
  requestedReport: string;
  from: string;
  to: string;
}) {
  const { workspaceId, currency: curr, requestedReport, from, to } = params;
  const activeReport =
    CLIENTS_REPORT_OPTIONS.find((o) => o.key === requestedReport)?.key ??
    CLIENTS_REPORT_OPTIONS[0].key;

  const [clients, allInvoices, allPayments, allCreditNotes] = await Promise.all([
    prisma.client.findMany({
      where: { workspaceId },
      orderBy: [{ name: "asc" }],
    }),
    prisma.invoice.findMany({
      where: { workspaceId },
      include: { client: { select: { name: true, clientCode: true } } },
      orderBy: [{ issueDate: "desc" }],
    }),
    prisma.clientPayment.findMany({
      where: { workspaceId },
      include: { client: { select: { name: true } }, invoice: { select: { invoiceNumber: true } } },
      orderBy: [{ paymentDate: "desc" }],
    }),
    prisma.creditNote.findMany({
      where: { workspaceId },
      include: { client: { select: { name: true } } },
      orderBy: [{ issueDate: "desc" }],
    }),
  ]);

  const invoices = allInvoices.filter((i) => inDateRange(i.issueDate, from, to));
  const payments = allPayments.filter((p) => inDateRange(p.paymentDate, from, to));
  const creditNotes = allCreditNotes.filter((c) => inDateRange(c.issueDate, from, to));

  const totalBilled = invoices.reduce((s, i) => s + Number(i.total), 0);
  const totalPaid = payments
    .filter((p) => p.status === "COMPLETED")
    .reduce((s, p) => s + Number(p.amount), 0);
  const totalCredited = creditNotes.reduce((s, c) => s + Number(c.total), 0);
  const due = Math.max(0, totalBilled - totalPaid - totalCredited);

  const kpis: AccountingReportKpi[] = [
    { label: "Total Clients", labelAr: "إجمالي العملاء", value: String(clients.length), sub: `${clients.filter((c) => c.isActive).length} active`, tone: "blue" },
    { label: "Total Billed", labelAr: "إجمالي الفوترة", value: `${totalBilled.toFixed(2)} ${curr}`, tone: "default" },
    { label: "Payments Received", labelAr: "المتحصلات", value: `${totalPaid.toFixed(2)} ${curr}`, tone: "emerald" },
    { label: "Receivable Due", labelAr: "الذمم المدينة المستحقة", value: `${due.toFixed(2)} ${curr}`, tone: "amber" },
  ];

  let chartSeries: Array<{ label: string; value: number }> = [];
  let columns: string[] = [];
  let rows: string[][] = [];

  if (activeReport === "clients-balance" || activeReport === "top-clients") {
    const grouped = new Map<string, { code: string; name: string; type: string; count: number; billed: number; paid: number; credits: number }>();
    for (const c of clients) {
      grouped.set(c.id, { code: c.clientCode, name: c.name, type: c.type, count: 0, billed: 0, paid: 0, credits: 0 });
    }
    for (const inv of invoices) {
      const g = grouped.get(inv.clientId);
      if (g) {
        g.count += 1;
        g.billed += Number(inv.total);
      }
    }
    for (const p of payments) {
      if (p.status !== "COMPLETED") continue;
      const g = grouped.get(p.clientId);
      if (g) g.paid += Number(p.amount);
    }
    for (const cn of creditNotes) {
      const g = grouped.get(cn.clientId);
      if (g) g.credits += Number(cn.total);
    }
    const sorted = Array.from(grouped.values()).sort((a, b) => b.billed - a.billed);
    if (activeReport === "top-clients") {
      columns = ["Rank", "Code", "Client Name", "Invoices", "Total Revenue", "Collected", "Collection %"];
      rows = sorted.map((g, i) => [
        String(i + 1),
        g.code,
        g.name,
        String(g.count),
        g.billed.toFixed(2),
        g.paid.toFixed(2),
        g.billed > 0 ? `${Math.min(100, (g.paid / g.billed) * 100).toFixed(1)}%` : "0.0%",
      ]);
      chartSeries = sorted.slice(0, 8).map((g) => ({ label: g.name, value: Number(g.billed.toFixed(2)) }));
    } else {
      columns = ["Code", "Client", "Type", "Billed", "Paid", "Credit Notes", "Balance Due"];
      rows = sorted.map((g) => [g.code, g.name, g.type, g.billed.toFixed(2), g.paid.toFixed(2), g.credits.toFixed(2), (g.billed - g.paid - g.credits).toFixed(2)]);
      chartSeries = sorted.slice(0, 8).map((g) => ({ label: g.name, value: Number(g.billed.toFixed(2)) }));
    }
  } else if (activeReport === "clients-statement") {
    const ledger = [
      ...invoices.map((i) => ({ date: i.issueDate.toISOString().slice(0, 10), client: i.client.name, type: "Invoice", ref: i.invoiceNumber, debit: Number(i.total), credit: 0, status: i.status })),
      ...payments.map((p) => ({ date: p.paymentDate.toISOString().slice(0, 10), client: p.client.name, type: "Payment", ref: p.paymentNumber, debit: 0, credit: Number(p.amount), status: p.status })),
      ...creditNotes.map((c) => ({ date: c.issueDate.toISOString().slice(0, 10), client: c.client.name, type: "Credit Note", ref: c.creditNoteNumber, debit: 0, credit: Number(c.total), status: c.status })),
    ].sort((a, b) => b.date.localeCompare(a.date));
    columns = ["Date", "Client", "Doc Type", "Doc #", "Debit (+)", "Credit (-)", "Status"];
    rows = ledger.map((l) => [l.date, l.client, l.type, l.ref, l.debit.toFixed(2), l.credit.toFixed(2), l.status]);
  } else if (activeReport === "aged-receivables") {
    const buckets = new Map<string, { name: string; current: number; d30: number; d60: number; d90: number; d90p: number }>();
    for (const inv of invoices) {
      const open = Number(inv.total) - Number(inv.paidAmount);
      if (open <= 0) continue;
      const e = buckets.get(inv.clientId) ?? { name: inv.client.name, current: 0, d30: 0, d60: 0, d90: 0, d90p: 0 };
      e[agingBucket(inv.dueDate)] += open;
      buckets.set(inv.clientId, e);
    }
    columns = ["Client", "Current", "1-30 Days", "31-60 Days", "61-90 Days", "90+ Days", "Total Due"];
    rows = Array.from(buckets.values()).map((r) => {
      const tot = r.current + r.d30 + r.d60 + r.d90 + r.d90p;
      return [r.name, r.current.toFixed(2), r.d30.toFixed(2), r.d60.toFixed(2), r.d90.toFixed(2), r.d90p.toFixed(2), tot.toFixed(2)];
    });
    chartSeries = rows.slice(0, 8).map((r) => ({ label: r[0], value: Number(r[6]) }));
  } else if (activeReport === "overdue-invoices") {
    const now = Date.now();
    const overdue = invoices.filter((i) => Number(i.total) > Number(i.paidAmount) && i.dueDate.getTime() < now);
    columns = ["Invoice #", "Client", "Due Date", "Days Overdue", "Total", "Paid", "Balance Due"];
    rows = overdue.map((i) => {
      const days = Math.floor((now - i.dueDate.getTime()) / 86400000);
      return [
        i.invoiceNumber,
        i.client.name,
        i.dueDate.toISOString().slice(0, 10),
        String(days),
        Number(i.total).toFixed(2),
        Number(i.paidAmount).toFixed(2),
        (Number(i.total) - Number(i.paidAmount)).toFixed(2),
      ];
    });
  } else if (activeReport === "credit-utilization") {
    const now = Date.now();
    columns = ["Code", "Client", "Payment Terms", "Open Balance", "Overdue Balance", "Status"];
    rows = clients.map((c) => {
      const cInvs = invoices.filter((i) => i.clientId === c.id);
      const open = cInvs.reduce((s, i) => s + Math.max(0, Number(i.total) - Number(i.paidAmount)), 0);
      const ov = cInvs.filter((i) => i.dueDate.getTime() < now).reduce((s, i) => s + Math.max(0, Number(i.total) - Number(i.paidAmount)), 0);
      return [c.clientCode, c.name, `${c.paymentTerms} days`, open.toFixed(2), ov.toFixed(2), c.isActive ? "Active" : "Inactive"];
    });
  } else if (activeReport === "client-payments") {
    columns = ["Payment #", "Client", "Invoice #", "Date", "Method", "Amount", "Status"];
    rows = payments.map((p) => [
      p.paymentNumber,
      p.client.name,
      p.invoice?.invoiceNumber ?? "—",
      p.paymentDate.toISOString().slice(0, 10),
      p.paymentMethod,
      Number(p.amount).toFixed(2),
      p.status,
    ]);
  } else if (activeReport === "payments-by-method") {
    const map = new Map<string, { method: string; count: number; total: number }>();
    for (const p of payments) {
      if (p.status !== "COMPLETED") continue;
      const e = map.get(p.paymentMethod) ?? { method: p.paymentMethod, count: 0, total: 0 };
      e.count += 1;
      e.total += Number(p.amount);
      map.set(p.paymentMethod, e);
    }
    columns = ["Payment Method", "Count", "Total Collected", "Share %"];
    rows = Array.from(map.values()).map((m) => [
      m.method,
      String(m.count),
      m.total.toFixed(2),
      totalPaid > 0 ? `${((m.total / totalPaid) * 100).toFixed(1)}%` : "0.0%",
    ]);
    chartSeries = rows.map((r) => ({ label: r[0], value: Number(r[2]) }));
  } else if (activeReport === "payments-monthly") {
    const map = new Map<string, { m: string; count: number; total: number }>();
    for (const p of payments) {
      if (p.status !== "COMPLETED") continue;
      const m = p.paymentDate.toISOString().slice(0, 7);
      const e = map.get(m) ?? { m, count: 0, total: 0 };
      e.count += 1;
      e.total += Number(p.amount);
      map.set(m, e);
    }
    const sorted = Array.from(map.values()).sort((a, b) => b.m.localeCompare(a.m));
    columns = ["Month", "Payments Count", "Total Collected"];
    rows = sorted.map((x) => [x.m, String(x.count), x.total.toFixed(2)]);
    chartSeries = [...sorted].reverse().map((x) => ({ label: x.m, value: Number(x.total.toFixed(2)) }));
  } else if (activeReport === "clients-by-type") {
    const map = new Map<string, { type: string; count: number; active: number; billed: number; due: number }>();
    for (const c of clients) {
      const e = map.get(c.type) ?? { type: c.type, count: 0, active: 0, billed: 0, due: 0 };
      e.count += 1;
      if (c.isActive) e.active += 1;
      const cInvs = invoices.filter((i) => i.clientId === c.id);
      e.billed += cInvs.reduce((s, i) => s + Number(i.total), 0);
      e.due += cInvs.reduce((s, i) => s + Math.max(0, Number(i.total) - Number(i.paidAmount)), 0);
      map.set(c.type, e);
    }
    columns = ["Client Type", "Clients", "Active", "Total Invoiced", "Balance Due"];
    rows = Array.from(map.values()).map((t) => [t.type, String(t.count), String(t.active), t.billed.toFixed(2), t.due.toFixed(2)]);
    chartSeries = rows.map((r) => ({ label: r[0], value: Number(r[3]) }));
  } else if (activeReport === "clients-by-city") {
    const map = new Map<string, { city: string; count: number; billed: number; paid: number }>();
    for (const c of clients) {
      const city = c.city || "Unspecified";
      const e = map.get(city) ?? { city, count: 0, billed: 0, paid: 0 };
      e.count += 1;
      const cInvs = invoices.filter((i) => i.clientId === c.id);
      e.billed += cInvs.reduce((s, i) => s + Number(i.total), 0);
      e.paid += cInvs.reduce((s, i) => s + Number(i.paidAmount), 0);
      map.set(city, e);
    }
    columns = ["City", "Clients Count", "Total Invoiced", "Paid"];
    rows = Array.from(map.values())
      .sort((a, b) => b.billed - a.billed)
      .map((x) => [x.city, String(x.count), x.billed.toFixed(2), x.paid.toFixed(2)]);
    chartSeries = rows.slice(0, 8).map((r) => ({ label: r[0], value: Number(r[2]) }));
  } else {
    columns = ["Code", "Client Name", "Type", "Phone", "Email", "VAT #", "CR #", "City", "Status"];
    rows = clients.map((c) => [
      c.clientCode,
      c.name,
      c.type,
      c.phone || "—",
      c.email || "—",
      c.vatNumber || "—",
      c.crNumber || "—",
      c.city || "—",
      c.isActive ? "Active" : "Inactive",
    ]);
  }

  return {
    sectionTitle: "Clients Reports",
    sectionTitleAr: "تقارير العملاء",
    options: CLIENTS_REPORT_OPTIONS,
    activeReport,
    kpis,
    columns,
    rows,
    chartSeries,
  };
}

/* ========================================================================== */
/* 4. STORE / INVENTORY REPORTS                                               */
/* ========================================================================== */

export const STORE_REPORT_OPTIONS: AccountingReportOption[] = [
  // 1) Stock Valuation & Levels
  {
    key: "stock-valuation",
    group: "1. Stock Valuation & Levels",
    groupAr: "1. تقييم ومستويات المخزون",
    title: "Stock Valuation Summary",
    titleAr: "ملخص تقييم المخزون",
    desc: "On-hand quantities, cost value, retail value, and potential gross margin.",
    descAr: "الكميات المتاحة وقيمة التكلفة وقيمة البيع والهامش المتوقع.",
  },
  {
    key: "stock-by-category",
    group: "1. Stock Valuation & Levels",
    groupAr: "1. تقييم ومستويات المخزون",
    title: "Stock Value by Category",
    titleAr: "قيمة المخزون حسب التصنيف",
    desc: "Inventory qty, cost, and retail value grouped by category.",
    descAr: "الكميات وقيمة المخزون مجمعة حسب الفئة.",
  },
  {
    key: "low-stock",
    group: "1. Stock Valuation & Levels",
    groupAr: "1. تقييم ومستويات المخزون",
    title: "Low Stock Alerts",
    titleAr: "تنبيهات انخفاض المخزون",
    desc: "Products at or below their minimum stock alert threshold.",
    descAr: "المنتجات التي وصلت لحد إعادة الطلب.",
  },
  {
    key: "out-of-stock",
    group: "1. Stock Valuation & Levels",
    groupAr: "1. تقييم ومستويات المخزون",
    title: "Out-of-Stock Items",
    titleAr: "الأصناف النافدة",
    desc: "Products currently at zero or negative stock quantity.",
    descAr: "المنتجات ذات الرصيد الصفري في المخزون.",
  },
  {
    key: "services-catalog",
    group: "1. Stock Valuation & Levels",
    groupAr: "1. تقييم ومستويات المخزون",
    title: "Services & Non-Stock Items",
    titleAr: "الخدمات والأصناف غير المخزنية",
    desc: "Active non-inventory services with pricing and VAT rates.",
    descAr: "قائمة الخدمات وأسعار البيع ونسب الضريبة.",
  },

  // 2) Warehouses & Staff Access
  {
    key: "warehouses-summary",
    group: "2. Warehouses & Staff Access",
    groupAr: "2. المستودعات وصلاحيات الموظفين",
    title: "Warehouses Overview",
    titleAr: "ملخص المستودعات",
    desc: "Active warehouses, managers, primary status, and assigned staff count.",
    descAr: "المستودعات النشطة والمدراء وعدد الموظفين المعينين.",
  },
  {
    key: "warehouse-staff",
    group: "2. Warehouses & Staff Access",
    groupAr: "2. المستودعات وصلاحيات الموظفين",
    title: "Employee Warehouse Assignments",
    titleAr: "ربط الموظفين بالمستودعات",
    desc: "Employees assigned to default warehouses and their department.",
    descAr: "الموظفون المعينون على المستودعات وأقسامهم.",
  },

  // 3) Requisitions & Movements
  {
    key: "requisitions-history",
    group: "3. Requisitions & Movements",
    groupAr: "3. الأذون والحركات المخزنية",
    title: "All Requisitions Register",
    titleAr: "سجل الأذون المخزنية",
    desc: "Complete register of inbound, outbound, and transfer requisitions.",
    descAr: "السجل الكامل لطلبات الإضافة والصرف والتحويل.",
  },
  {
    key: "inbound-requisitions",
    group: "3. Requisitions & Movements",
    groupAr: "3. الأذون والحركات المخزنية",
    title: "Inbound Requisitions",
    titleAr: "أذون الإضافة (الوارد)",
    desc: "Stock receiving requisitions into warehouses.",
    descAr: "حركات استلام وإضافة المخزون.",
  },
  {
    key: "outbound-requisitions",
    group: "3. Requisitions & Movements",
    groupAr: "3. الأذون والحركات المخزنية",
    title: "Outbound Requisitions",
    titleAr: "أذون الصرف (الصادر)",
    desc: "Stock dispatch and issue requisitions.",
    descAr: "حركات صرف وإخراج المخزون.",
  },
  {
    key: "transfer-requisitions",
    group: "3. Requisitions & Movements",
    groupAr: "3. الأذون والحركات المخزنية",
    title: "Warehouse Transfers",
    titleAr: "التحويلات بين المستودعات",
    desc: "Inter-warehouse transfer requisitions.",
    descAr: "عمليات نقل المخزون بين المستودعات.",
  },

  // 4) Requisitions Periodic
  {
    key: "requisitions-daily",
    group: "4. Stock Movement Periodic",
    groupAr: "4. تقارير الحركة المخزنية الدورية",
    title: "Daily Stock Movements",
    titleAr: "الحركة المخزنية اليومية",
    desc: "Daily requisition counts grouped by date.",
    descAr: "عدد الحركات والأصناف المخزنية يومياً.",
  },
  {
    key: "requisitions-monthly",
    group: "4. Stock Movement Periodic",
    groupAr: "4. تقارير الحركة المخزنية الدورية",
    title: "Monthly Stock Movements",
    titleAr: "الحركة المخزنية الشهرية",
    desc: "Monthly requisition volume across warehouses.",
    descAr: "حجم الحركات المخزنية شهرياً.",
  },

  // 5) Stocktaking & Audit
  {
    key: "stocktaking-history",
    group: "5. Stocktaking & Audit",
    groupAr: "5. الجرد والمراجعة",
    title: "Stocktaking Sessions",
    titleAr: "سجل جلسات الجرد",
    desc: "Physical count sessions, warehouses, and completion status.",
    descAr: "جلسات الجرد الفعلي للمخزون وحالتها.",
  },
  {
    key: "stocktaking-variances",
    group: "5. Stocktaking & Audit",
    groupAr: "5. الجرد والمراجعة",
    title: "Stocktaking Variances",
    titleAr: "فروقات الجرد المخزني",
    desc: "Item-level comparison of system quantity vs. physical counted quantity.",
    descAr: "مقارنة كمية النظام بالكمية الفعلية وفروقات الجرد.",
  },
];

export async function buildStoreReport(params: {
  workspaceId: string;
  currency: string;
  requestedReport: string;
  from: string;
  to: string;
}) {
  const { workspaceId, currency: curr, requestedReport, from, to } = params;
  const activeReport =
    STORE_REPORT_OPTIONS.find((o) => o.key === requestedReport)?.key ??
    STORE_REPORT_OPTIONS[0].key;

  const [products, warehouses, allRequisitions, allStocktakings, assignedEmployees] =
    await Promise.all([
      prisma.product.findMany({
        where: { workspaceId },
        orderBy: [{ name: "asc" }],
      }),
      prisma.warehouse.findMany({
        where: { workspaceId },
        orderBy: [{ isPrimary: "desc" }, { code: "asc" }],
      }),
      prisma.requisition.findMany({
        where: { workspaceId },
        include: { _count: { select: { items: true } } },
        orderBy: [{ requisitionDate: "desc" }],
      }),
      prisma.stocktaking.findMany({
        where: { workspaceId },
        include: { items: true },
        orderBy: [{ stocktakingDate: "desc" }],
      }),
      prisma.employee.findMany({
        where: { workspaceId, defaultWarehouseId: { not: null } },
        include: { defaultWarehouse: { select: { id: true, code: true, name: true } } },
        orderBy: [{ fullName: "asc" }],
      }),
    ]);

  const requisitions = allRequisitions.filter((r) =>
    inDateRange(r.requisitionDate, from, to)
  );
  const stocktakings = allStocktakings.filter((s) =>
    inDateRange(s.stocktakingDate, from, to)
  );

  const physicalProducts = products.filter((p) => p.type === "PRODUCT");
  const services = products.filter((p) => p.type !== "PRODUCT");
  const totalCostVal = physicalProducts.reduce(
    (s, p) => s + Number(p.stockQty) * Number(p.costPrice),
    0
  );
  const totalRetailVal = physicalProducts.reduce(
    (s, p) => s + Number(p.stockQty) * Number(p.sellingPrice),
    0
  );
  const lowStock = physicalProducts.filter(
    (p) => Number(p.stockQty) <= Number(p.lowStockAlert)
  );

  const kpis: AccountingReportKpi[] = [
    { label: "Total Catalog Items", labelAr: "إجمالي الأصناف", value: String(products.length), sub: `${physicalProducts.length} products · ${services.length} services`, tone: "blue" },
    { label: "Inventory Cost Value", labelAr: "قيمة المخزون بالتكلفة", value: `${totalCostVal.toFixed(2)} ${curr}`, tone: "default" },
    { label: "Estimated Retail Value", labelAr: "القيمة البيعية المقدرة", value: `${totalRetailVal.toFixed(2)} ${curr}`, tone: "emerald" },
    { label: "Low Stock Alerts", labelAr: "تنبيهات نقص المخزون", value: String(lowStock.length), tone: lowStock.length > 0 ? "rose" : "emerald" },
  ];

  let chartSeries: Array<{ label: string; value: number }> = [];
  let columns: string[] = [];
  let rows: string[][] = [];

  if (activeReport === "stock-valuation") {
    columns = ["Code", "Product", "Category", "Unit", "On Hand", "Cost Price", "Selling Price", "Cost Value", "Retail Value"];
    rows = physicalProducts.map((p) => {
      const qty = Number(p.stockQty);
      return [
        p.code,
        p.name,
        p.category || "—",
        p.unit,
        qty.toFixed(2),
        Number(p.costPrice).toFixed(2),
        Number(p.sellingPrice).toFixed(2),
        (qty * Number(p.costPrice)).toFixed(2),
        (qty * Number(p.sellingPrice)).toFixed(2),
      ];
    });
    chartSeries = physicalProducts
      .map((p) => ({ label: p.name, value: Number((Number(p.stockQty) * Number(p.costPrice)).toFixed(2)) }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 8);
  } else if (activeReport === "stock-by-category") {
    const map = new Map<string, { cat: string; count: number; qty: number; costVal: number; retailVal: number }>();
    for (const p of physicalProducts) {
      const cat = p.category || "Uncategorized";
      const e = map.get(cat) ?? { cat, count: 0, qty: 0, costVal: 0, retailVal: 0 };
      const q = Number(p.stockQty);
      e.count += 1;
      e.qty += q;
      e.costVal += q * Number(p.costPrice);
      e.retailVal += q * Number(p.sellingPrice);
      map.set(cat, e);
    }
    columns = ["Category", "Products", "Total Qty", "Cost Value", "Retail Value", "Potential Margin"];
    rows = Array.from(map.values())
      .sort((a, b) => b.costVal - a.costVal)
      .map((c) => [c.cat, String(c.count), c.qty.toFixed(2), c.costVal.toFixed(2), c.retailVal.toFixed(2), (c.retailVal - c.costVal).toFixed(2)]);
    chartSeries = rows.map((r) => ({ label: r[0], value: Number(r[3]) }));
  } else if (activeReport === "low-stock") {
    columns = ["Code", "Product", "Category", "On Hand", "Alert Level", "Deficit", "Reorder Est. Cost"];
    rows = lowStock.map((p) => {
      const qty = Number(p.stockQty);
      const min = Number(p.lowStockAlert);
      const def = Math.max(0, min - qty);
      return [p.code, p.name, p.category || "—", qty.toFixed(2), min.toFixed(2), def.toFixed(2), (def * Number(p.costPrice)).toFixed(2)];
    });
  } else if (activeReport === "out-of-stock") {
    const out = physicalProducts.filter((p) => Number(p.stockQty) <= 0);
    columns = ["Code", "Product", "Category", "On Hand", "Alert Level", "Cost Price", "Status"];
    rows = out.map((p) => [p.code, p.name, p.category || "—", Number(p.stockQty).toFixed(2), Number(p.lowStockAlert).toFixed(2), Number(p.costPrice).toFixed(2), p.isActive ? "Out of Stock" : "Inactive"]);
  } else if (activeReport === "services-catalog") {
    columns = ["Code", "Service Name", "Category", "Unit", "Selling Price", "Tax %", "Status"];
    rows = services.map((s) => [s.code, s.name, s.category || "—", s.unit, Number(s.sellingPrice).toFixed(2), Number(s.taxRate).toFixed(2), s.isActive ? "Active" : "Inactive"]);
  } else if (activeReport === "warehouses-summary") {
    columns = ["Code", "Warehouse", "Location", "Manager", "Primary", "Assigned Staff", "Status"];
    rows = warehouses.map((w) => {
      const cnt = assignedEmployees.filter((e) => e.defaultWarehouseId === w.id).length;
      return [w.code, w.name, w.location || "—", w.manager || "—", w.isPrimary ? "Primary" : "—", String(cnt), w.isActive ? "Active" : "Inactive"];
    });
  } else if (activeReport === "warehouse-staff") {
    columns = ["Employee Code", "Employee Name", "Department", "Job Title", "Warehouse", "Status"];
    rows = assignedEmployees.map((e) => [
      e.employeeCode,
      e.fullName,
      e.department || "—",
      e.jobTitle || "—",
      e.defaultWarehouse ? `${e.defaultWarehouse.code} · ${e.defaultWarehouse.name}` : "—",
      e.status,
    ]);
  } else if (
    activeReport === "requisitions-history" ||
    activeReport === "inbound-requisitions" ||
    activeReport === "outbound-requisitions" ||
    activeReport === "transfer-requisitions"
  ) {
    const typeFilter =
      activeReport === "inbound-requisitions"
        ? "INBOUND"
        : activeReport === "outbound-requisitions"
          ? "OUTBOUND"
          : activeReport === "transfer-requisitions"
            ? "TRANSFER"
            : null;
    const list = typeFilter ? requisitions.filter((r) => r.type === typeFilter) : requisitions;
    columns = ["Req #", "Type", "Source", "Warehouse", "Target", "Date", "Items", "Status"];
    rows = list.map((r) => [
      r.requisitionNumber,
      r.type,
      r.source,
      r.warehouse,
      r.targetWarehouse || "—",
      r.requisitionDate.toISOString().slice(0, 10),
      String(r._count.items),
      r.status,
    ]);
  } else if (activeReport === "requisitions-daily" || activeReport === "requisitions-monthly") {
    const mode = activeReport === "requisitions-daily" ? "daily" : "monthly";
    const map = new Map<string, { p: string; inCnt: number; outCnt: number; trCnt: number; tot: number }>();
    for (const r of requisitions) {
      const k = periodicKey(r.requisitionDate, mode);
      const cur = map.get(k) ?? { p: k, inCnt: 0, outCnt: 0, trCnt: 0, tot: 0 };
      if (r.type === "INBOUND") cur.inCnt += 1;
      else if (r.type === "OUTBOUND") cur.outCnt += 1;
      else cur.trCnt += 1;
      cur.tot += 1;
      map.set(k, cur);
    }
    const sorted = Array.from(map.values()).sort((a, b) => b.p.localeCompare(a.p));
    columns = ["Period", "Inbound", "Outbound", "Transfers", "Total Movements"];
    rows = sorted.map((b) => [b.p, String(b.inCnt), String(b.outCnt), String(b.trCnt), String(b.tot)]);
    chartSeries = [...sorted].reverse().map((b) => ({ label: b.p, value: b.tot }));
  } else if (activeReport === "stocktaking-history") {
    columns = ["Stocktaking #", "Warehouse", "Date", "Items Counted", "Status", "Notes"];
    rows = stocktakings.map((s) => [
      s.stocktakingNumber,
      s.warehouse,
      s.stocktakingDate.toISOString().slice(0, 10),
      String(s.items.length),
      s.status,
      s.notes || "—",
    ]);
  } else {
    // stocktaking-variances
    columns = ["Stocktaking #", "Warehouse", "Product", "System Qty", "Counted Qty", "Variance", "Variance Value"];
    const vRows: string[][] = [];
    for (const st of stocktakings) {
      for (const it of st.items) {
        const sys = Number(it.systemQty);
        const cnt = Number(it.countedQty);
        const diff = cnt - sys;
        vRows.push([
          st.stocktakingNumber,
          st.warehouse,
          it.productName,
          sys.toFixed(2),
          cnt.toFixed(2),
          diff.toFixed(2),
          (diff * Number(it.unitCost)).toFixed(2),
        ]);
      }
    }
    rows = vRows;
  }

  return {
    sectionTitle: "Store Reports",
    sectionTitleAr: "تقارير المخزون",
    options: STORE_REPORT_OPTIONS,
    activeReport,
    kpis,
    columns,
    rows,
    chartSeries,
  };
}
