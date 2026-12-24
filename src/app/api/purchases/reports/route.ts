import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/api-utils";
import { getOrCreateDefaultWorkspace } from "@/lib/workspace";
import { requireAuthorizedUser } from "@/lib/auth";

export async function GET(request: NextRequest) {
  try {
    const auth = await requireAuthorizedUser("purchases", "view");
    if (auth.errorResponse) return auth.errorResponse;

    const workspace = await getOrCreateDefaultWorkspace();
    const { searchParams } = new URL(request.url);
    const report = searchParams.get("report") ?? "suppliers-list";
    const mode = searchParams.get("mode") ?? "view";

    const [suppliers, invoices, payments, debitNotes, refunds] =
      await Promise.all([
        prisma.supplier.findMany({
          where: { workspaceId: workspace.id },
          orderBy: [{ name: "asc" }],
        }),
        prisma.purchaseInvoice.findMany({
          where: { workspaceId: workspace.id },
          orderBy: [{ issueDate: "desc" }],
          include: {
            supplier: { select: { id: true, name: true, nameAr: true, supplierCode: true } },
            items: true,
          },
        }),
        prisma.supplierPayment.findMany({
          where: { workspaceId: workspace.id },
          orderBy: [{ paymentDate: "desc" }],
          include: {
            supplier: { select: { id: true, name: true, nameAr: true, supplierCode: true } },
            purchaseInvoice: { select: { id: true, invoiceNumber: true } },
          },
        }),
        prisma.debitNote.findMany({
          where: { workspaceId: workspace.id },
          include: { supplier: { select: { id: true, name: true } } },
        }),
        prisma.purchaseRefund.findMany({
          where: { workspaceId: workspace.id },
          include: { supplier: { select: { id: true, name: true } } },
        }),
      ]);

    const supMap = new Map(suppliers.map((s) => [s.id, s]));

    if (report === "suppliers-list") {
      return NextResponse.json({
        columns: ["Code", "Supplier", "Phone", "Email", "VAT #", "Terms (d)", "Status"],
        rows: suppliers.map((s) => [
          s.supplierCode,
          s.name,
          s.phone || "—",
          s.email || "—",
          s.vatNumber || "—",
          String(s.paymentTerms),
          s.isActive ? "Active" : "Inactive",
        ]),
      });
    }

    if (report === "suppliers-balance" || report === "aged-creditors" || report === "suppliers-statement") {
      const grouped = new Map<string, { billed: number; paid: number; debit: number; refund: number }>();
      for (const s of suppliers) {
        grouped.set(s.id, { billed: Number(s.openingBalance), paid: 0, debit: 0, refund: 0 });
      }
      for (const inv of invoices) {
        const g = grouped.get(inv.supplierId) ?? { billed: 0, paid: 0, debit: 0, refund: 0 };
        g.billed += Number(inv.total);
        grouped.set(inv.supplierId, g);
      }
      for (const pay of payments) {
        if (pay.status !== "COMPLETED") continue;
        const g = grouped.get(pay.supplierId) ?? { billed: 0, paid: 0, debit: 0, refund: 0 };
        g.paid += Number(pay.amount);
        grouped.set(pay.supplierId, g);
      }
      for (const dn of debitNotes) {
        const g = grouped.get(dn.supplierId) ?? { billed: 0, paid: 0, debit: 0, refund: 0 };
        g.debit += Number(dn.total);
        grouped.set(dn.supplierId, g);
      }
      for (const rf of refunds) {
        const g = grouped.get(rf.supplierId) ?? { billed: 0, paid: 0, debit: 0, refund: 0 };
        g.refund += Number(rf.amount);
        grouped.set(rf.supplierId, g);
      }

      return NextResponse.json({
        columns: ["Supplier", "Total Billed", "Paid", "Debit Notes / Refunds", "Balance Due"],
        rows: Array.from(grouped.entries()).map(([supId, g]) => {
          const s = supMap.get(supId);
          const credits = g.debit + g.refund;
          const balance = g.billed - g.paid - credits;
          return [
            s?.name ?? "Unknown",
            g.billed.toFixed(2),
            g.paid.toFixed(2),
            credits.toFixed(2),
            balance.toFixed(2),
          ];
        }),
      });
    }

    if (
      report === "purchases-by-supplier" ||
      report === "purchases-by-entered-by" ||
      report === "purchase-invoice-net-position" ||
      report === "suppliers-purchase-invoices"
    ) {
      if (mode === "summary" && report === "purchases-by-supplier") {
        const bySup = new Map<string, { count: number; total: number; paid: number }>();
        for (const inv of invoices) {
          const key = inv.supplier.name;
          const cur = bySup.get(key) ?? { count: 0, total: 0, paid: 0 };
          cur.count += 1;
          cur.total += Number(inv.total);
          cur.paid += Number(inv.paidAmount);
          bySup.set(key, cur);
        }
        return NextResponse.json({
          columns: ["Supplier", "Invoices", "Total Billed", "Paid", "Due"],
          rows: Array.from(bySup.entries()).map(([name, g]) => [
            name,
            String(g.count),
            g.total.toFixed(2),
            g.paid.toFixed(2),
            (g.total - g.paid).toFixed(2),
          ]),
        });
      }

      return NextResponse.json({
        columns: ["Invoice #", "Supplier", "Issue Date", "Due Date", "Total", "Paid", "Status"],
        rows: invoices.map((inv) => [
          inv.invoiceNumber,
          inv.supplier.name,
          inv.issueDate.toISOString().slice(0, 10),
          inv.dueDate.toISOString().slice(0, 10),
          Number(inv.total).toFixed(2),
          Number(inv.paidAmount).toFixed(2),
          inv.status,
        ]),
      });
    }

    if (report.startsWith("product-purchases")) {
      const byProduct = new Map<string, { supplier: string; qty: number; total: number }>();
      for (const inv of invoices) {
        for (const it of inv.items) {
          const key = report.includes("supplier")
            ? `${it.description} (${inv.supplier.name})`
            : it.description;
          const cur = byProduct.get(key) ?? { supplier: inv.supplier.name, qty: 0, total: 0 };
          cur.qty += Number(it.quantity);
          cur.total += Number(it.lineTotal);
          byProduct.set(key, cur);
        }
      }
      return NextResponse.json({
        columns: ["Product / Description", "Supplier", "Total Qty", "Total Amount"],
        rows: Array.from(byProduct.entries()).map(([name, g]) => [
          name,
          g.supplier,
          g.qty.toFixed(2),
          g.total.toFixed(2),
        ]),
      });
    }

    // Payments reports (Daily / Weekly / Monthly / Yearly / PO Payments)
    if (mode === "summary" && report.includes("payments")) {
      const buckets = new Map<string, { count: number; total: number }>();
      for (const p of payments) {
        const d = p.paymentDate;
        let bucket = d.toISOString().slice(0, 10);
        if (report === "monthly-payments") bucket = d.toISOString().slice(0, 7);
        else if (report === "yearly-payments") bucket = d.toISOString().slice(0, 4);
        else if (report === "weekly-payments") {
          const day = d.getUTCDay() || 7;
          const start = new Date(d);
          start.setUTCDate(d.getUTCDate() - day + 1);
          bucket = `Week of ${start.toISOString().slice(0, 10)}`;
        }
        const cur = buckets.get(bucket) ?? { count: 0, total: 0 };
        cur.count += 1;
        cur.total += Number(p.amount);
        buckets.set(bucket, cur);
      }
      return NextResponse.json({
        columns: ["Period", "Payments Count", "Total Paid"],
        rows: Array.from(buckets.entries()).map(([period, g]) => [
          period,
          String(g.count),
          g.total.toFixed(2),
        ]),
      });
    }

    return NextResponse.json({
      columns: ["Payment #", "Supplier", "Invoice #", "Date", "Method", "Amount", "Status"],
      rows: payments.map((p) => [
        p.paymentNumber,
        p.supplier.name,
        p.purchaseInvoice?.invoiceNumber ?? "—",
        p.paymentDate.toISOString().slice(0, 10),
        p.paymentMethod,
        Number(p.amount).toFixed(2),
        p.status,
      ]),
    });
  } catch (error) {
    return handleApiError(error, "Failed to generate purchases report");
  }
}
