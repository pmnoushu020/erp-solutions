import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/api-utils";
import { getOrCreateDefaultWorkspace } from "@/lib/workspace";
import { requireAuthorizedUser } from "@/lib/auth";

function collectPermissionEmployees(permissions: unknown, target: Set<string>) {
  if (!permissions || typeof permissions !== "object") return;
  const p = permissions as Record<string, { employees?: unknown }>;
  for (const key of ["add", "update", "view", "delete"]) {
    const list = p[key]?.employees;
    if (!Array.isArray(list)) continue;
    for (const item of list) {
      if (typeof item === "string" && item.trim()) {
        target.add(item.trim());
      }
    }
  }
}

export async function GET() {
  try {
    const auth = await requireAuthorizedUser();
    if (auth.errorResponse) return auth.errorResponse;

    const workspace = await getOrCreateDefaultWorkspace();
    const users = new Set<string>();

    // 1. From Inventory Settings -> Employee Default Warehouses
    const invSettings =
      workspace.inventorySettings &&
      typeof workspace.inventorySettings === "object" &&
      !Array.isArray(workspace.inventorySettings)
        ? (workspace.inventorySettings as Record<string, unknown>)
        : {};
    const empWarehouses = invSettings["employee-warehouses"];
    if (Array.isArray(empWarehouses)) {
      for (const rec of empWarehouses) {
        if (rec && typeof rec === "object") {
          const name = (rec as { employeeName?: unknown }).employeeName;
          if (typeof name === "string" && name.trim()) {
            users.add(name.trim());
          }
        }
      }
    }

    // 2. From Warehouses permissions
    const warehouses = await prisma.warehouse.findMany({
      where: { workspaceId: workspace.id },
      select: {
        viewUsers: true,
        createInvoicesUsers: true,
        updateStockUsers: true,
      },
    });
    for (const w of warehouses) {
      for (const name of [
        ...w.viewUsers,
        ...w.createInvoicesUsers,
        ...w.updateStockUsers,
      ]) {
        if (typeof name === "string" && name.trim()) {
          users.add(name.trim());
        }
      }
    }

    // 3. From Client Related Forms permissions
    const clientForms = await prisma.clientRelatedForm.findMany({
      where: { workspaceId: workspace.id },
      select: { permissions: true },
    });
    for (const f of clientForms) {
      collectPermissionEmployees(f.permissions, users);
    }

    // 4. From Purchase Settings -> Supplier Related Forms permissions
    const purSettings =
      workspace.purchaseSettings &&
      typeof workspace.purchaseSettings === "object" &&
      !Array.isArray(workspace.purchaseSettings)
        ? (workspace.purchaseSettings as Record<string, unknown>)
        : {};
    const supplierForms = purSettings["supplier-related-forms"];
    if (Array.isArray(supplierForms)) {
      for (const f of supplierForms) {
        if (f && typeof f === "object") {
          collectPermissionEmployees(
            (f as { permissions?: unknown }).permissions,
            users
          );
        }
      }
    }

    // 5. From Finance -> Treasuries & Bank Accounts permissions
    const treasuryAccounts = await prisma.treasuryAccount.findMany({
      where: { workspaceId: workspace.id },
      select: { viewUsers: true },
    });
    for (const acc of treasuryAccounts) {
      for (const name of acc.viewUsers) {
        if (typeof name === "string" && name.trim()) {
          users.add(name.trim());
        }
      }
    }

    return NextResponse.json({
      users: Array.from(users).sort((a, b) => a.localeCompare(b)),
    });
  } catch (error) {
    return handleApiError(error, "Failed to load users list");
  }
}
