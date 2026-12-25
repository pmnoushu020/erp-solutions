import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { cleanOptionalString, handleApiError } from "@/lib/api-utils";
import { round2, toNumber } from "@/lib/calculations";
import { logActivity, syncEmployeeConnections } from "@/lib/employees";
import { requireAuthorizedUser } from "@/lib/auth";
import { getOrCreateDefaultWorkspace } from "@/lib/workspace";
import { writeStaffBankExtra } from "@/lib/hr-payroll";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(_request: NextRequest, context: RouteContext) {
  try {
    const auth = await requireAuthorizedUser("employees", "view");
    if (auth.errorResponse) return auth.errorResponse;

    const { id } = await context.params;
    const employee = await prisma.employee.findUnique({
      where: { id },
      include: {
        role: true,
        defaultTreasury: {
          select: { id: true, name: true, nameAr: true, currency: true, currentBalance: true },
        },
        defaultWarehouse: { select: { id: true, code: true, name: true, nameAr: true } },
      },
    });
    if (!employee) {
      return NextResponse.json({ error: "Employee not found." }, { status: 404 });
    }

    const [assignedAssets, recentLogs] = await Promise.all([
      prisma.fixedAsset.findMany({
        where: {
          workspaceId: employee.workspaceId,
          usedBy: employee.fullName,
        },
        select: { id: true, assetCode: true, name: true, status: true, purchaseCost: true, currency: true },
        orderBy: [{ createdAt: "desc" }],
      }),
      prisma.activityLog.findMany({
        where: {
          workspaceId: employee.workspaceId,
          OR: [{ entityId: employee.id }, { actorName: employee.fullName }],
        },
        orderBy: [{ createdAt: "desc" }],
        take: 25,
      }),
    ]);

    return NextResponse.json({ employee, assignedAssets, recentLogs });
  } catch (error) {
    return handleApiError(error, "Failed to load employee profile");
  }
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  try {
    const auth = await requireAuthorizedUser("employees", "edit");
    if (auth.errorResponse) return auth.errorResponse;

    const { id } = await context.params;
    const existing = await prisma.employee.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Employee not found." }, { status: 404 });
    }

    const body = await request.json();
    const firstName =
      body.firstName !== undefined
        ? cleanOptionalString(body.firstName) ?? existing.firstName
        : existing.firstName;
    const surname =
      body.surname !== undefined
        ? cleanOptionalString(body.surname)
        : existing.surname;
    const lastName =
      body.lastName !== undefined
        ? cleanOptionalString(body.lastName)
        : existing.lastName;
    const composedName = [firstName, surname, lastName].filter(Boolean).join(" ").trim();
    const fullName = composedName || cleanOptionalString(body.fullName) || existing.fullName;

    const hireDate =
      body.hireDate !== undefined
        ? body.hireDate
          ? new Date(String(body.hireDate))
          : null
        : existing.hireDate;

    const updated = await prisma.employee.update({
      where: { id },
      data: {
        employeeCode: cleanOptionalString(body.employeeCode) ?? existing.employeeCode,
        photoUrl:
          body.photoUrl !== undefined ? cleanOptionalString(body.photoUrl) : existing.photoUrl,
        firstName,
        surname,
        lastName,
        fullName,
        fullNameAr:
          body.fullNameAr !== undefined ? cleanOptionalString(body.fullNameAr) : existing.fullNameAr,
        email: body.email !== undefined ? cleanOptionalString(body.email) : existing.email,
        phone: body.phone !== undefined ? cleanOptionalString(body.phone) : existing.phone,
        mobile: body.mobile !== undefined ? cleanOptionalString(body.mobile) : existing.mobile,
        jobTitle: body.jobTitle !== undefined ? cleanOptionalString(body.jobTitle) : existing.jobTitle,
        department:
          body.department !== undefined ? cleanOptionalString(body.department) : existing.department,
        branch: body.branch !== undefined ? cleanOptionalString(body.branch) : existing.branch,
        employmentType:
          cleanOptionalString(body.employmentType) ?? existing.employmentType,
        status: cleanOptionalString(body.status) ?? existing.status,
        hireDate: hireDate && !Number.isNaN(hireDate.getTime()) ? hireDate : null,
        salary:
          body.salary !== undefined
            ? round2(Math.max(0, toNumber(body.salary, 0)))
            : existing.salary,
        currency: cleanOptionalString(body.currency) ?? existing.currency,
        nationalId:
          body.nationalId !== undefined ? cleanOptionalString(body.nationalId) : existing.nationalId,
        address: body.address !== undefined ? cleanOptionalString(body.address) : existing.address,
        bankName:
          body.bankName !== undefined ? cleanOptionalString(body.bankName) : existing.bankName,
        bankAccountHolder:
          body.bankAccountHolder !== undefined
            ? cleanOptionalString(body.bankAccountHolder)
            : existing.bankAccountHolder,
        bankAccountNumber:
          body.bankAccountNumber !== undefined
            ? cleanOptionalString(body.bankAccountNumber)
            : existing.bankAccountNumber,
        bankIban:
          body.bankIban !== undefined ? cleanOptionalString(body.bankIban) : existing.bankIban,
        bankSwiftCode:
          body.bankSwiftCode !== undefined
            ? cleanOptionalString(body.bankSwiftCode)
            : existing.bankSwiftCode,
        notes: body.notes !== undefined ? cleanOptionalString(body.notes) : existing.notes,
        roleId: body.roleId !== undefined ? cleanOptionalString(body.roleId) : existing.roleId,
        defaultTreasuryId:
          body.defaultTreasuryId !== undefined
            ? cleanOptionalString(body.defaultTreasuryId)
            : existing.defaultTreasuryId,
        defaultWarehouseId:
          body.defaultWarehouseId !== undefined
            ? cleanOptionalString(body.defaultWarehouseId)
            : existing.defaultWarehouseId,
        allowSystemAccess:
          typeof body.allowSystemAccess === "boolean"
            ? body.allowSystemAccess
            : existing.allowSystemAccess,
        username: body.username !== undefined ? cleanOptionalString(body.username) : existing.username,
        language: cleanOptionalString(body.language) ?? existing.language,
      },
      include: {
        role: { select: { id: true, name: true, nameAr: true } },
        defaultTreasury: {
          select: { id: true, name: true, nameAr: true, currency: true, currentBalance: true },
        },
        defaultWarehouse: { select: { id: true, name: true, nameAr: true, code: true } },
      },
    });

    await syncEmployeeConnections(existing.workspaceId, {
      id: updated.id,
      fullName: updated.fullName,
      email: updated.email,
      defaultTreasuryId: updated.defaultTreasuryId,
      defaultWarehouseId: updated.defaultWarehouseId,
    });

    if (
      body.bankCountry !== undefined ||
      body.bankBranchName !== undefined ||
      body.routingCode !== undefined
    ) {
      const ws = await getOrCreateDefaultWorkspace();
      const nextSettings = writeStaffBankExtra(ws.employeeSettings, updated.id, {
        ...(body.bankCountry !== undefined
          ? { bankCountry: cleanOptionalString(body.bankCountry) ?? "SA" }
          : {}),
        ...(body.bankBranchName !== undefined
          ? { bankBranchName: cleanOptionalString(body.bankBranchName) ?? "" }
          : {}),
        ...(body.routingCode !== undefined
          ? { routingCode: cleanOptionalString(body.routingCode) ?? "" }
          : {}),
      });
      await prisma.workspace.update({
        where: { id: ws.id },
        data: { employeeSettings: nextSettings as never },
      });
    }

    await logActivity({
      workspaceId: existing.workspaceId,
      module: "EMPLOYEES",
      action: "UPDATE",
      entityType: "Employee",
      entityId: updated.id,
      entityLabel: `${updated.employeeCode} - ${updated.fullName}`,
      details: { status: updated.status, role: updated.role?.name ?? null },
    });

    return NextResponse.json({ employee: updated });
  } catch (error) {
    return handleApiError(error, "Failed to update employee");
  }
}

export async function DELETE(_request: NextRequest, context: RouteContext) {
  try {
    const auth = await requireAuthorizedUser("employees", "delete");
    if (auth.errorResponse) return auth.errorResponse;

    const { id } = await context.params;
    const deleted = await prisma.employee.delete({ where: { id } });

    await logActivity({
      workspaceId: deleted.workspaceId,
      module: "EMPLOYEES",
      action: "DELETE",
      entityType: "Employee",
      entityId: deleted.id,
      entityLabel: `${deleted.employeeCode} - ${deleted.fullName}`,
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error, "Failed to delete employee");
  }
}
