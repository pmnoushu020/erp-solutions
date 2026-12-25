import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  cleanOptionalString,
  handleApiError,
} from "@/lib/api-utils";
import { getOrCreateDefaultWorkspace } from "@/lib/workspace";
import { round2, toNumber } from "@/lib/calculations";
import { requireAuthorizedUser } from "@/lib/auth";
import {
  ensureDefaultRoles,
  generateNextEmployeeCode,
  logActivity,
  readEmployeeSettings,
  syncEmployeeConnections,
} from "@/lib/employees";
import { readHrPayrollState, writeStaffBankExtra } from "@/lib/hr-payroll";

export async function GET(request: NextRequest) {
  try {
    const auth = await requireAuthorizedUser("employees", "view");
    if (auth.errorResponse) return auth.errorResponse;

    const workspace = await getOrCreateDefaultWorkspace();
    const { searchParams } = new URL(request.url);
    const search = cleanOptionalString(searchParams.get("search"))?.toLowerCase() ?? "";
    const status = cleanOptionalString(searchParams.get("status"));
    const roleId = cleanOptionalString(searchParams.get("roleId"));
    const department = cleanOptionalString(searchParams.get("department"));

    const [roles, employees, treasuries, warehouses, branches] = await Promise.all([
      ensureDefaultRoles(workspace.id),
      prisma.employee.findMany({
        where: {
          workspaceId: workspace.id,
          ...(status && status !== "ALL" ? { status } : {}),
          ...(roleId && roleId !== "ALL" ? { roleId } : {}),
          ...(department && department !== "ALL" ? { department } : {}),
        },
        include: {
          role: { select: { id: true, name: true, nameAr: true } },
          defaultTreasury: {
            select: { id: true, name: true, nameAr: true, currency: true, currentBalance: true },
          },
          defaultWarehouse: { select: { id: true, name: true, nameAr: true, code: true } },
        },
        orderBy: [{ createdAt: "desc" }],
      }),
      prisma.treasuryAccount.findMany({
        where: { workspaceId: workspace.id, isActive: true },
        orderBy: [{ isDefault: "desc" }, { name: "asc" }],
        select: { id: true, name: true, nameAr: true, type: true, currency: true },
      }),
      prisma.warehouse.findMany({
        where: { workspaceId: workspace.id, isActive: true },
        orderBy: [{ isPrimary: "desc" }, { name: "asc" }],
        select: { id: true, code: true, name: true, nameAr: true },
      }),
      prisma.zatcaBranch.findMany({
        where: { workspaceId: workspace.id, isActive: true },
        orderBy: [{ createdAt: "asc" }],
        select: { id: true, branchCode: true, branchName: true, city: true },
      }),
    ]);

    const settings = readEmployeeSettings(workspace.employeeSettings);
    const hrState = readHrPayrollState(workspace.employeeSettings);

    const filtered = search
      ? employees.filter((e) =>
          [
            e.employeeCode,
            e.fullName,
            e.surname ?? "",
            e.fullNameAr ?? "",
            e.nationalId ?? "",
            e.email ?? "",
            e.phone ?? "",
            e.mobile ?? "",
            e.jobTitle ?? "",
            e.department ?? "",
            e.department ? settings.departmentCodes?.[e.department] ?? "" : "",
            e.bankName ?? "",
            e.bankAccountNumber ?? "",
            e.bankIban ?? "",
            e.role?.name ?? "",
          ]
            .join(" ")
            .toLowerCase()
            .includes(search)
        )
      : employees;

    const nextCode = await generateNextEmployeeCode(
      workspace.id,
      settings.codePrefix,
      settings.numberPadding
    );

    return NextResponse.json({
      employees: filtered.map((e) => ({
        ...e,
        bankCountry: hrState.staffBankExtras[e.id]?.bankCountry ?? "SA",
        bankBranchName: hrState.staffBankExtras[e.id]?.bankBranchName ?? "",
        routingCode: hrState.staffBankExtras[e.id]?.routingCode ?? "",
      })),
      roles,
      treasuries,
      warehouses,
      branches,
      settings,
      nextCode,
    });
  } catch (error) {
    return handleApiError(error, "Failed to load employees");
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requireAuthorizedUser("employees", "create");
    if (auth.errorResponse) return auth.errorResponse;

    const workspace = await getOrCreateDefaultWorkspace();
    const body = await request.json();

    const firstName = cleanOptionalString(body.firstName);
    const surname = cleanOptionalString(body.surname);
    const lastName = cleanOptionalString(body.lastName);
    const composedName = [firstName, surname, lastName].filter(Boolean).join(" ").trim();
    const fullName = composedName || cleanOptionalString(body.fullName) || "";

    if (!fullName) {
      return NextResponse.json(
        { error: "Employee first name is required." },
        { status: 400 }
      );
    }

    const settings = readEmployeeSettings(workspace.employeeSettings);
    const hrState = readHrPayrollState(workspace.employeeSettings);
    const employeeCode =
      cleanOptionalString(body.employeeCode) ??
      (await generateNextEmployeeCode(
        workspace.id,
        settings.codePrefix,
        settings.numberPadding
      ));

    const hireDateRaw = body.hireDate ? new Date(String(body.hireDate)) : null;
    const hireDate =
      hireDateRaw && !Number.isNaN(hireDateRaw.getTime()) ? hireDateRaw : null;

    const created = await prisma.employee.create({
      data: {
        workspaceId: workspace.id,
        employeeCode,
        photoUrl: cleanOptionalString(body.photoUrl),
        firstName: firstName ?? fullName.split(/\s+/)[0] ?? fullName,
        surname,
        lastName: lastName ?? (surname ? null : fullName.split(/\s+/).slice(1).join(" ") || null),
        fullName,
        fullNameAr: cleanOptionalString(body.fullNameAr),
        email: cleanOptionalString(body.email),
        phone: cleanOptionalString(body.phone),
        mobile: cleanOptionalString(body.mobile),
        jobTitle: cleanOptionalString(body.jobTitle),
        department: cleanOptionalString(body.department),
        branch: cleanOptionalString(body.branch),
        employmentType:
          cleanOptionalString(body.employmentType) ?? settings.defaultEmploymentType,
        status: cleanOptionalString(body.status) ?? "ACTIVE",
        hireDate,
        salary: round2(Math.max(0, toNumber(body.salary, 0))),
        currency:
          cleanOptionalString(body.currency) ??
          settings.defaultCurrency ??
          workspace.defaultCurrency,
        nationalId: cleanOptionalString(body.nationalId),
        address: cleanOptionalString(body.address),
        bankName: cleanOptionalString(body.bankName),
        bankAccountHolder: cleanOptionalString(body.bankAccountHolder),
        bankAccountNumber: cleanOptionalString(body.bankAccountNumber),
        bankIban: cleanOptionalString(body.bankIban),
        bankSwiftCode: cleanOptionalString(body.bankSwiftCode),
        notes: cleanOptionalString(body.notes),
        roleId: cleanOptionalString(body.roleId) ?? (settings.defaultRoleId || null),
        defaultTreasuryId: cleanOptionalString(body.defaultTreasuryId),
        defaultWarehouseId: cleanOptionalString(body.defaultWarehouseId),
        allowSystemAccess:
          typeof body.allowSystemAccess === "boolean"
            ? body.allowSystemAccess
            : settings.allowSystemAccessByDefault,
        username: cleanOptionalString(body.username),
        language: cleanOptionalString(body.language) ?? workspace.defaultLanguage ?? "en",
      },
      include: {
        role: { select: { id: true, name: true, nameAr: true } },
        defaultTreasury: {
          select: { id: true, name: true, nameAr: true, currency: true, currentBalance: true },
        },
        defaultWarehouse: { select: { id: true, name: true, nameAr: true, code: true } },
      },
    });

    await syncEmployeeConnections(workspace.id, {
      id: created.id,
      fullName: created.fullName,
      email: created.email,
      defaultTreasuryId: created.defaultTreasuryId,
      defaultWarehouseId: created.defaultWarehouseId,
    });

    if (
      body.bankCountry !== undefined ||
      body.bankBranchName !== undefined ||
      body.routingCode !== undefined
    ) {
      const nextSettings = writeStaffBankExtra(
        workspace.employeeSettings,
        created.id,
        {
          bankCountry: cleanOptionalString(body.bankCountry) ?? "SA",
          payoutCurrency: created.currency,
          bankBranchName: cleanOptionalString(body.bankBranchName) ?? "",
          routingCode: cleanOptionalString(body.routingCode) ?? "",
        }
      );
      await prisma.workspace.update({
        where: { id: workspace.id },
        data: { employeeSettings: nextSettings as never },
      });
    }

    await logActivity({
      workspaceId: workspace.id,
      module: "EMPLOYEES",
      action: "CREATE",
      entityType: "Employee",
      entityId: created.id,
      entityLabel: `${created.employeeCode} - ${created.fullName}`,
      details: {
        department: created.department,
        jobTitle: created.jobTitle,
        role: created.role?.name ?? null,
      },
    });

    return NextResponse.json({ employee: created }, { status: 201 });
  } catch (error) {
    return handleApiError(error, "Failed to create employee");
  }
}
