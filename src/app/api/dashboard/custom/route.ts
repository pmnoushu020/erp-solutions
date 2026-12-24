import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/api-utils";
import { getOrCreateDefaultWorkspace } from "@/lib/workspace";
import { logActivity } from "@/lib/employees";
import { requireAuthorizedUser } from "@/lib/auth";

export type RelationType =
  | "CLIENT_INVOICES_PAYMENTS"
  | "SUPPLIER_BILLS_PAYMENTS"
  | "TREASURY_INCOMES_EXPENSES"
  | "EMPLOYEE_TREASURY_ASSETS"
  | "PRODUCT_SALES_STOCK"
  | "ZATCA_COMPLIANCE_INVOICES";

export interface CustomDashboardItem {
  id: string;
  name: string;
  nameAr: string;
  description: string;
  relation: RelationType;
  widgets: Array<"kpis" | "chart" | "table">;
  dateRange: "ALL" | "30D" | "90D" | "YEAR";
  isDefault: boolean;
  createdAt: string;
}

const DEFAULT_CUSTOM_DASHBOARDS: CustomDashboardItem[] = [
  {
    id: "dash-client-rel",
    name: "Clients ↔ Invoices & Payments",
    nameAr: "العملاء ↔ الفواتير والمدفوعات",
    description:
      "Tracks client billing volume, received payments, and outstanding receivables across accounts.",
    relation: "CLIENT_INVOICES_PAYMENTS",
    widgets: ["kpis", "chart", "table"],
    dateRange: "ALL",
    isDefault: true,
    createdAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "dash-treasury-rel",
    name: "Treasuries ↔ Cash Flows & Staff",
    nameAr: "الخزائن ↔ التدفقات النقدية والموظفين",
    description:
      "Links cash treasuries and bank accounts with inflows, outflows, and assigned employees.",
    relation: "TREASURY_INCOMES_EXPENSES",
    widgets: ["kpis", "chart", "table"],
    dateRange: "ALL",
    isDefault: false,
    createdAt: "2026-01-01T00:00:00.000Z",
  },
];

function readCustomDashboards(rawSystem: unknown): CustomDashboardItem[] {
  const obj =
    rawSystem && typeof rawSystem === "object" && !Array.isArray(rawSystem)
      ? (rawSystem as Record<string, unknown>)
      : {};
  if (Array.isArray(obj.customDashboards) && obj.customDashboards.length > 0) {
    return obj.customDashboards as CustomDashboardItem[];
  }
  return [...DEFAULT_CUSTOM_DASHBOARDS];
}

function dateCutoff(range: CustomDashboardItem["dateRange"]): Date | null {
  const now = new Date();
  if (range === "30D") {
    const d = new Date(now);
    d.setDate(d.getDate() - 30);
    return d;
  }
  if (range === "90D") {
    const d = new Date(now);
    d.setDate(d.getDate() - 90);
    return d;
  }
  if (range === "YEAR") {
    return new Date(now.getFullYear(), 0, 1);
  }
  return null;
}

