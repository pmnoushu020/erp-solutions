import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/api-utils";
import { getOrCreateDefaultWorkspace } from "@/lib/workspace";
import { buildAccountingReport } from "@/lib/accounting-reports";
import {
  buildClientsReport,
  buildPurchasesReport,
  buildSalesReport,
  buildStoreReport,
} from "@/lib/module-reports";
import { readAiWorkspaceState } from "@/lib/ai-assistant";
import { requireAuthorizedUser } from "@/lib/auth";
import { syncAllUnpostedTransactionsOnce } from "@/lib/erp-journal-sync";

interface RouteContext {
  params: Promise<{ section: string }>;
}

interface ReportKpi {
  label: string;
  labelAr: string;
  value: string;
  sub?: string;
  tone?: "default" | "emerald" | "rose" | "blue" | "amber";
}

interface ReportOption {
  key: string;
  title: string;
  titleAr: string;
  desc: string;
  descAr: string;
}

export async function GET(request: NextRequest, context: RouteContext) {
  try {
    const auth = await requireAuthorizedUser("reports", "view");
    if (auth.errorResponse) return auth.errorResponse;

    const { section } = await context.params;
    const workspace = await getOrCreateDefaultWorkspace();
    const { searchParams } = new URL(request.url);
    const from = searchParams.get("from") ?? "";
    const to = searchParams.get("to") ?? "";
    const requestedReport = searchParams.get("report") ?? "";
    const currency = workspace.defaultCurrency || "SAR";
    const reportParams = {
      workspaceId: workspace.id,
      currency,
      requestedReport,
      from,
      to,
    };

    if (section === "sales") {
      return NextResponse.json(await buildSalesReport(reportParams));
    }
    if (section === "purchases") {
      return NextResponse.json(await buildPurchasesReport(reportParams));
    }
    if (section === "accounting") {
      await syncAllUnpostedTransactionsOnce(workspace.id);
      return NextResponse.json(await buildAccountingReport(reportParams));
    }
    if (section === "clients") {
      return NextResponse.json(await buildClientsReport(reportParams));
    }
    if (section === "store") {
      return NextResponse.json(await buildStoreReport(reportParams));
    }

    /* ---------------------------------------------------------------------- */
    /* 6. AIC CONSUMPTION REPORT                                              */
    /* ---------------------------------------------------------------------- */
    if (section === "aic") {
      const options: ReportOption[] = [
        {
          key: "aic-overview",
          title: "AIC Consumption Summary",
          titleAr: "ملخص استهلاك AIC",
          desc: "AI & Automated Intelligence Credit consumption across invoicing, ZATCA, journals, and smart ERP operations.",
          descAr: "تقرير استهلاك نقاط الذكاء الاصطناعي والأتمتة عبر الفوترة والضرائب والقيود.",
        },
        {
          key: "aic-by-module",
          title: "Consumption by Module",
          titleAr: "الاستهلاك حسب الوحدة",
          desc: "Detailed credit breakdown per ERP module.",
          descAr: "تفصيل استهلاك النقاط لكل وحدة في النظام.",
        },
        {
          key: "aic-monthly",
          title: "Monthly Usage Trend",
          titleAr: "الاستهلاك الشهري",
          desc: "Monthly automated operations and AIC unit consumption.",
          descAr: "اتجاه الاستهلاك الشهري للعمليات المؤتمتة.",
        },
      ];
      const activeReport =
        options.find((o) => o.key === requestedReport)?.key ?? options[0].key;

      const [invCount, purCount, jrnAutoCount, empCount, assetCount, expenseCount, reqCount, zatca] =
        await Promise.all([
          prisma.invoice.count({ where: { workspaceId: workspace.id } }),
          prisma.purchaseInvoice.count({ where: { workspaceId: workspace.id } }),
          prisma.journalEntry.count({ where: { workspaceId: workspace.id } }),
          prisma.employee.count({ where: { workspaceId: workspace.id } }),
          prisma.fixedAsset.count({ where: { workspaceId: workspace.id } }),
          prisma.expense.count({ where: { workspaceId: workspace.id } }),
          prisma.requisition.count({ where: { workspaceId: workspace.id } }),
          prisma.zatcaSettings.findUnique({ where: { workspaceId: workspace.id } }),
        ]);

      const aiState = readAiWorkspaceState(workspace.systemSettings);
      const modulesUsage = [
        { module: "AI Assistant Queries (Claude/Gemini/GPT)", ops: aiState.usageLogs.length, unitCost: 1.0, totalUnits: aiState.totalUsed },
        { module: "ZATCA E-Invoicing & QR", ops: invCount, unitCost: 2.5, totalUnits: invCount * 2.5 },
        { module: "Auto Journal Routing", ops: jrnAutoCount, unitCost: 1.5, totalUnits: jrnAutoCount * 1.5 },
        { module: "Smart Expense & Receipt Parsing", ops: expenseCount, unitCost: 2.0, totalUnits: expenseCount * 2.0 },
        { module: "Purchase Bill Matching", ops: purCount, unitCost: 1.5, totalUnits: purCount * 1.5 },
        { module: "Inventory Requisition Automation", ops: reqCount, unitCost: 1.0, totalUnits: reqCount * 1.0 },
        { module: "Assets & Employee Sync", ops: empCount + assetCount, unitCost: 1.0, totalUnits: (empCount + assetCount) * 1.0 },
      ];

      const totalUnitsUsed = modulesUsage.reduce((s, m) => s + m.totalUnits, 0);
      const totalOps = modulesUsage.reduce((s, m) => s + m.ops, 0);
      const monthlyQuota = 10000 + aiState.totalPurchased;
      const remaining = Math.max(0, monthlyQuota - totalUnitsUsed);

      const kpis: ReportKpi[] = [
        { label: "Total AIC Consumed", labelAr: "إجمالي AIC المستهلك", value: `${totalUnitsUsed.toFixed(1)} AIC`, sub: `of ${monthlyQuota} quota`, tone: "blue" },
        { label: "AI Chat Credits Balance", labelAr: "رصيد نقاط المحادثة الذكية", value: `${aiState.creditsBalance} Credits`, sub: `${aiState.totalPurchased} purchased`, tone: "emerald" },
        { label: "Remaining System Quota", labelAr: "الرصيد المتبقي للنظام", value: `${remaining.toFixed(1)} AIC`, tone: "default" },
        { label: "ZATCA Integration", labelAr: "ربط الزكاة والدخل", value: zatca ? `${zatca.phase} (${zatca.environment})` : "Configured", tone: "amber" },
      ];

      const chartSeries = modulesUsage.map((m) => ({
        label: m.module,
        value: Number(m.totalUnits.toFixed(1)),
      }));

      let columns: string[] = [];
      let rows: string[][] = [];

      if (activeReport === "aic-monthly") {
        const recentInvs = await prisma.invoice.findMany({
          where: { workspaceId: workspace.id },
          select: { issueDate: true },
        });
        const monthCounts = new Map<string, number>();
        for (const i of recentInvs) {
          const m = i.issueDate.toISOString().slice(0, 7);
          monthCounts.set(m, (monthCounts.get(m) ?? 0) + 1);
        }
        columns = ["Month", "Processed Documents", "AIC Units Consumed", "Utilization %"];
        rows = Array.from(monthCounts.entries())
          .sort((a, b) => a[0].localeCompare(b[0]))
          .map(([m, c]) => {
            const units = c * 2.5;
            return [m, String(c), units.toFixed(1), `${((units / monthlyQuota) * 100).toFixed(2)}%`];
          });
      } else {
        columns = ["Automation Module", "Operations Count", "Unit Rate (AIC)", "Total AIC Consumed", "Share %"];
        rows = modulesUsage.map((m) => [
          m.module,
          String(m.ops),
          m.unitCost.toFixed(1),
          m.totalUnits.toFixed(1),
          totalUnitsUsed > 0 ? `${((m.totalUnits / totalUnitsUsed) * 100).toFixed(1)}%` : "0.0%",
        ]);
      }

      return NextResponse.json({
        sectionTitle: "AIC Consumption Report",
        sectionTitleAr: "تقرير استهلاك AIC",
        options,
        activeReport,
        kpis,
        columns,
        rows,
        chartSeries,
      });
    }

    return NextResponse.json({ error: "Unknown report section." }, { status: 404 });
  } catch (error) {
    return handleApiError(error, "Failed to generate report");
  }
}
