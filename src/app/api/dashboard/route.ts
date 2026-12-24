import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/api-utils";
import { getOrCreateDefaultWorkspace } from "@/lib/workspace";
import { requireAuthorizedUser } from "@/lib/auth";

export async function GET() {
  try {
    const auth = await requireAuthorizedUser("dashboard", "view");
    if (auth.errorResponse) return auth.errorResponse;

    const ws = await getOrCreateDefaultWorkspace();

    const [
      invoices,
      clientsCount,
      clientPayments,
      treasuries,
      incomes,
      expenses,
      zatca,
      branches,
    ] = await Promise.all([
      prisma.invoice.findMany({
        where: { workspaceId: ws.id },
        include: { client: { select: { id: true, name: true } } },
        orderBy: [{ issueDate: "desc" }],
      }),
      prisma.client.count({ where: { workspaceId: ws.id, isActive: true } }),
      prisma.clientPayment.findMany({
        where: { workspaceId: ws.id },
        include: {
          client: { select: { name: true } },
          invoice: { select: { invoiceNumber: true } },
        },
        orderBy: [{ paymentDate: "desc" }],
      }),
      prisma.treasuryAccount.findMany({
        where: { workspaceId: ws.id, isActive: true },
        orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }],
        select: { id: true, name: true, nameAr: true, currency: true, currentBalance: true, isDefault: true },
      }),
      prisma.income.findMany({
        where: { workspaceId: ws.id, status: "RECEIVED" },
        select: { total: true, incomeDate: true, category: true },
      }),
      prisma.expense.findMany({
        where: { workspaceId: ws.id, status: "PAID" },
        select: { total: true, expenseDate: true, category: true },
      }),
      prisma.zatcaSettings.findUnique({ where: { workspaceId: ws.id } }),
      prisma.zatcaBranch.findMany({ where: { workspaceId: ws.id } }),
    ]);

    const totalInvoiced = invoices.reduce((s, i) => s + Number(i.total), 0);
    const totalCollected = invoices.reduce((s, i) => s + Number(i.paidAmount), 0);
    const openReceivables = Math.max(0, totalInvoiced - totalCollected);
    const overdueInvoices = invoices.filter(
      (i) =>
        Number(i.total) > Number(i.paidAmount) &&
        i.dueDate.getTime() < Date.now() &&
        i.status !== "CANCELLED"
    );

    // Monthly Invoices chart (last 6+ months present or chronological)
    const invMonthMap = new Map<
      string,
      { month: string; invoiced: number; collected: number; count: number }
    >();
    for (const inv of invoices) {
      const m = inv.issueDate.toISOString().slice(0, 7);
      const cur = invMonthMap.get(m) ?? {
        month: m,
        invoiced: 0,
        collected: 0,
        count: 0,
      };
      cur.invoiced += Number(inv.total);
      cur.collected += Number(inv.paidAmount);
      cur.count += 1;
      invMonthMap.set(m, cur);
    }
    const invoicesMonthly = Array.from(invMonthMap.values())
      .sort((a, b) => a.month.localeCompare(b.month))
      .slice(-8);

    // Invoice Status breakdown
    const statusMap = new Map<
      string,
      { status: string; count: number; amount: number }
    >();
    for (const inv of invoices) {
      const cur = statusMap.get(inv.status) ?? {
        status: inv.status,
        count: 0,
        amount: 0,
      };
      cur.count += 1;
      cur.amount += Number(inv.total);
      statusMap.set(inv.status, cur);
    }
    const invoiceStatuses = Array.from(statusMap.values());

    // Payments Chart (Monthly Client Payments + Direct Incomes vs Direct Expenses)
    const payMonthMap = new Map<
      string,
      { month: string; inflow: number; outflow: number }
    >();
    const touchPayMonth = (m: string) => {
      let cur = payMonthMap.get(m);
      if (!cur) {
        cur = { month: m, inflow: 0, outflow: 0 };
        payMonthMap.set(m, cur);
      }
      return cur;
    };
    for (const cp of clientPayments) {
      if (cp.status !== "COMPLETED") continue;
      touchPayMonth(cp.paymentDate.toISOString().slice(0, 7)).inflow += Number(
        cp.amount
      );
    }
    for (const inc of incomes) {
      if (inc.category === "Transfer In") continue;
      touchPayMonth(inc.incomeDate.toISOString().slice(0, 7)).inflow += Number(
        inc.total
      );
    }
    for (const exp of expenses) {
      if (exp.category === "Transfer Out") continue;
      touchPayMonth(exp.expenseDate.toISOString().slice(0, 7)).outflow += Number(
        exp.total
      );
    }
    const paymentsMonthly = Array.from(payMonthMap.values())
      .sort((a, b) => a.month.localeCompare(b.month))
      .slice(-8);

    // Payments by method
    const methodMap = new Map<string, { method: string; amount: number; count: number }>();
    for (const cp of clientPayments) {
      if (cp.status !== "COMPLETED") continue;
      const cur = methodMap.get(cp.paymentMethod) ?? {
        method: cp.paymentMethod,
        amount: 0,
        count: 0,
      };
      cur.amount += Number(cp.amount);
      cur.count += 1;
      methodMap.set(cp.paymentMethod, cur);
    }
    const paymentsByMethod = Array.from(methodMap.values()).sort(
      (a, b) => b.amount - a.amount
    );

    const totalCashBalance = treasuries.reduce(
      (s, t) => s + Number(t.currentBalance),
      0
    );

    // ZATCA Readiness Calculation (5 steps) — VAT & CR are optional
    const step1Done = Boolean(zatca?.phase);
    const step2Done = Boolean(zatca?.organizationName);
    const step3Done = branches.length > 0;
    const step4Done = Boolean(ws.invoiceLayout);
    const step5Done = Boolean(
      step1Done &&
        step2Done &&
        step3Done &&
        branches.some((b) => b.certificateStatus !== "NOT_CONNECTED")
    );
    const completedSteps = [step1Done, step2Done, step3Done, step4Done, step5Done].filter(
      Boolean
    ).length;

    return NextResponse.json({
      currency: ws.defaultCurrency || "SAR",
      kpis: {
        totalInvoiced,
        totalCollected,
        openReceivables,
        overdueCount: overdueInvoices.length,
        invoicesCount: invoices.length,
        clientsCount,
        totalCashBalance,
        paymentsCount: clientPayments.length,
      },
      invoicesMonthly,
      invoiceStatuses,
      recentInvoices: invoices.slice(0, 6).map((i) => ({
        id: i.id,
        invoiceNumber: i.invoiceNumber,
        clientName: i.client.name,
        issueDate: i.issueDate,
        total: Number(i.total),
        paidAmount: Number(i.paidAmount),
        status: i.status,
        currency: i.currency,
      })),
      paymentsMonthly,
      paymentsByMethod,
      recentPayments: clientPayments.slice(0, 6).map((p) => ({
        id: p.id,
        paymentNumber: p.paymentNumber,
        clientName: p.client.name,
        invoiceNumber: p.invoice?.invoiceNumber ?? "—",
        paymentDate: p.paymentDate,
        paymentMethod: p.paymentMethod,
        amount: Number(p.amount),
        currency: p.currency,
      })),
      treasuries,
      zatcaStatus: {
        organizationName: zatca?.organizationName ?? ws.name,
        vatNumber: zatca?.vatNumber ?? ws.vatNumber ?? "",
        phase: zatca?.phase ?? "PHASE_1",
        environment: zatca?.environment ?? "SANDBOX",
        branchesCount: branches.length,
        completedSteps,
        totalSteps: 5,
        isComplete: step5Done,
      },
    });
  } catch (error) {
    return handleApiError(error, "Failed to load dashboard data");
  }
}
