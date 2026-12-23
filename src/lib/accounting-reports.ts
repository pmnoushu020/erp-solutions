import { prisma } from "@/lib/prisma";

export interface AccountingReportKpi {
  label: string;
  labelAr: string;
  value: string;
  sub?: string;
  tone?: "default" | "emerald" | "rose" | "blue" | "amber";
}

export interface AccountingReportOption {
  key: string;
  group: string;
  groupAr: string;
  title: string;
  titleAr: string;
  desc: string;
  descAr: string;
}

export const ACCOUNTING_REPORT_OPTIONS: AccountingReportOption[] = [
  // 1) Accounting Reports
  {
    key: "tax-report",
    group: "1. Accounting Reports",
    groupAr: "1. التقارير المحاسبية",
    title: "Tax Report",
    titleAr: "تقرير الضرائب",
    desc: "Detailed Output VAT vs. Input VAT across invoices, purchases, incomes, and expenses.",
    descAr: "تفصيل ضريبة المخرجات والمدخلات عبر المبيعات والمشتريات والإيرادات والمصروفات.",
  },
  {
    key: "tax-declaration",
    group: "1. Accounting Reports",
    groupAr: "1. التقارير المحاسبية",
    title: "Tax Declaration",
    titleAr: "الإقرار الضريبي",
    desc: "Structured VAT return declaration summary with net VAT payable or refundable.",
    descAr: "ملخص الإقرار الضريبي وصافي الضريبة المستحقة أو القابلة للاسترداد.",
  },
  {
    key: "income-statement",
    group: "1. Accounting Reports",
    groupAr: "1. التقارير المحاسبية",
    title: "Income Statement",
    titleAr: "قائمة الدخل",
    desc: "Revenues, cost of purchases, operating expenses, and net income summary.",
    descAr: "الإيرادات وتكلفة المشتريات والمصروفات التشغيلية وصافي الدخل.",
  },
  {
    key: "balance-sheet",
    group: "1. Accounting Reports",
    groupAr: "1. التقارير المحاسبية",
    title: "Balance Sheet",
    titleAr: "الميزانية العمومية",
    desc: "Assets, liabilities, and equity statement including cash, receivables, payables, and fixed assets.",
    descAr: "بيان الأصول والالتزامات وحقوق الملكية شاملاً السيولة والذمم والأصول الثابتة.",
  },
  {
    key: "profit-loss",
    group: "1. Accounting Reports",
    groupAr: "1. التقارير المحاسبية",
    title: "Profit & Loss",
    titleAr: "الأرباح والخسائر",
    desc: "Detailed profitability breakdown across revenue streams, direct incomes, purchases, and expense categories.",
    descAr: "تفصيل الربحية عبر مصادر الإيرادات والمشتريات وفئات المصروفات.",
  },
  {
    key: "financial-transaction",
    group: "1. Accounting Reports",
    groupAr: "1. التقارير المحاسبية",
    title: "Financial Transaction",
    titleAr: "المعاملات المالية",
    desc: "Unified register of treasury receipts, payments, expenses, incomes, transfers, and journals.",
    descAr: "سجل موحد للإيصالات والمدفوعات والمصروفات والإيرادات والتحويلات والقيود.",
  },
  {
    key: "cash-flow",
    group: "1. Accounting Reports",
    groupAr: "1. التقارير المحاسبية",
    title: "Cash Flow Report",
    titleAr: "تقرير التدفقات النقدية",
    desc: "Operating, investing (assets), and treasury liquidity movements from opening to closing cash.",
    descAr: "التدفقات النقدية التشغيلية والاستثمارية والرصيد الافتتاحي والختامي.",
  },
  {
    key: "assets",
    group: "1. Accounting Reports",
    groupAr: "1. التقارير المحاسبية",
    title: "Asset",
    titleAr: "الأصول",
    desc: "Fixed assets register with assigned employees, cost, depreciation, and net book value.",
    descAr: "سجل الأصول الثابتة والمستخدمين والتكلفة والإهلاك وصافي القيمة الدفترية.",
  },

  // 2) Journal Reports
  {
    key: "trial-balance-net",
    group: "2. Journal Reports",
    groupAr: "2. تقارير القيود اليومية",
    title: "Trial Balance & Net Report",
    titleAr: "تقرير ميزان المراجعة والصافي",
    desc: "Combined view of opening balance, period debit/credit, net movement, and closing balance.",
    descAr: "عرض شامل للرصيد الافتتاحي وحركة المدين والدائن وصافي الحركة والرصيد الختامي.",
  },
  {
    key: "trial-balance",
    group: "2. Journal Reports",
    groupAr: "2. تقارير القيود اليومية",
    title: "Trial Balance Report",
    titleAr: "تقرير ميزان المراجعة",
    desc: "Standard debit and credit totals per ledger account.",
    descAr: "إجمالي المدين والدائن لكل حساب في دفتر الأستاذ.",
  },
  {
    key: "trial-nets",
    group: "2. Journal Reports",
    groupAr: "2. تقارير القيود اليومية",
    title: "Trial Nets Report",
    titleAr: "تقرير أرصدة الصافي",
    desc: "Net debit/credit balance per account with Dr/Cr balance indicator.",
    descAr: "صافي رصيد كل حساب مع تحديد طبيعة الرصيد (مدين / دائن).",
  },
  {
    key: "ledger",
    group: "2. Journal Reports",
    groupAr: "2. تقارير القيود اليومية",
    title: "Ledger",
    titleAr: "دفتر الأستاذ",
    desc: "Line-by-line general ledger postings with account, cost center, debit, and credit.",
    descAr: "تفاصيل قيود دفتر الأستاذ سطراً بسطر مع الحساب ومركز التكلفة.",
  },
  {
    key: "cost-centers",
    group: "2. Journal Reports",
    groupAr: "2. تقارير القيود اليومية",
    title: "Cost Centers",
    titleAr: "مراكز التكلفة",
    desc: "Cost center performance across journal lines, expenses, and assigned assets.",
    descAr: "أداء مراكز التكلفة عبر القيود والمصروفات والأصول المعينة.",
  },
  {
    key: "journal-report",
    group: "2. Journal Reports",
    groupAr: "2. تقارير القيود اليومية",
    title: "Journal Report",
    titleAr: "تقرير القيود",
    desc: "Complete register of manual and automated journal entries.",
    descAr: "السجل الكامل للقيود اليومية اليدوية والآلية.",
  },
  {
    key: "chart-directory",
    group: "2. Journal Reports",
    groupAr: "2. تقارير القيود اليومية",
    title: "Chart Account Directory",
    titleAr: "دليل شجرة الحسابات",
    desc: "Full hierarchy of main and sub accounts, types, parent codes, and status.",
    descAr: "الهيكل الكامل للحسابات الرئيسية والفرعية والأنواع والحالة.",
  },

  // 3) Expense Segment Reports
  {
    key: "expenses-by-category",
    group: "3. Expense Segment Reports",
    groupAr: "3. تقارير شرائح المصروفات",
    title: "Expenses by Category",
    titleAr: "المصروفات حسب التصنيف",
    desc: "Operating expenses grouped by category with net, VAT, total, and share %.",
    descAr: "المصروفات موزعة حسب التصنيف مع الصافي والضريبة والإجمالي والنسبة.",
  },
  {
    key: "expenses-by-vendor",
    group: "3. Expense Segment Reports",
    groupAr: "3. تقارير شرائح المصروفات",
    title: "Expenses by Vendor",
    titleAr: "المصروفات حسب المورد",
    desc: "Expenses grouped by registered supplier or vendor name.",
    descAr: "المصروفات مجمعة حسب المورد المسجل أو اسم البائع.",
  },
  {
    key: "expenses-entered-by",
    group: "3. Expense Segment Reports",
    groupAr: "3. تقارير شرائح المصروفات",
    title: "Expenses Entered By",
    titleAr: "المصروفات حسب المُدخل / الخزينة",
    desc: "Expenses grouped by assigned treasury staff / treasury account and payment method.",
    descAr: "المصروفات مجمعة حسب الموظف المسؤول عن الخزينة وطريقة الدفع.",
  },
  {
    key: "expenses-by-client",
    group: "3. Expense Segment Reports",
    groupAr: "3. تقارير شرائح المصروفات",
    title: "Expenses by Client",
    titleAr: "المصروفات حسب العميل / المشروع",
    desc: "Client-tagged or cost-center allocated expenses and reimbursable outlays.",
    descAr: "المصروفات المرتبطة بالعملاء أو مراكز التكلفة.",
  },

  // 4) Expenses Periodic Report
  {
    key: "expenses-daily",
    group: "4. Expenses Periodic Report",
    groupAr: "4. تقارير المصروفات الدورية",
    title: "Daily Expenses",
    titleAr: "المصروفات اليومية",
    desc: "Day-by-day expense totals, transaction counts, and tax amounts.",
    descAr: "إجمالي المصروفات وعدد العمليات والضريبة يومياً.",
  },
  {
    key: "expenses-weekly",
    group: "4. Expenses Periodic Report",
    groupAr: "4. تقارير المصروفات الدورية",
    title: "Weekly Expenses",
    titleAr: "المصروفات الأسبوعية",
    desc: "Week-by-week expense aggregation and VAT summary.",
    descAr: "ملخص المصروفات والضرائب أسبوعياً.",
  },
  {
    key: "expenses-monthly",
    group: "4. Expenses Periodic Report",
    groupAr: "4. تقارير المصروفات الدورية",
    title: "Monthly Expenses",
    titleAr: "المصروفات الشهرية",
    desc: "Monthly operating expense trend and tax breakdown.",
    descAr: "اتجاه المصروفات الشهرية وتفصيل الضرائب.",
  },
  {
    key: "expenses-yearly",
    group: "4. Expenses Periodic Report",
    groupAr: "4. تقارير المصروفات الدورية",
    title: "Yearly Expenses",
    titleAr: "المصروفات السنوية",
    desc: "Annual expense totals and year-over-year comparison.",
    descAr: "إجمالي المصروفات السنوية والمقارنة بين السنوات.",
  },

  // 5) Incomes Reports
  {
    key: "incomes-by-category",
    group: "5. Incomes Reports",
    groupAr: "5. تقارير الإيرادات",
    title: "Incomes by Category",
    titleAr: "الإيرادات حسب التصنيف",
    desc: "Incomes grouped by category with net, VAT, gross total, and share %.",
    descAr: "الإيرادات موزعة حسب التصنيف مع الصافي والضريبة والإجمالي والنسبة.",
  },
  {
    key: "incomes-by-vendor",
    group: "5. Incomes Reports",
    groupAr: "5. تقارير الإيرادات",
    title: "Incomes by Vendor",
    titleAr: "الإيرادات حسب الجهة / المورد",
    desc: "Incomes grouped by counterparty/payer source or vendor rebates.",
    descAr: "الإيرادات مجمعة حسب الجهة الدافعة أو استردادات الموردين.",
  },
  {
    key: "incomes-by-entered-by",
    group: "5. Incomes Reports",
    groupAr: "5. تقارير الإيرادات",
    title: "Incomes by Entered By",
    titleAr: "الإيرادات حسب المُدخل / الخزينة",
    desc: "Incomes grouped by assigned treasury employee / treasury account and payment method.",
    descAr: "الإيرادات مجمعة حسب الموظف المسؤول عن الخزينة وطريقة التحصيل.",
  },
  {
    key: "incomes-by-client",
    group: "5. Incomes Reports",
    groupAr: "5. تقارير الإيرادات",
    title: "Incomes by Client",
    titleAr: "الإيرادات حسب العميل",
    desc: "Client sales invoices, client payments, and direct client income grouped by client.",
    descAr: "فواتير المبيعات ومدفوعات العملاء والإيرادات المباشرة مجمعة حسب العميل.",
  },

  // 6) Income Periodic Reports
  {
    key: "incomes-daily",
    group: "6. Income Periodic Reports",
    groupAr: "6. تقارير الإيرادات الدورية",
    title: "Daily Incomes",
    titleAr: "الإيرادات اليومية",
    desc: "Day-by-day income receipts and collections.",
    descAr: "ملخص الإيرادات والتحصيلات يومياً.",
  },
  {
    key: "incomes-weekly",
    group: "6. Income Periodic Reports",
    groupAr: "6. تقارير الإيرادات الدورية",
    title: "Weekly Incomes",
    titleAr: "الإيرادات الأسبوعية",
    desc: "Week-by-week income totals and tax summary.",
    descAr: "ملخص الإيرادات الأسبوعية والضرائب.",
  },
  {
    key: "incomes-monthly",
    group: "6. Income Periodic Reports",
    groupAr: "6. تقارير الإيرادات الدورية",
    title: "Monthly Incomes",
    titleAr: "الإيرادات الشهرية",
    desc: "Monthly revenue & direct income trend.",
    descAr: "اتجاه الإيرادات والتحصيلات شهرياً.",
  },
  {
    key: "incomes-yearly",
    group: "6. Income Periodic Reports",
    groupAr: "6. تقارير الإيرادات الدورية",
    title: "Yearly Incomes",
    titleAr: "الإيرادات السنوية",
    desc: "Annual income totals and yearly summary.",
    descAr: "إجمالي الإيرادات السنوية والملخص السنوي.",
  },
];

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