async function computeRelationData(
  workspaceId: string,
  curr: string,
  dash: CustomDashboardItem
) {
  const cutoff = dateCutoff(dash.dateRange);

  if (dash.relation === "CLIENT_INVOICES_PAYMENTS") {
    const [clients, invoices, payments] = await Promise.all([
      prisma.client.findMany({ where: { workspaceId }, orderBy: { name: "asc" } }),
      prisma.invoice.findMany({
        where: { workspaceId, ...(cutoff ? { issueDate: { gte: cutoff } } : {}) },
      }),
      prisma.clientPayment.findMany({
        where: {
          workspaceId,
          status: "COMPLETED",
          ...(cutoff ? { paymentDate: { gte: cutoff } } : {}),
        },
      }),
    ]);
    const totalBilled = invoices.reduce((s, i) => s + Number(i.total), 0);
    const totalPaid = payments.reduce((s, p) => s + Number(p.amount), 0);

    const rows = clients.map((c) => {
      const cInvs = invoices.filter((i) => i.clientId === c.id);
      const cPays = payments.filter((p) => p.clientId === c.id);
      const billed = cInvs.reduce((s, i) => s + Number(i.total), 0);
      const paid = cPays.reduce((s, p) => s + Number(p.amount), 0);
      return [
        c.clientCode,
        c.name,
        String(cInvs.length),
        billed.toFixed(2),
        paid.toFixed(2),
        Math.max(0, billed - paid).toFixed(2),
      ];
    });
    return {
      kpis: [
        { label: "Linked Clients", labelAr: "العملاء", value: String(clients.length) },
        { label: "Invoiced", labelAr: "المفوتر", value: `${totalBilled.toFixed(2)} ${curr}` },
        { label: "Collected", labelAr: "المحصل", value: `${totalPaid.toFixed(2)} ${curr}` },
        { label: "Balance Due", labelAr: "المستحق", value: `${Math.max(0, totalBilled - totalPaid).toFixed(2)} ${curr}` },
      ],
      chart: rows.slice(0, 8).map((r) => ({ label: r[1], value: Number(r[3]) })),
      columns: ["Code", "Client", "Invoices", "Total Billed", "Collected", "Balance Due"],
      rows,
    };
  }

  if (dash.relation === "SUPPLIER_BILLS_PAYMENTS") {
    const [suppliers, bills, payments] = await Promise.all([
      prisma.supplier.findMany({ where: { workspaceId }, orderBy: { name: "asc" } }),
      prisma.purchaseInvoice.findMany({
        where: { workspaceId, ...(cutoff ? { issueDate: { gte: cutoff } } : {}) },
      }),
      prisma.supplierPayment.findMany({
        where: {
          workspaceId,
          status: "COMPLETED",
          ...(cutoff ? { paymentDate: { gte: cutoff } } : {}),
        },
      }),
    ]);
    const totalBilled = bills.reduce((s, b) => s + Number(b.total), 0);
    const totalPaid = payments.reduce((s, p) => s + Number(p.amount), 0);
    const rows = suppliers.map((sup) => {
      const sBills = bills.filter((b) => b.supplierId === sup.id);
      const sPays = payments.filter((p) => p.supplierId === sup.id);
      const billed = sBills.reduce((s, b) => s + Number(b.total), 0);
      const paid = sPays.reduce((s, p) => s + Number(p.amount), 0);
      return [
        sup.supplierCode,
        sup.name,
        String(sBills.length),
        billed.toFixed(2),
        paid.toFixed(2),
        Math.max(0, billed - paid).toFixed(2),
      ];
    });
    return {
      kpis: [
        { label: "Suppliers", labelAr: "الموردون", value: String(suppliers.length) },
        { label: "Purchase Bills", labelAr: "فواتير المشتريات", value: `${totalBilled.toFixed(2)} ${curr}` },
        { label: "Supplier Payments", labelAr: "المدفوعات", value: `${totalPaid.toFixed(2)} ${curr}` },
        { label: "Payable Due", labelAr: "المستحق", value: `${Math.max(0, totalBilled - totalPaid).toFixed(2)} ${curr}` },
      ],
      chart: rows.slice(0, 8).map((r) => ({ label: r[1], value: Number(r[3]) })),
      columns: ["Code", "Supplier", "Bills", "Total Billed", "Paid", "Payable Due"],
      rows,
    };
  }

  if (dash.relation === "TREASURY_INCOMES_EXPENSES") {
    const [accounts, incomes, expenses, employees] = await Promise.all([
      prisma.treasuryAccount.findMany({ where: { workspaceId }, orderBy: { createdAt: "asc" } }),
      prisma.income.findMany({
        where: { workspaceId, status: "RECEIVED", ...(cutoff ? { incomeDate: { gte: cutoff } } : {}) },
      }),
      prisma.expense.findMany({
        where: { workspaceId, status: "PAID", ...(cutoff ? { expenseDate: { gte: cutoff } } : {}) },
      }),
      prisma.employee.findMany({
        where: { workspaceId },
        select: { fullName: true, defaultTreasuryId: true },
      }),
    ]);
    const totalBal = accounts.reduce((s, a) => s + Number(a.currentBalance), 0);
    const totalIn = incomes.reduce((s, i) => s + Number(i.total), 0);
    const totalOut = expenses.reduce((s, e) => s + Number(e.total), 0);

    const rows = accounts.map((acc) => {
      const inc = incomes.filter((i) => i.treasuryAccountId === acc.id).reduce((s, i) => s + Number(i.total), 0);
      const exp = expenses.filter((e) => e.treasuryAccountId === acc.id).reduce((s, e) => s + Number(e.total), 0);
      const staff = employees.filter((e) => e.defaultTreasuryId === acc.id).map((e) => e.fullName).join(", ") || "—";
      return [
        acc.name,
        acc.type,
        staff,
        inc.toFixed(2),
        exp.toFixed(2),
        Number(acc.currentBalance).toFixed(2),
      ];
    });
    return {
      kpis: [
        { label: "Treasuries", labelAr: "الخزائن", value: String(accounts.length) },
        { label: "Total Inflow", labelAr: "إجمالي الوارد", value: `${totalIn.toFixed(2)} ${curr}` },
        { label: "Total Outflow", labelAr: "إجمالي الصادر", value: `${totalOut.toFixed(2)} ${curr}` },
        { label: "Cash Balance", labelAr: "إجمالي الرصيد", value: `${totalBal.toFixed(2)} ${curr}` },
      ],
      chart: accounts.map((a) => ({ label: a.name, value: Number(a.currentBalance) })),
      columns: ["Treasury / Bank", "Type", "Assigned Staff", "Inflows", "Outflows", "Current Balance"],
      rows,
    };
  }

  if (dash.relation === "EMPLOYEE_TREASURY_ASSETS") {
    const [employees, assets] = await Promise.all([
      prisma.employee.findMany({
        where: { workspaceId },
        include: {
          role: { select: { name: true } },
          defaultTreasury: { select: { name: true } },
          defaultWarehouse: { select: { name: true } },
        },
        orderBy: { fullName: "asc" },
      }),
      prisma.fixedAsset.findMany({ where: { workspaceId } }),
    ]);
    const totalPayroll = employees.reduce((s, e) => s + Number(e.salary), 0);
    const rows = employees.map((emp) => {
      const empAssets = assets.filter((a) => a.usedBy === emp.fullName);
      return [
        emp.employeeCode,
        emp.fullName,
        emp.role?.name ?? "—",
        emp.defaultTreasury?.name ?? "—",
        emp.defaultWarehouse?.name ?? "—",
        String(empAssets.length),
      ];
    });
    return {
      kpis: [
        { label: "Employees", labelAr: "الموظفون", value: String(employees.length) },
        { label: "Active Staff", labelAr: "النشطون", value: String(employees.filter((e) => e.status === "ACTIVE").length) },
        { label: "Assigned Assets", labelAr: "الأصول المعينة", value: String(assets.filter((a) => a.usedBy).length) },
        { label: "Monthly Payroll", labelAr: "إجمالي الرواتب", value: `${totalPayroll.toFixed(2)} ${curr}` },
      ],
      chart: employees.slice(0, 8).map((e) => ({ label: e.fullName, value: Number(e.salary) })),
      columns: ["Code", "Employee", "Role", "Default Treasury", "Warehouse", "Assets"],
      rows,
    };
  }

  if (dash.relation === "PRODUCT_SALES_STOCK") {
    const [products, items] = await Promise.all([
      prisma.product.findMany({ where: { workspaceId }, orderBy: { name: "asc" } }),
      prisma.invoiceItem.findMany({
        where: { invoice: { workspaceId, ...(cutoff ? { issueDate: { gte: cutoff } } : {}) } },
      }),
    ]);
    const totalStockVal = products.reduce((s, p) => s + Number(p.stockQty) * Number(p.costPrice), 0);
    const rows = products.map((p) => {
      const sold = items
        .filter((it) => it.description.trim().toLowerCase() === p.name.trim().toLowerCase())
        .reduce((s, it) => s + Number(it.quantity), 0);
      return [
        p.code,
        p.name,
        Number(p.stockQty).toFixed(2),
        sold.toFixed(2),
        Number(p.sellingPrice).toFixed(2),
        (Number(p.stockQty) * Number(p.costPrice)).toFixed(2),
      ];
    });
    return {
      kpis: [
        { label: "Catalog Items", labelAr: "الأصناف", value: String(products.length) },
        { label: "Stock Cost Value", labelAr: "قيمة المخزون", value: `${totalStockVal.toFixed(2)} ${curr}` },
        { label: "Total Units Sold", labelAr: "الوحدات المباعة", value: items.reduce((s, i) => s + Number(i.quantity), 0).toFixed(0) },
        { label: "Low Stock Items", labelAr: "تنبيهات النقص", value: String(products.filter((p) => p.type === "PRODUCT" && Number(p.stockQty) <= Number(p.lowStockAlert)).length) },
      ],
      chart: rows.slice(0, 8).map((r) => ({ label: r[1], value: Number(r[5]) })),
      columns: ["Code", "Product", "On Hand", "Qty Sold", "Unit Price", "Stock Cost Value"],
      rows,
    };
  }

  // ZATCA_COMPLIANCE_INVOICES
  const [zatca, branches, invoices] = await Promise.all([
    prisma.zatcaSettings.findUnique({ where: { workspaceId } }),
    prisma.zatcaBranch.findMany({ where: { workspaceId } }),
    prisma.invoice.findMany({
      where: { workspaceId, ...(cutoff ? { issueDate: { gte: cutoff } } : {}) },
      include: { client: { select: { name: true, vatNumber: true } } },
      orderBy: { issueDate: "desc" },
    }),
  ]);
  const totalTax = invoices.reduce((s, i) => s + Number(i.taxAmount), 0);
  const rows = invoices.slice(0, 30).map((i) => [
    i.invoiceNumber,
    i.client.name,
    i.client.vatNumber ? "B2B Standard" : "B2C Simplified",
    Number(i.subtotal).toFixed(2),
    Number(i.taxAmount).toFixed(2),
    i.status,
  ]);
  return {
    kpis: [
      { label: "ZATCA Phase", labelAr: "المرحلة", value: zatca?.phase ?? "PHASE_1" },
      { label: "Environment", labelAr: "البيئة", value: zatca?.environment ?? "SANDBOX" },
      { label: "Registered Branches", labelAr: "الفروع", value: String(branches.length) },
      { label: "Total VAT Reported", labelAr: "إجمالي الضريبة", value: `${totalTax.toFixed(2)} ${curr}` },
    ],
    chart: branches.map((b) => ({ label: `${b.branchCode} ${b.branchName}`, value: invoices.length })),
    columns: ["Invoice #", "Client", "Invoice Type", "Taxable", "VAT", "Status"],
    rows,
  };
}

