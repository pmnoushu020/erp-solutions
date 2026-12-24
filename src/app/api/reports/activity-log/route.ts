import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/api-utils";
import { getOrCreateDefaultWorkspace } from "@/lib/workspace";
import { requireAuthorizedUser } from "@/lib/auth";

export interface UnifiedActivityEvent {
  id: string;
  module: string;
  action: string;
  ref: string;
  title: string;
  actor: string;
  amount: number | null;
  currency: string | null;
  date: string;
}

export async function GET(request: NextRequest) {
  try {
    const auth = await requireAuthorizedUser("reports", "view");
    if (auth.errorResponse) return auth.errorResponse;

    const workspace = await getOrCreateDefaultWorkspace();
    const { searchParams } = new URL(request.url);
    const modFilter = (searchParams.get("module") ?? "ALL").toUpperCase();
    const search = (searchParams.get("search") ?? "").trim().toLowerCase();
    const from = searchParams.get("from") ?? "";
    const to = searchParams.get("to") ?? "";
    const curr = workspace.defaultCurrency || "SAR";

    const [
      auditLogs,
      invoices,
      purchaseInvoices,
      clientPayments,
      supplierPayments,
      incomes,
      expenses,
      journals,
      employees,
      assets,
      requisitions,
    ] = await Promise.all([
      prisma.activityLog.findMany({
        where: { workspaceId: workspace.id },
        orderBy: [{ createdAt: "desc" }],
        take: 150,
      }),
      prisma.invoice.findMany({
        where: { workspaceId: workspace.id },
        include: { client: { select: { name: true } } },
        orderBy: [{ createdAt: "desc" }],
        take: 60,
      }),
      prisma.purchaseInvoice.findMany({
        where: { workspaceId: workspace.id },
        include: { supplier: { select: { name: true } } },
        orderBy: [{ createdAt: "desc" }],
        take: 60,
      }),
      prisma.clientPayment.findMany({
        where: { workspaceId: workspace.id },
        include: { client: { select: { name: true } } },
        orderBy: [{ createdAt: "desc" }],
        take: 50,
      }),
      prisma.supplierPayment.findMany({
        where: { workspaceId: workspace.id },
        include: { supplier: { select: { name: true } } },
        orderBy: [{ createdAt: "desc" }],
        take: 50,
      }),
      prisma.income.findMany({
        where: { workspaceId: workspace.id },
        orderBy: [{ createdAt: "desc" }],
        take: 60,
      }),
      prisma.expense.findMany({
        where: { workspaceId: workspace.id },
        orderBy: [{ createdAt: "desc" }],
        take: 60,
      }),
      prisma.journalEntry.findMany({
        where: { workspaceId: workspace.id },
        orderBy: [{ createdAt: "desc" }],
        take: 60,
      }),
      prisma.employee.findMany({
        where: { workspaceId: workspace.id },
        orderBy: [{ createdAt: "desc" }],
        take: 40,
      }),
      prisma.fixedAsset.findMany({
        where: { workspaceId: workspace.id },
        orderBy: [{ createdAt: "desc" }],
        take: 40,
      }),
      prisma.requisition.findMany({
        where: { workspaceId: workspace.id },
        orderBy: [{ createdAt: "desc" }],
        take: 40,
      }),
    ]);

    const events: UnifiedActivityEvent[] = [
      ...auditLogs.map((a) => ({
        id: `log-${a.id}`,
        module: a.module,
        action: a.action,
        ref: a.entityType,
        title: a.entityLabel,
        actor: a.actorName,
        amount: a.amount !== null ? Number(a.amount) : null,
        currency: a.currency,
        date: a.createdAt.toISOString(),
      })),
      ...invoices.map((i) => ({
        id: `inv-${i.id}`,
        module: "SALES",
        action: i.status,
        ref: i.invoiceNumber,
        title: `Sales Invoice ${i.invoiceNumber} — ${i.client.name}`,
        actor: "Sales",
        amount: Number(i.total),
        currency: i.currency,
        date: i.createdAt.toISOString(),
      })),
      ...purchaseInvoices.map((p) => ({
        id: `pinv-${p.id}`,
        module: "PURCHASES",
        action: p.status,
        ref: p.invoiceNumber,
        title: `Purchase Invoice ${p.invoiceNumber} — ${p.supplier.name}`,
        actor: "Purchases",
        amount: Number(p.total),
        currency: p.currency,
        date: p.createdAt.toISOString(),
      })),
      ...clientPayments.map((cp) => ({
        id: `cp-${cp.id}`,
        module: "CLIENTS",
        action: "PAYMENT_RECEIVED",
        ref: cp.paymentNumber,
        title: `Client Payment ${cp.paymentNumber} — ${cp.client.name}`,
        actor: "Finance",
        amount: Number(cp.amount),
        currency: cp.currency,
        date: cp.createdAt.toISOString(),
      })),
      ...supplierPayments.map((sp) => ({
        id: `sp-${sp.id}`,
        module: "PURCHASES",
        action: "PAYMENT_SENT",
        ref: sp.paymentNumber,
        title: `Supplier Payment ${sp.paymentNumber} — ${sp.supplier.name}`,
        actor: "Finance",
        amount: Number(sp.amount),
        currency: sp.currency,
        date: sp.createdAt.toISOString(),
      })),
      ...incomes.map((inc) => ({
        id: `inc-${inc.id}`,
        module: "FINANCE",
        action: inc.category === "Transfer In" ? "TRANSFER_IN" : "INCOME",
        ref: inc.incomeNumber,
        title: `${inc.description}${inc.payer ? ` (${inc.payer})` : ""}`,
        actor: "Treasury",
        amount: Number(inc.total),
        currency: inc.currency,
        date: inc.createdAt.toISOString(),
      })),
      ...expenses.map((exp) => ({
        id: `exp-${exp.id}`,
        module: "FINANCE",
        action: exp.category === "Transfer Out" ? "TRANSFER_OUT" : "EXPENSE",
        ref: exp.expenseNumber,
        title: `${exp.description}${exp.vendor ? ` (${exp.vendor})` : ""}`,
        actor: "Treasury",
        amount: Number(exp.total),
        currency: exp.currency,
        date: exp.createdAt.toISOString(),
      })),
      ...journals.map((j) => ({
        id: `jrn-${j.id}`,
        module: "ACCOUNTING",
        action: j.status,
        ref: j.entryNumber,
        title: `Journal ${j.entryNumber} (${j.sourceType})${j.description ? ` — ${j.description}` : ""}`,
        actor: "Accounting",
        amount: Number(j.totalDebit),
        currency: j.currency,
        date: j.createdAt.toISOString(),
      })),
      ...assets.map((fa) => ({
        id: `ast-${fa.id}`,
        module: "ACCOUNTING",
        action: "ASSET_REGISTERED",
        ref: fa.assetCode,
        title: `Fixed Asset ${fa.assetCode} — ${fa.name}${fa.usedBy ? ` (Used by: ${fa.usedBy})` : ""}`,
        actor: fa.usedBy || "Accounting",
        amount: Number(fa.purchaseCost),
        currency: fa.currency,
        date: fa.createdAt.toISOString(),
      })),
      ...employees.map((emp) => ({
        id: `emp-${emp.id}`,
        module: "EMPLOYEES",
        action: emp.status,
        ref: emp.employeeCode,
        title: `Employee ${emp.employeeCode} — ${emp.fullName}${emp.jobTitle ? ` (${emp.jobTitle})` : ""}`,
        actor: "HR / Admin",
        amount: Number(emp.salary),
        currency: emp.currency || curr,
        date: emp.createdAt.toISOString(),
      })),
      ...requisitions.map((req) => ({
        id: `req-${req.id}`,
        module: "INVENTORY",
        action: req.type,
        ref: req.requisitionNumber,
        title: `Requisition ${req.requisitionNumber} — ${req.warehouse}${req.targetWarehouse ? ` → ${req.targetWarehouse}` : ""}`,
        actor: "Inventory",
        amount: null,
        currency: null,
        date: req.createdAt.toISOString(),
      })),
    ];

    events.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

    const moduleCounts: Record<string, number> = {};
    for (const ev of events) {
      moduleCounts[ev.module] = (moduleCounts[ev.module] ?? 0) + 1;
    }

    const filtered = events.filter((ev) => {
      if (modFilter !== "ALL" && ev.module !== modFilter) return false;
      const d = ev.date.slice(0, 10);
      if (from && d < from) return false;
      if (to && d > to) return false;
      if (search) {
        const hay = `${ev.module} ${ev.action} ${ev.ref} ${ev.title} ${ev.actor}`.toLowerCase();
        if (!hay.includes(search)) return false;
      }
      return true;
    });

    return NextResponse.json({
      events: filtered.slice(0, 250),
      totalCount: filtered.length,
      moduleCounts,
      currency: curr,
    });
  } catch (error) {
    return handleApiError(error, "Failed to load system activity log");
  }
}