export async function buildAccountingReport(params: {
  workspaceId: string;
  currency: string;
  requestedReport: string;
  from: string;
  to: string;
}) {
  const { workspaceId, currency: curr, requestedReport, from, to } = params;
  const activeReport =
    ACCOUNTING_REPORT_OPTIONS.find((o) => o.key === requestedReport)?.key ??
    ACCOUNTING_REPORT_OPTIONS[0].key;

  const [
    chartAccounts,
    journalEntries,
    journalLines,
    costCenters,
    fixedAssets,
    treasuries,
    allExpenses,
    allIncomes,
    allInvoices,
    allPurchaseInvoices,
    allCreditNotes,
    allDebitNotes,
    allClientPayments,
    allSupplierPayments,
    employees,
    clients,
  ] = await Promise.all([
    prisma.chartAccount.findMany({
      where: { workspaceId },
      orderBy: [{ code: "asc" }],
    }),
    prisma.journalEntry.findMany({
      where: { workspaceId },
      orderBy: [{ entryDate: "desc" }],
    }),
    prisma.journalEntryLine.findMany({
      where: { journalEntry: { workspaceId } },
      include: {
        journalEntry: {
          select: {
            entryNumber: true,
            entryDate: true,
            sourceType: true,
            referenceNo: true,
            status: true,
          },
        },
        account: { select: { code: true, name: true, accountType: true } },
        costCenter: { select: { code: true, name: true } },
      },
      orderBy: [{ journalEntry: { entryDate: "desc" } }],
    }),
    prisma.costCenter.findMany({
      where: { workspaceId },
      include: { parent: { select: { code: true, name: true } } },
      orderBy: [{ code: "asc" }],
    }),
    prisma.fixedAsset.findMany({
      where: { workspaceId },
      orderBy: [{ assetCode: "asc" }],
    }),
    prisma.treasuryAccount.findMany({
      where: { workspaceId },
      orderBy: [{ isDefault: "desc" }, { accountCode: "asc" }],
    }),
    prisma.expense.findMany({
      where: { workspaceId },
      include: {
        treasuryAccount: { select: { id: true, name: true } },
        supplier: { select: { id: true, name: true } },
        costCenter: { select: { id: true, code: true, name: true } },
      },
      orderBy: [{ expenseDate: "desc" }],
    }),
    prisma.income.findMany({
      where: { workspaceId },
      include: {
        treasuryAccount: { select: { id: true, name: true } },
      },
      orderBy: [{ incomeDate: "desc" }],
    }),
    prisma.invoice.findMany({
      where: { workspaceId },
      include: { client: { select: { id: true, name: true, clientCode: true } } },
      orderBy: [{ issueDate: "desc" }],
    }),
    prisma.purchaseInvoice.findMany({
      where: { workspaceId },
      include: { supplier: { select: { id: true, name: true } } },
      orderBy: [{ issueDate: "desc" }],
    }),
    prisma.creditNote.findMany({ where: { workspaceId } }),
    prisma.debitNote.findMany({ where: { workspaceId } }),
    prisma.clientPayment.findMany({
      where: { workspaceId },
      include: { client: { select: { name: true } } },
      orderBy: [{ paymentDate: "desc" }],
    }),
    prisma.supplierPayment.findMany({
      where: { workspaceId },
      include: { supplier: { select: { name: true } } },
      orderBy: [{ paymentDate: "desc" }],
    }),
    prisma.employee.findMany({
      where: { workspaceId },
      select: { id: true, fullName: true, defaultTreasuryId: true },
    }),
    prisma.client.findMany({
      where: { workspaceId },
      select: { id: true, name: true, clientCode: true },
    }),
  ]);

  const opExpenses = allExpenses.filter(
    (e) =>
      e.category !== "Transfer Out" &&
      !e.expenseNumber.startsWith("TRF-") &&
      inDateRange(e.expenseDate, from, to)
  );
  const opIncomes = allIncomes.filter(
    (i) =>
      i.category !== "Transfer In" &&
      !i.incomeNumber.startsWith("TRF-") &&
      inDateRange(i.incomeDate, from, to)
  );
  const invoices = allInvoices.filter((i) => inDateRange(i.issueDate, from, to));
  const purchaseInvoices = allPurchaseInvoices.filter((p) =>
    inDateRange(p.issueDate, from, to)
  );
  const creditNotes = allCreditNotes.filter((c) => inDateRange(c.issueDate, from, to));
  const debitNotes = allDebitNotes.filter((d) => inDateRange(d.issueDate, from, to));
  const clientPayments = allClientPayments.filter((c) => inDateRange(c.paymentDate, from, to));
  const supplierPayments = allSupplierPayments.filter((s) =>
    inDateRange(s.paymentDate, from, to)
  );
  const filteredJournals = journalEntries.filter((j) =>
    inDateRange(j.entryDate, from, to)
  );
  const filteredLines = journalLines.filter((l) =>
    inDateRange(l.journalEntry.entryDate, from, to)
  );

  // Lookup maps
  const empByTreasuryId = new Map<string, string>();
  for (const emp of employees) {
    if (emp.defaultTreasuryId && !empByTreasuryId.has(emp.defaultTreasuryId)) {
      empByTreasuryId.set(emp.defaultTreasuryId, emp.fullName);
    }
  }
  const clientNameSet = new Set(clients.map((c) => c.name.toLowerCase()));

  const lineAggByAcc = new Map<string, { debit: number; credit: number }>();
  for (const l of filteredLines) {
    const cur = lineAggByAcc.get(l.accountId) ?? { debit: 0, credit: 0 };
    cur.debit += Number(l.debit);
    cur.credit += Number(l.credit);
    lineAggByAcc.set(l.accountId, cur);
  }

  // Global summary KPIs
  const totalSalesRev = invoices.reduce((s, i) => s + Number(i.subtotal), 0);
  const totalDirectInc = opIncomes.reduce((s, i) => s + Number(i.amount), 0);
  const totalGrossIn = totalSalesRev + totalDirectInc;

  const totalPurchasesNet = purchaseInvoices.reduce(
    (s, p) => s + Number(p.subtotal),
    0
  );
  const totalDirectExp = opExpenses.reduce((s, e) => s + Number(e.amount), 0);
  const totalGrossOut = totalPurchasesNet + totalDirectExp;
  const totalCash = treasuries.reduce((s, t) => s + Number(t.currentBalance), 0);

  const kpis: AccountingReportKpi[] = [
    {
      label: "Cash & Bank Liquidity",
      labelAr: "السيولة في الخزائن والبنوك",
      value: `${totalCash.toFixed(2)} ${curr}`,
      sub: `${treasuries.length} accounts`,
      tone: "blue",
    },
    {
      label: "Total Revenue & Incomes",
      labelAr: "إجمالي الإيرادات والمبيعات",
      value: `${totalGrossIn.toFixed(2)} ${curr}`,
      tone: "emerald",
    },
    {
      label: "Purchases & Expenses",
      labelAr: "المشتريات والمصروفات",
      value: `${totalGrossOut.toFixed(2)} ${curr}`,
      tone: "rose",
    },
    {
      label: "Net Operating Surplus",
      labelAr: "صافي الفائض التشغيلي",
      value: `${(totalGrossIn - totalGrossOut).toFixed(2)} ${curr}`,
      tone: totalGrossIn - totalGrossOut >= 0 ? "emerald" : "rose",
    },
  ];

  let chartSeries: Array<{ label: string; value: number }> = [];
  let columns: string[] = [];
  let rows: string[][] = [];

  /* ======================================================================== */
  /* 1) ACCOUNTING REPORTS                                                    */
  /* ======================================================================== */
  const outSalesTax = invoices.reduce((s, i) => s + Number(i.taxAmount), 0);
  const outIncTax = opIncomes.reduce((s, i) => s + Number(i.taxAmount), 0);
  const revCreditTax = creditNotes.reduce((s, c) => s + Number(c.taxAmount), 0);
  const inPurTax = purchaseInvoices.reduce((s, p) => s + Number(p.taxAmount), 0);
  const inExpTax = opExpenses.reduce((s, e) => s + Number(e.taxAmount), 0);
  const revDebitTax = debitNotes.reduce((s, d) => s + Number(d.taxAmount), 0);

  const netOutputVat = outSalesTax + outIncTax - revCreditTax;
  const netInputVat = inPurTax + inExpTax - revDebitTax;
  const netVatPayable = netOutputVat - netInputVat;

  if (activeReport === "tax-report") {
    columns = ["Source", "Tax Direction", "Documents", "Taxable Base", "VAT Amount"];
    rows = [
      ["Sales Invoices", "Output VAT (+)", String(invoices.length), totalSalesRev.toFixed(2), outSalesTax.toFixed(2)],
      ["Direct Finance Incomes", "Output VAT (+)", String(opIncomes.length), totalDirectInc.toFixed(2), outIncTax.toFixed(2)],
      ["Sales Credit Notes", "Output Adjustment (-)", String(creditNotes.length), (-creditNotes.reduce((s, c) => s + Number(c.subtotal), 0)).toFixed(2), (-revCreditTax).toFixed(2)],
      ["Purchase Invoices", "Input VAT (-)", String(purchaseInvoices.length), totalPurchasesNet.toFixed(2), inPurTax.toFixed(2)],
      ["Operating Expenses", "Input VAT (-)", String(opExpenses.length), totalDirectExp.toFixed(2), inExpTax.toFixed(2)],
      ["Purchase Debit Notes", "Input Adjustment (+)", String(debitNotes.length), (-debitNotes.reduce((s, d) => s + Number(d.subtotal), 0)).toFixed(2), (-revDebitTax).toFixed(2)],
      ["NET VAT POSITION", netVatPayable >= 0 ? "Payable" : "Refundable", "—", "—", netVatPayable.toFixed(2)],
    ];
    chartSeries = [
      { label: "Output VAT", value: Number(netOutputVat.toFixed(2)) },
      { label: "Input VAT", value: Number(netInputVat.toFixed(2)) },
      { label: "Net VAT Due", value: Number(netVatPayable.toFixed(2)) },
    ];
  } else if (activeReport === "tax-declaration") {
    columns = ["Box #", "VAT Return Line Item", "Taxable Amount", "Adjustment", "VAT Amount"];
    rows = [
      ["Box 1", "Standard Rated Sales (Sales Invoices + Direct Incomes)", (totalSalesRev + totalDirectInc).toFixed(2), revCreditTax.toFixed(2), netOutputVat.toFixed(2)],
      ["Box 4", "Standard Rated Domestic Purchases & Expenses", (totalPurchasesNet + totalDirectExp).toFixed(2), revDebitTax.toFixed(2), netInputVat.toFixed(2)],
      ["Box 9", "Total Output VAT Due for Period", "—", "—", netOutputVat.toFixed(2)],
      ["Box 10", "Total Recoverable Input VAT", "—", "—", netInputVat.toFixed(2)],
      ["Box 14", "Net VAT Due / (Carry Forward Credit)", "—", "—", netVatPayable.toFixed(2)],
    ];
    chartSeries = [
      { label: "Box 9 Output VAT", value: Number(netOutputVat.toFixed(2)) },
      { label: "Box 10 Input VAT", value: Number(netInputVat.toFixed(2)) },
    ];
  } else if (activeReport === "income-statement" || activeReport === "profit-loss") {
    const expCatMap = new Map<string, number>();
    for (const e of opExpenses) {
      const cat = e.category || "Uncategorized Expenses";
      expCatMap.set(cat, (expCatMap.get(cat) ?? 0) + Number(e.amount));
    }
    const incCatMap = new Map<string, number>();
    for (const i of opIncomes) {
      const cat = i.category || "Direct Incomes";
      incCatMap.set(cat, (incCatMap.get(cat) ?? 0) + Number(i.amount));
    }
    const revLedger = chartAccounts
      .filter((a) => !a.isGroup && (a.accountType === "REVENUE" || a.accountType === "INCOME"))
      .map((a) => {
        const g = lineAggByAcc.get(a.id) ?? { debit: 0, credit: 0 };
        return { label: `${a.code} ${a.name}`, amt: Number(a.balance) + g.credit - g.debit };
      })
      .filter((x) => Math.abs(x.amt) > 0);
    const expLedger = chartAccounts
      .filter((a) => !a.isGroup && a.accountType === "EXPENSE")
      .map((a) => {
        const g = lineAggByAcc.get(a.id) ?? { debit: 0, credit: 0 };
        return { label: `${a.code} ${a.name}`, amt: Number(a.balance) + g.debit - g.credit };
      })
      .filter((x) => Math.abs(x.amt) > 0);

    columns = ["Section", "Category / Account", "Amount"];
    rows = [
      ["Revenue", "Sales Invoices (Net of VAT)", totalSalesRev.toFixed(2)],
      ...Array.from(incCatMap.entries()).map(([k, v]) => ["Revenue (Direct)", k, v.toFixed(2)]),
      ...revLedger.map((r) => ["Revenue (Ledger)", r.label, r.amt.toFixed(2)]),
      ["Cost of Purchases", "Supplier Purchase Bills (Net)", (-totalPurchasesNet).toFixed(2)],
      ...Array.from(expCatMap.entries()).map(([k, v]) => ["Operating Expense", k, (-v).toFixed(2)]),
      ...expLedger.map((e) => ["Expense (Ledger)", e.label, (-e.amt).toFixed(2)]),
      ["NET PROFIT / (LOSS)", "Operating Net Result", (totalGrossIn - totalGrossOut).toFixed(2)],
    ];
    chartSeries = [
      { label: "Total Revenue", value: Number(totalGrossIn.toFixed(2)) },
      { label: "Purchases Cost", value: Number(totalPurchasesNet.toFixed(2)) },
      { label: "Operating Expenses", value: Number(totalDirectExp.toFixed(2)) },
      { label: "Net Profit", value: Number((totalGrossIn - totalGrossOut).toFixed(2)) },
    ];
  } else if (activeReport === "balance-sheet") {
    const receivables = allInvoices.reduce(
      (s, i) => s + Math.max(0, Number(i.total) - Number(i.paidAmount)),
      0
    );
    const payables = allPurchaseInvoices.reduce(
      (s, p) => s + Math.max(0, Number(p.total) - Number(p.paidAmount)),
      0
    );
    const netAssets = fixedAssets.reduce(
      (s, a) => s + Math.max(0, Number(a.purchaseCost) - Number(a.accumulatedDepreciation)),
      0
    );
    const ledgerAssets = chartAccounts.filter((a) => !a.isGroup && a.accountType === "ASSET");
    const ledgerLiab = chartAccounts.filter((a) => !a.isGroup && a.accountType === "LIABILITY");
    const ledgerEq = chartAccounts.filter((a) => !a.isGroup && a.accountType === "EQUITY");
    const chartParentByCode = new Map(chartAccounts.map((a) => [a.code, a.parentCode]));
    const classifyAssetLedger = (code: string, parentCode: string | null) => {
      const visited = new Set<string>([code]);
      let cursor = parentCode;
      while (cursor && !visited.has(cursor)) {
        if (cursor === "1100") return "Current Asset (Ledger)";
        if (cursor === "1500" || cursor === "1510") return "Non-Current Asset (Ledger)";
        visited.add(cursor);
        cursor = chartParentByCode.get(cursor) ?? null;
      }
      if (code.startsWith("110") || code === "1200" || code === "1300" || code === "1400") {
        return "Current Asset (Ledger)";
      }
      if (code.startsWith("15") || code.startsWith("111")) {
        return "Non-Current Asset (Ledger)";
      }
      return "Asset (Ledger)";
    };

    columns = ["Classification", "Account / Item", "Balance"];
    rows = [
      ["Current Asset", "Cash & Bank Treasuries", totalCash.toFixed(2)],
      ["Current Asset", "Account Receivables / Customer", receivables.toFixed(2)],
      ["Non-Current Asset", "Property, Plant & Equipment (Net Book Value)", netAssets.toFixed(2)],
      ...ledgerAssets.map((a) => {
        const g = lineAggByAcc.get(a.id) ?? { debit: 0, credit: 0 };
        return [
          classifyAssetLedger(a.code, a.parentCode),
          `${a.code} ${a.name}`,
          (Number(a.balance) + g.debit - g.credit).toFixed(2),
        ];
      }),
      ["Liability", "Accounts Payable (Suppliers)", payables.toFixed(2)],
      ["Liability", "Net VAT Payable", Math.max(0, netVatPayable).toFixed(2)],
      ...ledgerLiab.map((a) => {
        const g = lineAggByAcc.get(a.id) ?? { debit: 0, credit: 0 };
        return ["Liability (Ledger)", `${a.code} ${a.name}`, (Number(a.balance) + g.credit - g.debit).toFixed(2)];
      }),
      ...ledgerEq.map((a) => {
        const g = lineAggByAcc.get(a.id) ?? { debit: 0, credit: 0 };
        return ["Equity (Ledger)", `${a.code} ${a.name}`, (Number(a.balance) + g.credit - g.debit).toFixed(2)];
      }),
      ["Equity", "Current Period Earnings", (totalGrossIn - totalGrossOut).toFixed(2)],
    ];
    chartSeries = [
      { label: "Cash & Banks", value: Number(totalCash.toFixed(2)) },
      { label: "Receivables", value: Number(receivables.toFixed(2)) },
      { label: "Fixed Assets", value: Number(netAssets.toFixed(2)) },
      { label: "Payables", value: Number(payables.toFixed(2)) },
    ];
  } else if (activeReport === "financial-transaction") {
    const combined: Array<{ date: string; ref: string; kind: string; party: string; account: string; inflow: number; outflow: number; status: string }> = [
      ...allIncomes
        .filter((i) => inDateRange(i.incomeDate, from, to))
        .map((i) => ({
          date: i.incomeDate.toISOString().slice(0, 10),
          ref: i.incomeNumber,
          kind: i.category === "Transfer In" ? "Transfer In" : "Income",
          party: i.payer || "—",
          account: i.treasuryAccount?.name || "—",
          inflow: Number(i.total),
          outflow: 0,
          status: i.status,
        })),
      ...allExpenses
        .filter((e) => inDateRange(e.expenseDate, from, to))
        .map((e) => ({
          date: e.expenseDate.toISOString().slice(0, 10),
          ref: e.expenseNumber,
          kind: e.category === "Transfer Out" ? "Transfer Out" : "Expense",
          party: e.vendor || e.supplier?.name || "—",
          account: e.treasuryAccount?.name || "—",
          inflow: 0,
          outflow: Number(e.total),
          status: e.status,
        })),
      ...clientPayments.map((cp) => ({
        date: cp.paymentDate.toISOString().slice(0, 10),
        ref: cp.paymentNumber,
        kind: "Client Payment",
        party: cp.client.name,
        account: cp.paymentMethod,
        inflow: Number(cp.amount),
        outflow: 0,
        status: cp.status,
      })),
      ...supplierPayments.map((sp) => ({
        date: sp.paymentDate.toISOString().slice(0, 10),
        ref: sp.paymentNumber,
        kind: "Supplier Payment",
        party: sp.supplier.name,
        account: sp.paymentMethod,
        inflow: 0,
        outflow: Number(sp.amount),
        status: sp.status,
      })),
    ].sort((a, b) => b.date.localeCompare(a.date));

    columns = ["Date", "Ref #", "Type", "Party", "Account / Method", "Inflow (+)", "Outflow (-)", "Status"];
    rows = combined.map((t) => [
      t.date,
      t.ref,
      t.kind,
      t.party,
      t.account,
      t.inflow > 0 ? t.inflow.toFixed(2) : "0.00",
      t.outflow > 0 ? t.outflow.toFixed(2) : "0.00",
      t.status,
    ]);
    chartSeries = [
      { label: "Total Inflows", value: Number(combined.reduce((s, r) => s + r.inflow, 0).toFixed(2)) },
      { label: "Total Outflows", value: Number(combined.reduce((s, r) => s + r.outflow, 0).toFixed(2)) },
    ];
  } else if (activeReport === "cash-flow") {
    const clientCash = clientPayments.filter((c) => c.status === "COMPLETED").reduce((s, c) => s + Number(c.amount), 0);
    const supCash = supplierPayments.filter((p) => p.status === "COMPLETED").reduce((s, p) => s + Number(p.amount), 0);
    const dirIncCash = opIncomes.filter((i) => i.status === "RECEIVED").reduce((s, i) => s + Number(i.total), 0);
    const dirExpCash = opExpenses.filter((e) => e.status === "PAID").reduce((s, e) => s + Number(e.total), 0);
    const assetOut = fixedAssets
      .filter((a) => inDateRange(a.purchaseDate, from, to))
      .reduce((s, a) => s + Number(a.purchaseCost), 0);
    const openingCash = treasuries.reduce((s, t) => s + Number(t.openingBalance), 0);
    const operatingNet = clientCash + dirIncCash - supCash - dirExpCash;

    columns = ["Cash Flow Activity", "Line Item", "Amount"];
    rows = [
      ["Opening Cash", "Opening Treasury & Bank Balances", openingCash.toFixed(2)],
      ["Operating", "Cash Collected from Clients", clientCash.toFixed(2)],
      ["Operating", "Direct Finance Incomes Received", dirIncCash.toFixed(2)],
      ["Operating", "Cash Paid to Suppliers", (-supCash).toFixed(2)],
      ["Operating", "Direct Operating Expenses Paid", (-dirExpCash).toFixed(2)],
      ["Operating Subtotal", "Net Cash from Operating Activities", operatingNet.toFixed(2)],
      ["Investing", "Fixed Assets Purchases", (-assetOut).toFixed(2)],
      ["Closing Cash", "Current Total Treasury & Bank Balance", totalCash.toFixed(2)],
    ];
    chartSeries = [
      { label: "Operating Inflow", value: Number((clientCash + dirIncCash).toFixed(2)) },
      { label: "Operating Outflow", value: Number((supCash + dirExpCash).toFixed(2)) },
      { label: "Investing Outflow", value: Number(assetOut.toFixed(2)) },
      { label: "Closing Cash", value: Number(totalCash.toFixed(2)) },
    ];
  } else if (activeReport === "assets") {
    columns = ["Code", "Asset Name", "Category", "Used By", "Location", "Purchase Cost", "Accumulated Dep.", "Net Book Value", "Status"];
    rows = fixedAssets.map((a) => [
      a.assetCode,
      a.name,
      a.category || "—",
      a.usedBy || "Not Assigned",
      a.locationName || "—",
      Number(a.purchaseCost).toFixed(2),
      Number(a.accumulatedDepreciation).toFixed(2),
      Math.max(0, Number(a.purchaseCost) - Number(a.accumulatedDepreciation)).toFixed(2),
      a.status,
    ]);
    chartSeries = fixedAssets.slice(0, 8).map((a) => ({
      label: a.name,
      value: Math.max(0, Number(a.purchaseCost) - Number(a.accumulatedDepreciation)),
    }));
  }

  /* ======================================================================== */
  /* 2) JOURNAL REPORTS                                                       */
  /* ======================================================================== */
  else if (activeReport === "trial-balance-net") {
    const activeAccs = chartAccounts.filter((a) => !a.isGroup);
    columns = ["Code", "Account Name", "Type", "Opening Bal.", "Period Debit", "Period Credit", "Net Movement", "Closing Bal."];
    rows = activeAccs.map((a) => {
      const op = Number(a.balance);
      const agg = lineAggByAcc.get(a.id) ?? { debit: 0, credit: 0 };
      const mov = agg.debit - agg.credit;
      return [a.code, a.name, a.accountType, op.toFixed(2), agg.debit.toFixed(2), agg.credit.toFixed(2), mov.toFixed(2), (op + mov).toFixed(2)];
    });
    chartSeries = rows.slice(0, 8).map((r) => ({ label: r[1], value: Number(r[7]) }));
  } else if (activeReport === "trial-balance") {
    columns = ["Code", "Account Name", "Type", "Total Debit", "Total Credit"];
    rows = chartAccounts
      .filter((a) => !a.isGroup)
      .map((a) => {
        const agg = lineAggByAcc.get(a.id) ?? { debit: 0, credit: 0 };
        return [a.code, a.name, a.accountType, agg.debit.toFixed(2), agg.credit.toFixed(2)];
      });
    const totDr = rows.reduce((s, r) => s + Number(r[3]), 0);
    const totCr = rows.reduce((s, r) => s + Number(r[4]), 0);
    chartSeries = [
      { label: "Total Debits", value: totDr },
      { label: "Total Credits", value: totCr },
    ];
  } else if (activeReport === "trial-nets") {
    columns = ["Code", "Account Name", "Type", "Net Movement", "Ending Balance", "Dr / Cr"];
    rows = chartAccounts
      .filter((a) => !a.isGroup)
      .map((a) => {
        const agg = lineAggByAcc.get(a.id) ?? { debit: 0, credit: 0 };
        const netMov = agg.debit - agg.credit;
        const end = Number(a.balance) + netMov;
        return [a.code, a.name, a.accountType, netMov.toFixed(2), Math.abs(end).toFixed(2), end >= 0 ? "DR" : "CR"];
      });
    chartSeries = rows.slice(0, 8).map((r) => ({ label: r[1], value: Number(r[4]) }));
  } else if (activeReport === "ledger") {
    columns = ["Date", "Entry #", "Account Code", "Account", "Cost Center", "Description", "Debit", "Credit", "Status"];
    rows = filteredLines.map((l) => [
      l.journalEntry.entryDate.toISOString().slice(0, 10),
      l.journalEntry.entryNumber,
      l.account.code,
      l.account.name,
      l.costCenter ? `${l.costCenter.code} ${l.costCenter.name}` : "—",
      l.description || "—",
      Number(l.debit).toFixed(2),
      Number(l.credit).toFixed(2),
      l.journalEntry.status,
    ]);
    chartSeries = [
      { label: "Ledger Debits", value: filteredLines.reduce((s, l) => s + Number(l.debit), 0) },
      { label: "Ledger Credits", value: filteredLines.reduce((s, l) => s + Number(l.credit), 0) },
    ];
  } else if (activeReport === "cost-centers") {
    columns = ["Code", "Cost Center", "Parent", "Journal Debit", "Journal Credit", "Expenses", "Assets", "Status"];
    rows = costCenters.map((cc) => {
      const ccLines = filteredLines.filter((l) => l.costCenterId === cc.id);
      const dr = ccLines.reduce((s, l) => s + Number(l.debit), 0);
      const cr = ccLines.reduce((s, l) => s + Number(l.credit), 0);
      const ccExp = opExpenses.filter((e) => e.costCenterId === cc.id).reduce((s, e) => s + Number(e.total), 0);
      const ccAst = fixedAssets.filter((a) => a.costCenterId === cc.id).length;
      return [cc.code, cc.name, cc.parent?.name || "Root", dr.toFixed(2), cr.toFixed(2), ccExp.toFixed(2), String(ccAst), cc.isActive ? "Active" : "Inactive"];
    });
    chartSeries = rows.map((r) => ({ label: r[1], value: Number(r[3]) + Number(r[5]) }));
  } else if (activeReport === "journal-report") {
    columns = ["Entry #", "Date", "Source", "Ref #", "Description", "Debit", "Credit", "Status"];
    rows = filteredJournals.map((j) => [
      j.entryNumber,
      j.entryDate.toISOString().slice(0, 10),
      j.sourceType,
      j.referenceNo || "—",
      j.description || "—",
      Number(j.totalDebit).toFixed(2),
      Number(j.totalCredit).toFixed(2),
      j.status,
    ]);
    chartSeries = [
      { label: "Posted Debit", value: filteredJournals.reduce((s, j) => s + Number(j.totalDebit), 0) },
      { label: "Posted Credit", value: filteredJournals.reduce((s, j) => s + Number(j.totalCredit), 0) },
    ];
  } else if (activeReport === "chart-directory") {
    columns = ["Code", "Account Name", "Arabic Name", "Type", "Level", "Parent Code", "Balance", "Status"];
    rows = chartAccounts.map((a) => [
      a.code,
      a.name,
      a.nameAr || "—",
      a.accountType,
      a.isGroup ? "Main Account" : "Sub Account",
      a.parentCode || "—",
      Number(a.balance).toFixed(2),
      a.isActive ? "Active" : "Inactive",
    ]);
    const typeCounts = new Map<string, number>();
    for (const a of chartAccounts) {
      typeCounts.set(a.accountType, (typeCounts.get(a.accountType) ?? 0) + 1);
    }
    chartSeries = Array.from(typeCounts.entries()).map(([label, value]) => ({ label, value }));
  }

  /* ======================================================================== */
  /* 3) EXPENSE SEGMENT REPORTS                                               */
  /* ======================================================================== */
  else if (activeReport.startsWith("expenses-by-")) {
    const groupKeyFn = (e: (typeof opExpenses)[number]) => {
      if (activeReport === "expenses-by-category") {
        return e.category || "Uncategorized";
      }
      if (activeReport === "expenses-by-vendor") {
        return e.supplier?.name || e.vendor || "Unspecified Vendor";
      }
      if (activeReport === "expenses-entered-by") {
        const linkedEmp = e.treasuryAccountId
          ? empByTreasuryId.get(e.treasuryAccountId)
          : undefined;
        return linkedEmp
          ? `${linkedEmp} (${e.treasuryAccount?.name || "Treasury"})`
          : e.treasuryAccount?.name || e.paymentMethod || "System";
      }
      // expenses-by-client
      const costName = e.costCenter?.name;
      if (costName) return costName;
      if (e.vendor && clientNameSet.has(e.vendor.toLowerCase())) return e.vendor;
      return "Unassigned / Internal";
    };

    const grouped = new Map<string, { name: string; count: number; net: number; tax: number; total: number }>();
    for (const e of opExpenses) {
      const k = groupKeyFn(e);
      const cur = grouped.get(k) ?? { name: k, count: 0, net: 0, tax: 0, total: 0 };
      cur.count += 1;
      cur.net += Number(e.amount);
      cur.tax += Number(e.taxAmount);
      cur.total += Number(e.total);
      grouped.set(k, cur);
    }
    const grandTotal = Array.from(grouped.values()).reduce((s, g) => s + g.total, 0);
    const labelCol =
      activeReport === "expenses-by-category"
        ? "Category"
        : activeReport === "expenses-by-vendor"
          ? "Vendor / Supplier"
          : activeReport === "expenses-entered-by"
            ? "Staff / Treasury"
            : "Client / Project";

    columns = [labelCol, "Count", "Net Amount", "VAT", "Gross Total", "Share %"];
    rows = Array.from(grouped.values())
      .sort((a, b) => b.total - a.total)
      .map((g) => [
        g.name,
        String(g.count),
        g.net.toFixed(2),
        g.tax.toFixed(2),
        g.total.toFixed(2),
        grandTotal > 0 ? `${((g.total / grandTotal) * 100).toFixed(1)}%` : "0.0%",
      ]);
    chartSeries = Array.from(grouped.values())
      .sort((a, b) => b.total - a.total)
      .slice(0, 8)
      .map((g) => ({ label: g.name, value: Number(g.total.toFixed(2)) }));
  }

  /* ======================================================================== */
  /* 4) EXPENSES PERIODIC REPORT                                              */
  /* ======================================================================== */
  else if (
    activeReport === "expenses-daily" ||
    activeReport === "expenses-weekly" ||
    activeReport === "expenses-monthly" ||
    activeReport === "expenses-yearly"
  ) {
    const periodFn = (d: Date) => {
      const iso = d.toISOString();
      if (activeReport === "expenses-daily") return iso.slice(0, 10);
      if (activeReport === "expenses-weekly") return getIsoWeekKey(d);
      if (activeReport === "expenses-monthly") return iso.slice(0, 7);
      return iso.slice(0, 4);
    };
    const buckets = new Map<string, { period: string; count: number; net: number; tax: number; total: number }>();
    for (const e of opExpenses) {
      const p = periodFn(e.expenseDate);
      const cur = buckets.get(p) ?? { period: p, count: 0, net: 0, tax: 0, total: 0 };
      cur.count += 1;
      cur.net += Number(e.amount);
      cur.tax += Number(e.taxAmount);
      cur.total += Number(e.total);
      buckets.set(p, cur);
    }
    const sorted = Array.from(buckets.values()).sort((a, b) =>
      b.period.localeCompare(a.period)
    );
    columns = ["Period", "Expenses Count", "Net Amount", "VAT", "Gross Total"];
    rows = sorted.map((b) => [
      b.period,
      String(b.count),
      b.net.toFixed(2),
      b.tax.toFixed(2),
      b.total.toFixed(2),
    ]);
    chartSeries = [...sorted]
      .reverse()
      .slice(-10)
      .map((b) => ({ label: b.period, value: Number(b.total.toFixed(2)) }));
  }

  /* ======================================================================== */
  /* 5) INCOMES REPORTS                                                       */
  /* ======================================================================== */
  else if (activeReport.startsWith("incomes-by-")) {
    const grouped = new Map<string, { name: string; count: number; net: number; tax: number; total: number }>();

    if (activeReport === "incomes-by-client") {
      for (const inv of invoices) {
        const k = inv.client.name;
        const cur = grouped.get(k) ?? { name: k, count: 0, net: 0, tax: 0, total: 0 };
        cur.count += 1;
        cur.net += Number(inv.subtotal);
        cur.tax += Number(inv.taxAmount);
        cur.total += Number(inv.total);
        grouped.set(k, cur);
      }
      for (const inc of opIncomes) {
        if (!inc.payer) continue;
        const k = inc.payer;
        const cur = grouped.get(k) ?? { name: k, count: 0, net: 0, tax: 0, total: 0 };
        cur.count += 1;
        cur.net += Number(inc.amount);
        cur.tax += Number(inc.taxAmount);
        cur.total += Number(inc.total);
        grouped.set(k, cur);
      }
    } else {
      for (const i of opIncomes) {
        let k = i.category || "Uncategorized";
        if (activeReport === "incomes-by-vendor") {
          k = i.payer || "Unspecified Source";
        } else if (activeReport === "incomes-by-entered-by") {
          const linkedEmp = i.treasuryAccountId
            ? empByTreasuryId.get(i.treasuryAccountId)
            : undefined;
          k = linkedEmp
            ? `${linkedEmp} (${i.treasuryAccount?.name || "Treasury"})`
            : i.treasuryAccount?.name || i.paymentMethod || "System";
        }
        const cur = grouped.get(k) ?? { name: k, count: 0, net: 0, tax: 0, total: 0 };
        cur.count += 1;
        cur.net += Number(i.amount);
        cur.tax += Number(i.taxAmount);
        cur.total += Number(i.total);
        grouped.set(k, cur);
      }
    }

    const grandTotal = Array.from(grouped.values()).reduce((s, g) => s + g.total, 0);
    const labelCol =
      activeReport === "incomes-by-category"
        ? "Category"
        : activeReport === "incomes-by-vendor"
          ? "Vendor / Source"
          : activeReport === "incomes-by-entered-by"
            ? "Staff / Treasury"
            : "Client";

    columns = [labelCol, "Count", "Net Amount", "VAT", "Gross Total", "Share %"];
    rows = Array.from(grouped.values())
      .sort((a, b) => b.total - a.total)
      .map((g) => [
        g.name,
        String(g.count),
        g.net.toFixed(2),
        g.tax.toFixed(2),
        g.total.toFixed(2),
        grandTotal > 0 ? `${((g.total / grandTotal) * 100).toFixed(1)}%` : "0.0%",
      ]);
    chartSeries = Array.from(grouped.values())
      .sort((a, b) => b.total - a.total)
      .slice(0, 8)
      .map((g) => ({ label: g.name, value: Number(g.total.toFixed(2)) }));
  }

  /* ======================================================================== */
  /* 6) INCOME PERIODIC REPORTS                                               */
  /* ======================================================================== */
  else {
    const periodFn = (d: Date) => {
      const iso = d.toISOString();
      if (activeReport === "incomes-daily") return iso.slice(0, 10);
      if (activeReport === "incomes-weekly") return getIsoWeekKey(d);
      if (activeReport === "incomes-monthly") return iso.slice(0, 7);
      return iso.slice(0, 4);
    };
    const buckets = new Map<string, { period: string; count: number; net: number; tax: number; total: number }>();
    for (const i of opIncomes) {
      const p = periodFn(i.incomeDate);
      const cur = buckets.get(p) ?? { period: p, count: 0, net: 0, tax: 0, total: 0 };
      cur.count += 1;
      cur.net += Number(i.amount);
      cur.tax += Number(i.taxAmount);
      cur.total += Number(i.total);
      buckets.set(p, cur);
    }
    for (const inv of invoices) {
      const p = periodFn(inv.issueDate);
      const cur = buckets.get(p) ?? { period: p, count: 0, net: 0, tax: 0, total: 0 };
      cur.count += 1;
      cur.net += Number(inv.subtotal);
      cur.tax += Number(inv.taxAmount);
      cur.total += Number(inv.total);
      buckets.set(p, cur);
    }
    const sorted = Array.from(buckets.values()).sort((a, b) =>
      b.period.localeCompare(a.period)
    );
    columns = ["Period", "Entries Count", "Net Amount", "VAT", "Gross Total"];
    rows = sorted.map((b) => [
      b.period,
      String(b.count),
      b.net.toFixed(2),
      b.tax.toFixed(2),
      b.total.toFixed(2),
    ]);
    chartSeries = [...sorted]
      .reverse()
      .slice(-10)
      .map((b) => ({ label: b.period, value: Number(b.total.toFixed(2)) }));
  }

  return {
    sectionTitle: "Accounting Reports",
    sectionTitleAr: "التقارير المحاسبية",
    options: ACCOUNTING_REPORT_OPTIONS,
    activeReport,
    kpis,
    columns,
    rows,
    chartSeries,
  };
}