export async function GET(request: NextRequest) {
  try {
    const auth = await requireAuthorizedUser("dashboard", "view");
    if (auth.errorResponse) return auth.errorResponse;

    const ws = await getOrCreateDefaultWorkspace();
    const { searchParams } = new URL(request.url);
    const activeId = searchParams.get("id") || "";
    const dashboards = readCustomDashboards(ws.systemSettings);
    const selected =
      dashboards.find((d) => d.id === activeId) ??
      dashboards.find((d) => d.isDefault) ??
      dashboards[0];

    const previewData = selected
      ? await computeRelationData(ws.id, ws.defaultCurrency || "SAR", selected)
      : null;

    return NextResponse.json({
      dashboards,
      activeDashboard: selected ?? null,
      previewData,
    });
  } catch (error) {
    return handleApiError(error, "Failed to load custom dashboards");
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requireAuthorizedUser("dashboard", "create");
    if (auth.errorResponse) return auth.errorResponse;

    const ws = await getOrCreateDefaultWorkspace();
    const body = await request.json();
    const name = String(body.name || "").trim();
    if (!name) {
      return NextResponse.json({ error: "Dashboard name is required." }, { status: 400 });
    }

    const currentList = readCustomDashboards(ws.systemSettings);
    const item: CustomDashboardItem = {
      id: `dash-${Date.now().toString(36)}`,
      name,
      nameAr: String(body.nameAr || "").trim() || name,
      description: String(body.description || "").trim(),
      relation: (body.relation || "CLIENT_INVOICES_PAYMENTS") as RelationType,
      widgets: Array.isArray(body.widgets) && body.widgets.length > 0 ? body.widgets : ["kpis", "chart", "table"],
      dateRange: (body.dateRange || "ALL") as CustomDashboardItem["dateRange"],
      isDefault: Boolean(body.isDefault),
      createdAt: new Date().toISOString(),
    };

    const nextList = item.isDefault
      ? [item, ...currentList.map((d) => ({ ...d, isDefault: false }))]
      : [item, ...currentList];

    const sysRoot =
      ws.systemSettings && typeof ws.systemSettings === "object" && !Array.isArray(ws.systemSettings)
        ? (ws.systemSettings as Record<string, unknown>)
        : {};

    await prisma.workspace.update({
      where: { id: ws.id },
      data: {
        systemSettings: { ...sysRoot, customDashboards: nextList } as never,
      },
    });

    await logActivity({
      workspaceId: ws.id,
      module: "DASHBOARD",
      action: "CREATE",
      entityType: "CustomDashboard",
      entityId: item.id,
      entityLabel: `${item.name} (${item.relation})`,
    });

    return NextResponse.json({ dashboard: item, dashboards: nextList }, { status: 201 });
  } catch (error) {
    return handleApiError(error, "Failed to create custom dashboard");
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const auth = await requireAuthorizedUser("dashboard", "delete");
    if (auth.errorResponse) return auth.errorResponse;

    const ws = await getOrCreateDefaultWorkspace();
    const { searchParams } = new URL(request.url);
    const id = (searchParams.get("id") || "").trim();
    const currentList = readCustomDashboards(ws.systemSettings);
    const nextList = currentList.filter((d) => d.id !== id);
    const sysRoot =
      ws.systemSettings && typeof ws.systemSettings === "object" && !Array.isArray(ws.systemSettings)
        ? (ws.systemSettings as Record<string, unknown>)
        : {};

    await prisma.workspace.update({
      where: { id: ws.id },
      data: {
        systemSettings: { ...sysRoot, customDashboards: nextList } as never,
      },
    });
    return NextResponse.json({ ok: true, dashboards: nextList });
  } catch (error) {
    return handleApiError(error, "Failed to delete custom dashboard");
  }
}
